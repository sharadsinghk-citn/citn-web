/**
 * System Settings & Administrative Audit Service
 * Reads/writes dbo.CommSystemSettings and dbo.CommunicationAuditLogs.
 */

const { connectDB } = require("../../config/db");
const { DEFAULT_SYSTEM_SETTINGS } = require("./constants");

let cachedSettings = null;
let cacheExpiresAt = 0;

function deepMerge(base, override) {
  if (!override || typeof override !== "object" || Array.isArray(override)) {
    return override !== undefined ? override : base;
  }
  const result = { ...(base || {}) };
  for (const [k, v] of Object.entries(override)) {
    if (
      v &&
      typeof v === "object" &&
      !Array.isArray(v) &&
      base &&
      typeof base[k] === "object" &&
      !Array.isArray(base[k])
    ) {
      result[k] = deepMerge(base[k], v);
    } else if (v !== undefined) {
      result[k] = v;
    }
  }
  return result;
}

async function getSystemSettings({ forceRefresh = false } = {}) {
  if (!forceRefresh && cachedSettings && Date.now() < cacheExpiresAt) {
    return cachedSettings;
  }

  const merged = JSON.parse(JSON.stringify(DEFAULT_SYSTEM_SETTINGS));
  try {
    const pool = await connectDB();
    const res = await pool.request().query("SELECT SettingKey, SettingJson FROM dbo.CommSystemSettings");
    for (const row of res.recordset || []) {
      try {
        const parsed = JSON.parse(row.SettingJson);
        merged[row.SettingKey] = deepMerge(merged[row.SettingKey] || {}, parsed);
      } catch {
        // ignore malformed setting row
      }
    }
    cachedSettings = merged;
    cacheExpiresAt = Date.now() + 15000;
  } catch {
    // Fall back safely to defaults when DB is temporarily offline
  }

  return merged;
}

async function updateSystemSettings(sectionUpdates = {}, user = null) {
  const pool = await connectDB();
  const current = await getSystemSettings({ forceRefresh: true });
  const updatedAll = { ...current };

  for (const [sectionKey, patch] of Object.entries(sectionUpdates)) {
    if (!(sectionKey in DEFAULT_SYSTEM_SETTINGS)) continue;
    const mergedSection = deepMerge(current[sectionKey] || {}, patch);
    updatedAll[sectionKey] = mergedSection;

    await pool
      .request()
      .input("key", sectionKey)
      .input("json", JSON.stringify(mergedSection))
      .input("userId", user?.UserId || null)
      .query(`
        MERGE dbo.CommSystemSettings AS target
        USING (SELECT @key AS SettingKey) AS src
        ON target.SettingKey = src.SettingKey
        WHEN MATCHED THEN
          UPDATE SET SettingJson = @json, UpdatedBy = @userId, UpdatedAt = SYSUTCDATETIME()
        WHEN NOT MATCHED THEN
          INSERT (SettingKey, SettingJson, UpdatedBy) VALUES (@key, @json, @userId);
      `);
  }

  cachedSettings = updatedAll;
  cacheExpiresAt = Date.now() + 15000;

  await recordAuditLog({
    user,
    actionType: "UPDATE_SETTINGS",
    entityType: "CommSystemSettings",
    entityId: Object.keys(sectionUpdates).join(","),
    summary: `Updated communication settings: ${Object.keys(sectionUpdates).join(", ")}`,
    details: sectionUpdates,
  });

  return updatedAll;
}

function invalidateSettingsCache() {
  cachedSettings = null;
  cacheExpiresAt = 0;
}

async function recordAuditLog({
  user = null,
  actionType,
  entityType,
  entityId = null,
  summary = null,
  details = null,
  ipAddress = null,
}) {
  try {
    const pool = await connectDB();
    await pool
      .request()
      .input("uid", user?.UserId || null)
      .input("uname", user?.UserName || "System")
      .input("action", actionType)
      .input("etype", entityType)
      .input("eid", entityId != null ? String(entityId) : null)
      .input("summary", summary ? String(summary).slice(0, 390) : null)
      .input("details", details ? JSON.stringify(details) : null)
      .input("ip", ipAddress || null)
      .query(`
        INSERT INTO dbo.CommunicationAuditLogs (
          ActorUserId, ActorUserName, ActionType, EntityType, EntityId, Summary, DetailsJson, IpAddress
        )
        VALUES (@uid, @uname, @action, @etype, @eid, @summary, @details, @ip)
      `);
  } catch {
    // Non-fatal if audit write fails during DB outage
  }
}

module.exports = {
  getSystemSettings,
  updateSystemSettings,
  invalidateSettingsCache,
  recordAuditLog,
};
