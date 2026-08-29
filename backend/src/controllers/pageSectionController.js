// backend/src/controllers/pageSectionController.js
//
// Admin CRUD + public delivery for Dynamic Page Sections.
// Follows the existing cmsController conventions: raw mssql prepared
// statements against dbo tables, JWT+admin handled by the router,
// soft-delete via Active flag, scheduling evaluated in SQL with GETDATE()
// so the BACKEND decides visibility (never the frontend clock).

const { connectDB } = require("../config/db");
const { saveBuffer } = require("../utils/cmsUpload");
const registry = require("../config/pageSectionsRegistry");
const {
  sanitizeUrl,
  sanitizeText,
  sanitizeDateTime,
  buildContentJson,
} = require("../utils/sectionContent");

/* ---------------- public payload cache ----------------
   Small in-memory TTL cache (single self-hosted process) so the public
   endpoint stays lightweight. Any admin mutation invalidates it, so
   editors see their changes immediately. */
const ttlEnv = Number(process.env.PAGE_SECTIONS_CACHE_TTL_MS);
const PUBLIC_CACHE_TTL_MS = Number.isFinite(ttlEnv) && ttlEnv >= 0 ? ttlEnv : 30 * 1000;
const publicCache = new Map(); // pageKey -> { expires, payload }

function invalidatePublicCache(pageKey) {
  if (pageKey) publicCache.delete(pageKey);
  else publicCache.clear();
}

/* ---------------- helpers ---------------- */

function bool(value, fallback = 0) {
  if (value === undefined || value === null || value === "") return fallback;
  return value === true || value === "true" || value === "1" || value === 1 ? 1 : 0;
}

function intOr(value, fallback) {
  const n = parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

// Parses + validates the shared request body (JSON or multipart text
// fields). Returns { ok, data } or { ok: false, error, status }.
function parseSectionBody(req, { partial = false, existing = null } = {}) {
  const body = req.body || {};
  const get = (key) => (body[key] === undefined ? undefined : body[key]);
  const data = {};

  // name
  const name = get("name");
  if (name !== undefined || !partial) {
    const clean = sanitizeText(name, 200);
    if (!clean) return { ok: false, error: "Section name is required", status: 400 };
    data.Name = clean;
  }

  // page / anchor / placement / type — validated against the registry
  const pageKey = get("pageKey");
  if (pageKey !== undefined || !partial) {
    const page = registry.findPage(String(pageKey || ""));
    if (!page) return { ok: false, error: "Unsupported target page", status: 400 };
    data.PageKey = page.key;
  }
  const sectionType = get("sectionType");
  if (sectionType !== undefined || !partial) {
    const type = registry.findSectionType(String(sectionType || ""));
    if (!type) return { ok: false, error: "Unsupported section type", status: 400 };
    data.SectionType = type.key;
  }
  const anchorKey = get("anchorKey");
  if (anchorKey !== undefined || !partial) {
    const effectivePage = data.PageKey || existing?.PageKey;
    if (!registry.anchorExists(String(effectivePage || ""), String(anchorKey || ""))) {
      return { ok: false, error: "Anchor not available on the selected page", status: 400 };
    }
    data.AnchorKey = String(anchorKey);
  }
  const placement = get("placement");
  if (placement !== undefined || !partial) {
    const value = String(placement || "before");
    if (!registry.PLACEMENTS.some((p) => p.key === value)) {
      return { ok: false, error: "Placement must be before or after", status: 400 };
    }
    data.Placement = value;
  }

  // status
  const status = get("status");
  if (status !== undefined) {
    const value = String(status);
    if (!registry.STATUSES.includes(value)) {
      return { ok: false, error: "Invalid status", status: 400 };
    }
    data.Status = value;
  } else if (!partial) {
    data.Status = "draft";
  }

  // schedule
  const publishFrom = get("publishFrom");
  const publishUntil = get("publishUntil");
  if (publishFrom !== undefined) {
    const clean = sanitizeDateTime(publishFrom);
    if (publishFrom && !clean) return { ok: false, error: "Invalid 'publish from' date", status: 400 };
    data.PublishFrom = clean;
  }
  if (publishUntil !== undefined) {
    const clean = sanitizeDateTime(publishUntil);
    if (publishUntil && !clean) return { ok: false, error: "Invalid 'publish until' date", status: 400 };
    data.PublishUntil = clean;
  }
  const from = data.PublishFrom !== undefined ? data.PublishFrom : existing?.PublishFrom;
  const until = data.PublishUntil !== undefined ? data.PublishUntil : existing?.PublishUntil;
  if (from && until && new Date(from) > new Date(until)) {
    return { ok: false, error: "'Publish until' must be after 'publish from'", status: 400 };
  }

  // text fields (invalid/oversized input is cleaned, not fatal)
  if (get("title") !== undefined) data.Title = sanitizeText(get("title"), 200);
  if (get("subtitle") !== undefined) data.Subtitle = sanitizeText(get("subtitle"), 300);
  if (get("description") !== undefined) data.Description = sanitizeText(get("description"), 5000);
  if (get("ctaLabel") !== undefined) data.CtaLabel = sanitizeText(get("ctaLabel"), 80);
  if (get("secondaryCtaLabel") !== undefined) data.SecondaryCtaLabel = sanitizeText(get("secondaryCtaLabel"), 80);
  if (get("ctaUrl") !== undefined) data.CtaUrl = sanitizeUrl(get("ctaUrl"));
  if (get("secondaryCtaUrl") !== undefined) data.SecondaryCtaUrl = sanitizeUrl(get("secondaryCtaUrl"));
  if (get("imageUrl") !== undefined) data.ImageUrl = sanitizeUrl(get("imageUrl"));
  if (get("imageAlt") !== undefined) data.AltText = sanitizeText(get("imageAlt"), 300);
  if (get("featured") !== undefined) data.Featured = bool(get("featured"));

  // flexible structured content — validated per section type
  if (get("contentJson") !== undefined) {
    const rawContent = get("contentJson");
    const parsed = buildContentJson(
      data.SectionType || existing?.SectionType,
      rawContent
    );
    if (!parsed.ok) return { ok: false, error: parsed.error, status: 400 };
    data.ContentJson = parsed.value ? JSON.stringify(parsed.value) : null;
  }

  return { ok: true, data };
}

function sectionColumns(row) {
  return {
    SectionId: row.SectionId,
    Name: row.Name,
    PageKey: row.PageKey,
    SectionType: row.SectionType,
    AnchorKey: row.AnchorKey,
    Placement: row.Placement,
    SortOrder: row.SortOrder,
    Title: row.Title,
    Subtitle: row.Subtitle,
    Description: row.Description,
    ContentJson: row.ContentJson,
    ImageUrl: row.ImageUrl,
    AltText: row.AltText,
    CtaLabel: row.CtaLabel,
    CtaUrl: row.CtaUrl,
    SecondaryCtaLabel: row.SecondaryCtaLabel,
    SecondaryCtaUrl: row.SecondaryCtaUrl,
    Status: row.Status,
    PublishFrom: row.PublishFrom,
    PublishUntil: row.PublishUntil,
    LiveStatus: row.LiveStatus,
    CreatedBy: row.CreatedBy,
    UpdatedBy: row.UpdatedBy,
    CreatedOn: row.CreatedOn,
    UpdatedOn: row.UpdatedOn,
  };
}

function publicSection(row) {
  // Public payload: rendering fields only — no audit/schedule internals.
  return {
    SectionId: row.SectionId,
    SectionType: row.SectionType,
    AnchorKey: row.AnchorKey,
    Placement: row.Placement,
    SortOrder: row.SortOrder,
    Title: row.Title,
    Subtitle: row.Subtitle,
    Description: row.Description,
    ContentJson: row.ContentJson,
    ImageUrl: row.ImageUrl,
    AltText: row.AltText,
    CtaLabel: row.CtaLabel,
    CtaUrl: row.CtaUrl,
    SecondaryCtaLabel: row.SecondaryCtaLabel,
    SecondaryCtaUrl: row.SecondaryCtaUrl,
  };
}

function anchorOrderExpression(pageKey) {
  const map = registry.anchorOrderMap(pageKey);
  const cases = Object.entries(map)
    .map(([key, order]) => `WHEN '${key.replace(/'/g, "")}' THEN ${order}`)
    .join(" ");
  return `CASE AnchorKey ${cases} ELSE 99 END`;
}

/* ================= ADMIN ================= */

exports.listSections = async (req, res) => {
  try {
    const pageKey = String(req.query.page || "").trim();
    const status = String(req.query.status || "").trim();
    const type = String(req.query.type || "").trim();
    const q = String(req.query.q || "").trim();

    if (pageKey && !registry.findPage(pageKey)) {
      return res.json([]);
    }

    const pool = await connectDB();
    const request = pool.request();
    const where = ["Active = 1"];
    if (pageKey) { request.input("pageKey", pageKey); where.push("PageKey = @pageKey"); }
    if (status && registry.STATUSES.includes(status)) { request.input("status", status); where.push("Status = @status"); }
    if (type && registry.findSectionType(type)) { request.input("type", type); where.push("SectionType = @type"); }
    if (q) {
      request.input("q", `%${q}%`);
      where.push("(Name LIKE @q OR Title LIKE @q)");
    }

    const result = await request.query(`
      SELECT *,
        CASE
          WHEN Status='draft' THEN 'draft'
          WHEN Status='archived' THEN 'archived'
          WHEN PublishFrom IS NOT NULL AND PublishFrom > GETDATE() THEN 'scheduled'
          WHEN PublishUntil IS NOT NULL AND PublishUntil < GETDATE() THEN 'expired'
          ELSE 'live'
        END AS LiveStatus
      FROM dbo.CmsPageSection
      WHERE ${where.join(" AND ")}
      ORDER BY
        PageKey,
        ${anchorOrderExpression(pageKey || "home")},
        Placement,
        SortOrder,
        SectionId DESC
    `);
    res.json(result.recordset.map(sectionColumns));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getSection = async (req, res) => {
  try {
    const pool = await connectDB();
    const result = await pool
      .request()
      .input("id", parseInt(req.params.id, 10) || 0)
      .query(`SELECT * FROM dbo.CmsPageSection WHERE SectionId = @id AND Active = 1`);
    if (!result.recordset.length) {
      return res.status(404).json({ message: "Section not found" });
    }
    res.json(sectionColumns(result.recordset[0]));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createSection = async (req, res) => {
  try {
    const parsed = parseSectionBody(req);
    if (!parsed.ok) return res.status(parsed.status || 400).json({ message: parsed.error });
    const data = parsed.data;

    const pool = await connectDB();

    let imageUrl = data.ImageUrl ?? null;
    let mediaId = null;
    if (req.file) {
      const saved = saveBuffer(req.file);
      imageUrl = saved.url;
      mediaId = saved.mediaId || null;
    }

    // default sort order: end of its (anchor, placement) group
    const effectivePage = data.PageKey;
    const max = await pool
      .request()
      .input("pageKey", effectivePage)
      .input("anchorKey", data.AnchorKey)
      .input("placement", data.Placement)
      .query(`
        SELECT ISNULL(MAX(SortOrder), 0) + 1 AS n
        FROM dbo.CmsPageSection
        WHERE Active = 1 AND PageKey = @pageKey AND AnchorKey = @anchorKey AND Placement = @placement
      `);
    const sortOrder = data.SortOrder ?? intOr(req.body?.sortOrder, max.recordset[0].n);

    const inserted = await pool
      .request()
      .input("Name", data.Name)
      .input("PageKey", data.PageKey)
      .input("SectionType", data.SectionType)
      .input("AnchorKey", data.AnchorKey)
      .input("Placement", data.Placement)
      .input("SortOrder", sortOrder)
      .input("Title", data.Title ?? null)
      .input("Subtitle", data.Subtitle ?? null)
      .input("Description", data.Description ?? null)
      .input("ContentJson", data.ContentJson ?? null)
      .input("ImageUrl", imageUrl)
      .input("MediaId", mediaId)
      .input("AltText", data.AltText ?? null)
      .input("CtaLabel", data.CtaLabel ?? null)
      .input("CtaUrl", data.CtaUrl ?? null)
      .input("SecondaryCtaLabel", data.SecondaryCtaLabel ?? null)
      .input("SecondaryCtaUrl", data.SecondaryCtaUrl ?? null)
      .input("Status", data.Status || "draft")
      .input("PublishFrom", data.PublishFrom ?? null)
      .input("PublishUntil", data.PublishUntil ?? null)
      .input("CreatedBy", req.user?.UserName || null)
      .query(`
        INSERT INTO dbo.CmsPageSection
          (Name, PageKey, SectionType, AnchorKey, Placement, SortOrder,
           Title, Subtitle, Description, ContentJson, ImageUrl, MediaId, AltText,
           CtaLabel, CtaUrl, SecondaryCtaLabel, SecondaryCtaUrl,
           Status, PublishFrom, PublishUntil, CreatedBy, CreatedOn, Active)
        VALUES
          (@Name, @PageKey, @SectionType, @AnchorKey, @Placement, @SortOrder,
           @Title, @Subtitle, @Description, @ContentJson, @ImageUrl, @MediaId, @AltText,
           @CtaLabel, @CtaUrl, @SecondaryCtaLabel, @SecondaryCtaUrl,
           @Status, @PublishFrom, @PublishUntil, @CreatedBy, GETDATE(), 1);
        SELECT SCOPE_IDENTITY() AS SectionId;
      `);

    invalidatePublicCache(data.PageKey);
    res.json({
      message: "Section created",
      id: inserted.recordset[0].SectionId,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateSection = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10) || 0;
    const pool = await connectDB();
    const existingResult = await pool
      .request()
      .input("id", id)
      .query(`SELECT * FROM dbo.CmsPageSection WHERE SectionId = @id AND Active = 1`);
    if (!existingResult.recordset.length) {
      return res.status(404).json({ message: "Section not found" });
    }
    const existing = existingResult.recordset[0];

    const parsed = parseSectionBody(req, { partial: true, existing });
    if (!parsed.ok) return res.status(parsed.status || 400).json({ message: parsed.error });
    const data = parsed.data;

    let imageUrl = "ImageUrl" in data ? data.ImageUrl : existing.ImageUrl;
    let mediaId = existing.MediaId;
    if (req.file) {
      const saved = saveBuffer(req.file);
      imageUrl = saved.url;
      mediaId = saved.mediaId ?? null;
    }

    const merged = { ...existing, ...data };

    await pool
      .request()
      .input("id", id)
      .input("Name", merged.Name)
      .input("PageKey", merged.PageKey)
      .input("SectionType", merged.SectionType)
      .input("AnchorKey", merged.AnchorKey)
      .input("Placement", merged.Placement)
      .input("Title", merged.Title ?? null)
      .input("Subtitle", merged.Subtitle ?? null)
      .input("Description", merged.Description ?? null)
      .input("ContentJson", merged.ContentJson ?? null)
      .input("ImageUrl", imageUrl)
      .input("MediaId", mediaId)
      .input("AltText", data.AltText !== undefined ? data.AltText : existing.AltText)
      .input("CtaLabel", merged.CtaLabel ?? null)
      .input("CtaUrl", merged.CtaUrl ?? null)
      .input("SecondaryCtaLabel", merged.SecondaryCtaLabel ?? null)
      .input("SecondaryCtaUrl", merged.SecondaryCtaUrl ?? null)
      .input("Status", merged.Status || "draft")
      .input("PublishFrom", "PublishFrom" in data ? data.PublishFrom : existing.PublishFrom)
      .input("PublishUntil", "PublishUntil" in data ? data.PublishUntil : existing.PublishUntil)
      .input("UpdatedBy", req.user?.UserName || null)
      .query(`
        UPDATE dbo.CmsPageSection SET
          Name = @Name, PageKey = @PageKey, SectionType = @SectionType,
          AnchorKey = @AnchorKey, Placement = @Placement,
          Title = @Title, Subtitle = @Subtitle, Description = @Description,
          ContentJson = @ContentJson, ImageUrl = @ImageUrl, MediaId = @MediaId,
          AltText = @AltText,
          CtaLabel = @CtaLabel, CtaUrl = @CtaUrl,
          SecondaryCtaLabel = @SecondaryCtaLabel, SecondaryCtaUrl = @SecondaryCtaUrl,
          Status = @Status, PublishFrom = @PublishFrom, PublishUntil = @PublishUntil,
          UpdatedBy = @UpdatedBy, UpdatedOn = GETDATE()
        WHERE SectionId = @id
      `);

    invalidatePublicCache(merged.PageKey);
    invalidatePublicCache(existing.PageKey);
    res.json({ message: "Section updated" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Soft delete (archive the row, keep audit trail) — same convention as
// the rest of the CMS tables.
exports.deleteSection = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10) || 0;
    const pool = await connectDB();
    const found = await pool
      .request()
      .input("id", id)
      .query(`SELECT PageKey FROM dbo.CmsPageSection WHERE SectionId = @id AND Active = 1`);
    if (!found.recordset.length) {
      return res.status(404).json({ message: "Section not found" });
    }
    await pool
      .request()
      .input("id", id)
      .query(`UPDATE dbo.CmsPageSection SET Active = 0, UpdatedOn = GETDATE() WHERE SectionId = @id`);
    invalidatePublicCache(found.recordset[0].PageKey);
    res.json({ message: "Section deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.duplicateSection = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10) || 0;
    const pool = await connectDB();
    const found = await pool
      .request()
      .input("id", id)
      .query(`SELECT * FROM dbo.CmsPageSection WHERE SectionId = @id AND Active = 1`);
    if (!found.recordset.length) {
      return res.status(404).json({ message: "Section not found" });
    }
    const src = found.recordset[0];
    const max = await pool
      .request()
      .input("pageKey", src.PageKey)
      .input("anchorKey", src.AnchorKey)
      .input("placement", src.Placement)
      .query(`
        SELECT ISNULL(MAX(SortOrder), 0) + 1 AS n
        FROM dbo.CmsPageSection
        WHERE Active = 1 AND PageKey = @pageKey AND AnchorKey = @anchorKey AND Placement = @placement
      `);
    const inserted = await pool
      .request()
      .input("Name", `${src.Name} (copy)`.slice(0, 200))
      .input("PageKey", src.PageKey)
      .input("SectionType", src.SectionType)
      .input("AnchorKey", src.AnchorKey)
      .input("Placement", src.Placement)
      .input("SortOrder", max.recordset[0].n)
      .input("Title", src.Title)
      .input("Subtitle", src.Subtitle)
      .input("Description", src.Description)
      .input("ContentJson", src.ContentJson)
      .input("ImageUrl", src.ImageUrl)
      .input("MediaId", src.MediaId)
      .input("AltText", src.AltText)
      .input("CtaLabel", src.CtaLabel)
      .input("CtaUrl", src.CtaUrl)
      .input("SecondaryCtaLabel", src.SecondaryCtaLabel)
      .input("SecondaryCtaUrl", src.SecondaryCtaUrl)
      .input("PublishFrom", src.PublishFrom)
      .input("PublishUntil", src.PublishUntil)
      .input("CreatedBy", req.user?.UserName || null)
      .query(`
        INSERT INTO dbo.CmsPageSection
          (Name, PageKey, SectionType, AnchorKey, Placement, SortOrder,
           Title, Subtitle, Description, ContentJson, ImageUrl, MediaId, AltText,
           CtaLabel, CtaUrl, SecondaryCtaLabel, SecondaryCtaUrl,
           Status, PublishFrom, PublishUntil, CreatedBy, CreatedOn, Active)
        VALUES
          (@Name, @PageKey, @SectionType, @AnchorKey, @Placement, @SortOrder,
           @Title, @Subtitle, @Description, @ContentJson, @ImageUrl, @MediaId, @AltText,
           @CtaLabel, @CtaUrl, @SecondaryCtaLabel, @SecondaryCtaUrl,
           'draft', @PublishFrom, @PublishUntil, @CreatedBy, GETDATE(), 1);
        SELECT SCOPE_IDENTITY() AS SectionId;
      `);
    invalidatePublicCache(src.PageKey);
    res.json({ message: "Section duplicated", id: inserted.recordset[0].SectionId });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Reordering: the admin UI sends the full ordered id list for ONE
// (page, anchor, placement) group after an up/down move.
exports.reorderSections = async (req, res) => {
  try {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map((v) => parseInt(v, 10)).filter(Number.isFinite) : [];
    if (!ids.length) return res.status(400).json({ message: "ids list is required" });
    const pool = await connectDB();
    let pageKey = null;
    for (let i = 0; i < ids.length; i += 1) {
      const row = await pool
        .request()
        .input("id", ids[i])
        .input("sortOrder", i + 1)
        .query(`
          SELECT PageKey FROM dbo.CmsPageSection WHERE SectionId = @id AND Active = 1;
          UPDATE dbo.CmsPageSection SET SortOrder = @sortOrder, UpdatedOn = GETDATE() WHERE SectionId = @id AND Active = 1
        `);
      if (row.recordset.length) pageKey = row.recordset[0].PageKey;
    }
    invalidatePublicCache(pageKey);
    res.json({ message: "Order saved" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Stable metadata for the admin UI: supported pages/anchors/types so the
// placement dropdowns only ever offer combinations that really exist.
exports.sectionMeta = async (_req, res) => {
  res.json({
    pages: registry.PAGES,
    sectionTypes: registry.SECTION_TYPES,
    placements: registry.PLACEMENTS,
    statuses: registry.STATUSES,
  });
};

/* ================= PUBLIC ================= */

exports.publicPageSections = async (req, res) => {
  try {
    const pageKey = String(req.query.page || "").trim();
    const page = registry.findPage(pageKey);
    if (!page) {
      res.set("Cache-Control", "no-store");
      return res.json([]);
    }

    const cached = publicCache.get(pageKey);
    if (cached && cached.expires > Date.now()) {
      res.set("Cache-Control", "public, max-age=15, stale-while-revalidate=45");
      return res.json(cached.payload);
    }

    const pool = await connectDB();
    const result = await pool
      .request()
      .input("pageKey", pageKey)
      .query(`
        SELECT SectionId, SectionType, AnchorKey, Placement, SortOrder,
               Title, Subtitle, Description, ContentJson, ImageUrl, AltText,
               CtaLabel, CtaUrl, SecondaryCtaLabel, SecondaryCtaUrl
        FROM dbo.CmsPageSection
        WHERE Active = 1
          AND Status = 'published'
          AND PageKey = @pageKey
          AND (PublishFrom IS NULL OR PublishFrom <= GETDATE())
          AND (PublishUntil IS NULL OR PublishUntil >= GETDATE())
        ORDER BY
          ${anchorOrderExpression(pageKey)},
          Placement,
          SortOrder,
          SectionId DESC
      `);

    const payload = result.recordset.map(publicSection);
    publicCache.set(pageKey, { expires: Date.now() + PUBLIC_CACHE_TTL_MS, payload });
    res.set("Cache-Control", "public, max-age=15, stale-while-revalidate=45");
    res.json(payload);
  } catch (err) {
    // Fail-safe: a broken section store must never break public pages.
    console.error("publicPageSections failed:", err.message);
    res.set("Cache-Control", "no-store");
    res.json([]);
  }
};
