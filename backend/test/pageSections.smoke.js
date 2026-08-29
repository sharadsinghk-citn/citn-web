/* eslint-disable */
// End-to-end smoke test for the Dynamic Page Sections feature.
//
// Follows the same approach as certificateFlow.smoke.js: the mssql pool
// is faked with an in-memory store (no SQL Server needed) and the REAL
// routers + controllers + auth middleware run behind a real Express app,
// so the full HTTP surface is exercised:
//
//   create → validate → publish → appears at the right anchor/placement
//   → schedule windows → reorder → hide → duplicate → delete
//   → public payload contains only public fields
//
// Run: node test/pageSections.smoke.js

const path = require("path");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = process.env.JWT_SECRET || "smoke-test-secret";
// Disable the public payload TTL cache for this run so simulated time
// jumps (scheduling tests) are observed immediately.
process.env.PAGE_SECTIONS_CACHE_TTL_MS = "0";

const registry = require("../src/config/pageSectionsRegistry");
const {
  sanitizeUrl,
  buildContentJson,
  parseYouTubeEmbed,
} = require("../src/utils/sectionContent");

// ---------------------------------------------------------------------------
// In-memory CmsPageSection table + fake mssql pool
// ---------------------------------------------------------------------------

const db = { sections: [], nextId: 1 };
let NOW = new Date("2026-08-29T10:00:00Z");
const setNow = (iso) => { NOW = new Date(iso); };

const COLUMN_DEFAULTS = {
  Name: null, PageKey: null, SectionType: null, AnchorKey: null,
  Placement: "before", SortOrder: 0, Title: null, Subtitle: null,
  Description: null, ContentJson: null, ImageUrl: null, MediaId: null,
  AltText: null, CtaLabel: null, CtaUrl: null, SecondaryCtaLabel: null,
  SecondaryCtaUrl: null, Status: "draft", PublishFrom: null,
  PublishUntil: null, CreatedBy: null, UpdatedBy: null,
  CreatedOn: new Date(), UpdatedOn: null, Active: 1,
};

function anchorRank(sql) {
  const map = {};
  const re = /WHEN '([A-Za-z]+)' THEN (\d+)/g;
  let m;
  while ((m = re.exec(sql))) map[m[1]] = parseInt(m[2], 10);
  return map;
}

function sortRows(rows, sql) {
  const ranks = anchorRank(sql);
  const placementRank = (p) => (p === "before" ? 0 : 1);
  return rows.sort((a, b) => {
    const ka = ranks[a.AnchorKey] ?? 99;
    const kb = ranks[b.AnchorKey] ?? 99;
    if (ka !== kb) return ka - kb;
    const pa = placementRank(a.Placement);
    const pb = placementRank(b.Placement);
    if (pa !== pb) return pa - pb;
    if (a.SortOrder !== b.SortOrder) return a.SortOrder - b.SortOrder;
    return b.SectionId - a.SectionId;
  });
}

function liveStatus(row) {
  if (row.Status === "draft") return "draft";
  if (row.Status === "archived") return "archived";
  if (row.PublishFrom && new Date(row.PublishFrom) > NOW) return "scheduled";
  if (row.PublishUntil && new Date(row.PublishUntil) < NOW) return "expired";
  return "live";
}

function makeFakePool() {
  return {
    request() {
      const inputs = {};
      return {
        input(name, value) { inputs[name] = value; return this; },
        async query(sql) {
          const text = sql.replace(/\s+/g, " ").trim();

          // --- INSERT (create / duplicate) ---
          if (text.includes("INSERT INTO dbo.CmsPageSection")) {
            const row = { SectionId: db.nextId++, ...COLUMN_DEFAULTS };
            for (const key of Object.keys(COLUMN_DEFAULTS)) {
              if (key in inputs) row[key] = inputs[key];
            }
            if (text.includes("'draft', @PublishFrom")) row.Status = "draft";
            row.Active = 1;
            row.CreatedOn = new Date(NOW);
            db.sections.push(row);
            return { recordset: [{ SectionId: row.SectionId }] };
          }

          // --- UPDATE (full edit / delete / reorder) ---
          if (text.includes("UPDATE dbo.CmsPageSection SET")) {
            const row = db.sections.find(
              (r) => r.SectionId === inputs.id && r.Active === 1
            );
            if (row) {
              if (text.includes("SET Active = 0")) {
                row.Active = 0;
              } else if (text.includes("SET SortOrder = @sortOrder")) {
                row.SortOrder = inputs.sortOrder;
              } else {
                for (const key of Object.keys(COLUMN_DEFAULTS)) {
                  if (key in inputs && key !== "id") row[key] = inputs[key];
                }
              }
              row.UpdatedOn = new Date(NOW);
            }
            // reorder() runs "SELECT PageKey ...; UPDATE ..." in one batch
            if (text.includes("SELECT PageKey FROM dbo.CmsPageSection")) {
              const target = db.sections.find(
                (r) => r.SectionId === inputs.id && r.Active === 1
              );
              return { recordset: target ? [{ PageKey: target.PageKey }] : [] };
            }
            return { recordset: [] };
          }

          // --- MAX(SortOrder) lookup ---
          if (text.includes("ISNULL(MAX(SortOrder)")) {
            const group = db.sections.filter(
              (r) =>
                r.Active === 1 &&
                r.PageKey === inputs.pageKey &&
                r.AnchorKey === inputs.anchorKey &&
                r.Placement === inputs.placement
            );
            const max = group.reduce((acc, r) => Math.max(acc, r.SortOrder), 0);
            return { recordset: [{ n: max + 1 }] };
          }

          if (!text.includes("FROM dbo.CmsPageSection")) {
            throw new Error("fake pool: unsupported query: " + text.slice(0, 120));
          }

          // --- SELECT * WHERE SectionId = @id AND Active = 1 ---
          if (text.includes("SELECT * FROM dbo.CmsPageSection WHERE SectionId = @id")) {
            const row = db.sections.find(
              (r) => r.SectionId === inputs.id && r.Active === 1
            );
            return { recordset: row ? [{ ...row }] : [] };
          }

          // --- PUBLIC list (published + schedule window checked HERE, like GETDATE()) ---
          if (text.includes("Status = 'published'")) {
            const rows = db.sections.filter(
              (r) =>
                r.Active === 1 &&
                r.Status === "published" &&
                r.PageKey === inputs.pageKey &&
                (!r.PublishFrom || new Date(r.PublishFrom) <= NOW) &&
                (!r.PublishUntil || new Date(r.PublishUntil) >= NOW)
            );
            return { recordset: sortRows([...rows], text).map((r) => ({ ...r })) };
          }

          // --- ADMIN list (LiveStatus computed, like the promotions list) ---
          const rows = db.sections.filter((r) => {
            if (!r.Active) return false;
            if ("pageKey" in inputs && r.PageKey !== inputs.pageKey) return false;
            if ("status" in inputs && r.Status !== inputs.status) return false;
            if ("type" in inputs && r.SectionType !== inputs.type) return false;
            if ("q" in inputs) {
              const q = String(inputs.q).replace(/%/g, "").toLowerCase();
              const hay = `${r.Name} ${r.Title || ""}`.toLowerCase();
              if (!hay.includes(q)) return false;
            }
            return true;
          });
          const withStatus = sortRows([...rows], text).map((r) => ({
            ...r,
            LiveStatus: liveStatus(r),
          }));
          return { recordset: withStatus };
        },
      };
    },
  };
}

// Inject the fake pool BEFORE requiring anything that touches config/db.
const dbModulePath = require.resolve("../src/config/db.js");
require.cache[dbModulePath] = {
  id: dbModulePath,
  filename: dbModulePath,
  loaded: true,
  exports: { connectDB: async () => makeFakePool(), config: {} },
};

// ---------------------------------------------------------------------------
// Real HTTP app: real routers, real auth middleware, real controllers
// ---------------------------------------------------------------------------

const express = require("express");
const adminRouter = require("../src/routes/cms");
const publicRouter = require("../src/routes/publicRoutes");

const app = express();
app.use(express.json());
app.use("/api/admin/cms", adminRouter);
app.use("/api/public", publicRouter);

const server = app.listen(0, "127.0.0.1");
const base = async () => {
  // Poll instead of relying on the "listening" event — the bind may
  // complete before our listener is registered.
  for (let i = 0; i < 100; i += 1) {
    const addr = server.address();
    if (addr && addr.port) return `http://127.0.0.1:${addr.port}`;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("smoke server never started");
};

const adminToken = jwt.sign(
  { UserId: 1, UserName: "admin", UserTypeId: 1, role: "admin" },
  process.env.JWT_SECRET,
  { expiresIn: "1h" }
);
const studentToken = jwt.sign(
  { UserId: 9, UserName: "student", UserTypeId: 3, role: "student" },
  process.env.JWT_SECRET,
  { expiresIn: "1h" }
);

let pass = 0;
let fail = 0;
function check(name, ok, extra) {
  if (ok) { pass += 1; console.log("  ✅", name); }
  else { fail += 1; console.error("  ❌", name, extra !== undefined ? JSON.stringify(extra) : ""); }
}

async function j(method, url, body, token) {
  const res = await fetch(`${BASE}${url}`, {
    method,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  try { data = await res.json(); } catch { /* ignore */ }
  return { status: res.status, data };
}

const promoPayload = {
  name: "AI Test Series Launch",
  pageKey: "home",
  sectionType: "promo",
  anchorKey: "courses",
  placement: "before",
  title: "AI Test Series 2026",
  subtitle: "New",
  description: "Practice with topic-wise tests, mock exams and performance analysis.",
  imageUrl: "/images/cms/test-series.jpg",
  ctaLabel: "Start Test Series",
  ctaUrl: "/courses",
  status: "published",
};

let BASE = "";
let createdId = 0;

(async () => {
  try {
  await base().then((u) => { BASE = u; });

  console.log("\n1) AUTH — admin CRUD APIs are protected");
  const anonList = await j("GET", "/api/admin/cms/page-sections");
  check("anonymous list rejected", anonList.status === 401, anonList.status);
  const studentList = await j("GET", "/api/admin/cms/page-sections", undefined, studentToken);
  check("non-admin role rejected", studentList.status === 403, studentList.status);
  const anonCreate = await j("POST", "/api/admin/cms/page-sections", promoPayload);
  check("anonymous create rejected", anonCreate.status === 401, anonCreate.status);

  console.log("\n2) VALIDATION — registry-driven page/anchor/type rules");
  const badPage = await j("POST", "/api/admin/cms/page-sections", { ...promoPayload, pageKey: "http://evil" }, adminToken);
  check("unknown page rejected", badPage.status === 400, badPage.data);
  const badAnchor = await j("POST", "/api/admin/cms/page-sections", { ...promoPayload, anchorKey: "testimonials" }, adminToken);
  check("anchor that does not exist on page rejected", badAnchor.status === 400, badAnchor.data);
  const wrongPageAnchor = await j("POST", "/api/admin/cms/page-sections", { ...promoPayload, pageKey: "contact", anchorKey: "courses" }, adminToken);
  check("anchor from another page rejected", wrongPageAnchor.status === 400, wrongPageAnchor.data);
  const badType = await j("POST", "/api/admin/cms/page-sections", { ...promoPayload, sectionType: "iframe" }, adminToken);
  check("unsupported section type rejected", badType.status === 400, badType.data);
  const noName = await j("POST", "/api/admin/cms/page-sections", { ...promoPayload, name: "  " }, adminToken);
  check("empty name rejected", noName.status === 400, noName.data);

  console.log("\n3) SECURITY — URL / content sanitisation");
  const jsUrl = await j("POST", "/api/admin/cms/page-sections", { ...promoPayload, name: "evil", ctaUrl: "javascript:alert(1)" }, adminToken);
  check("javascript: CTA accepted for storage but sanitised", jsUrl.status === 200, jsUrl.data);
  const stored = await j("GET", `/api/admin/cms/page-sections/${jsUrl.data.id}`, undefined, adminToken);
  check("javascript: URL neutralised to null", stored.data.CtaUrl === null, stored.data.CtaUrl);
  const protoRelative = sanitizeUrl("//evil.com/x");
  check("protocol-relative URL rejected", protoRelative === null, protoRelative);
  const dataUrl = sanitizeUrl("data:text/html,<script>");
  check("data: URL rejected", dataUrl === null, dataUrl);
  check("internal path allowed", sanitizeUrl("/courses?x=1") === "/courses?x=1");
  check("https allowed", sanitizeUrl("https://wa.me/919911011767") === "https://wa.me/919911011767");
  const badJson = await j("POST", "/api/admin/cms/page-sections", { ...promoPayload, name: "badjson", sectionType: "cards", contentJson: "{not json" }, adminToken);
  check("malformed contentJson rejected", badJson.status === 400, badJson.data);
  const tooManyCards = await j("POST", "/api/admin/cms/page-sections", {
    ...promoPayload, name: "manycards", sectionType: "cards",
    contentJson: { cards: Array.from({ length: 13 }, (_, i) => ({ title: `c${i}` })) },
  }, adminToken);
  check("more than 12 cards rejected", tooManyCards.status === 400, tooManyCards.data);
  check("non-YouTube video rejected", parseYouTubeEmbed("https://player.vimeo.com/video/123") === null);
  check("YouTube watch URL canonicalised", parseYouTubeEmbed("https://www.youtube.com/watch?v=abc123defs") === "https://www.youtube-nocookie.com/embed/abc123defs");
  const badVideo = await j("POST", "/api/admin/cms/page-sections", { ...promoPayload, name: "badvideo", sectionType: "video", contentJson: { videoUrl: "https://vimeo.com/1" } }, adminToken);
  check("non-YouTube video content rejected", badVideo.status === 400, badVideo.data);

  console.log("\n4) DRAFT VISIBILITY — draft must not appear publicly");
  const draft = await j("POST", "/api/admin/cms/page-sections", { ...promoPayload, name: "Draft banner", status: "draft" }, adminToken);
  check("draft created", draft.status === 200 && draft.data.id > 0, draft.data);
  let pub = await j("GET", "/api/public/page-sections?page=home");
  check("draft not in public feed", Array.isArray(pub.data) && !pub.data.some((s) => s.SectionId === draft.data.id), pub.data?.length);

  console.log("\n5) CREATE → PUBLISH → correct location (spec example: before Courses)");
  const created = await j("POST", "/api/admin/cms/page-sections", promoPayload, adminToken);
  createdId = created.data.id;
  check("section created with id", created.status === 200 && createdId > 0, created.data);
  pub = await j("GET", "/api/public/page-sections?page=home");
  const mine = pub.data.find((s) => s.SectionId === createdId);
  check("published section visible on homepage", !!mine, pub.data);
  check("anchor + placement preserved", mine && mine.AnchorKey === "courses" && mine.Placement === "before", mine);
  check("type + CTA preserved", mine && mine.SectionType === "promo" && mine.CtaUrl === "/courses", mine);

  console.log("\n6) PUBLIC PAYLOAD — rendering fields only");
  const adminRow = await j("GET", `/api/admin/cms/page-sections/${createdId}`, undefined, adminToken);
  const adminKeys = Object.keys(adminRow.data);
  check("admin row keeps audit fields", ["CreatedBy", "CreatedOn", "Status"].every((k) => adminKeys.includes(k)), adminKeys);
  const publicKeys = Object.keys(mine || {});
  check("public payload has no audit/schedule fields",
    !publicKeys.some((k) => ["Name", "Status", "PublishFrom", "PublishUntil", "CreatedBy", "UpdatedBy"].includes(k)),
    publicKeys);
  const about = await j("GET", "/api/public/page-sections?page=about");
  check("homepage section not leaked to about page", Array.isArray(about.data) && about.data.length === 0, about.data);
  const unknownPage = await j("GET", "/api/public/page-sections?page=does-not-exist");
  check("unknown page returns empty list", Array.isArray(unknownPage.data) && unknownPage.data.length === 0);

  console.log("\n7) CACHE INVALIDATION — edit reflects immediately on public page");
  await j("PUT", `/api/admin/cms/page-sections/${createdId}`, { title: "AI Test Series 2027" }, adminToken);
  pub = await j("GET", "/api/public/page-sections?page=home");
  const edited = pub.data.find((s) => s.SectionId === createdId);
  check("title edit visible immediately (cache invalidated)", edited && edited.Title === "AI Test Series 2027", edited?.Title);

  console.log("\n8) SCHEDULING — backend decides visibility");
  setNow("2026-08-29T10:00:00Z");
  const future = await j("POST", "/api/admin/cms/page-sections", {
    ...promoPayload, name: "Campaign", publishFrom: "2026-09-01T09:00:00Z", publishUntil: "2026-09-10T23:59:00Z",
  }, adminToken);
  pub = await j("GET", "/api/public/page-sections?page=home");
  check("before schedule window → hidden", !pub.data.some((s) => s.SectionId === future.data.id));
  const listView = await j("GET", `/api/admin/cms/page-sections?page=home&status=published`, undefined, adminToken);
  const futureRow = listView.data.find((r) => r.SectionId === future.data.id);
  check("admin sees 'scheduled' live status", futureRow && futureRow.LiveStatus === "scheduled", listView.data && listView.data.map((r) => [r.SectionId, r.Status, r.LiveStatus]));
  setNow("2026-09-05T10:00:00Z");
  pub = await j("GET", "/api/public/page-sections?page=home");
  check("during schedule → visible", pub.data.some((s) => s.SectionId === future.data.id));
  setNow("2026-09-11T10:00:00Z");
  pub = await j("GET", "/api/public/page-sections?page=home");
  check("after expiry → hidden", !pub.data.some((s) => s.SectionId === future.data.id));
  const futureRow2 = await j("GET", `/api/admin/cms/page-sections/${future.data.id}`, undefined, adminToken);
  check("row still exists after expiry", futureRow2.status === 200);
  const badDates = await j("PUT", `/api/admin/cms/page-sections/${createdId}`, { publishFrom: "2026-09-10T00:00:00Z", publishUntil: "2026-09-01T00:00:00Z" }, adminToken);
  check("until < from rejected", badDates.status === 400, badDates.data);
  const badDate = await j("PUT", `/api/admin/cms/page-sections/${createdId}`, { publishFrom: "not-a-date" }, adminToken);
  check("invalid date rejected", badDate.status === 400, badDate.data);

  console.log("\n9) ORDERING — multiple sections around the same anchor");
  setNow("2026-08-29T10:00:00Z");
  const s2 = await j("POST", "/api/admin/cms/page-sections", { ...promoPayload, name: "Test Series", sortOrder: 2 }, adminToken);
  const s3 = await j("POST", "/api/admin/cms/page-sections", { ...promoPayload, name: "Scholarship Banner", sortOrder: 3 }, adminToken);
  pub = await j("GET", "/api/public/page-sections?page=home");
  let beforeCourses = pub.data.filter((s) => s.AnchorKey === "courses" && s.Placement === "before");
  check("new sections appended to the group",
    beforeCourses.map((s) => s.SectionId).includes(s2.data.id) && beforeCourses.map((s) => s.SectionId).includes(s3.data.id),
    beforeCourses.map((s) => s.SectionId));
  // the group also contains the sanitised 'evil' section from test 3 —
  // reorder the FULL visible group: createdId first, then s2, s3, evil.
  const groupAfterCreate = beforeCourses.map((s) => s.SectionId);
  const fullGroup = [createdId, s2.data.id, s3.data.id, ...groupAfterCreate.filter((id) => ![createdId, s2.data.id, s3.data.id].includes(id))];
  await j("POST", "/api/admin/cms/page-sections/reorder", { ids: fullGroup }, adminToken);
  pub = await j("GET", "/api/public/page-sections?page=home");
  beforeCourses = pub.data.filter((s) => s.AnchorKey === "courses" && s.Placement === "before");
  check("reorder endpoint applies new order",
    JSON.stringify(beforeCourses.map((s) => s.SectionId)) === JSON.stringify(fullGroup),
    beforeCourses.map((s) => s.SectionId));
  // move the last one to the front
  const moved = [fullGroup[fullGroup.length - 1], ...fullGroup.slice(0, -1)];
  await j("POST", "/api/admin/cms/page-sections/reorder", { ids: moved }, adminToken);
  pub = await j("GET", "/api/public/page-sections?page=home");
  const reordered = pub.data.filter((s) => s.AnchorKey === "courses" && s.Placement === "before");
  check("move-to-front order sticks",
    JSON.stringify(reordered.map((s) => s.SectionId)) === JSON.stringify(moved),
    reordered.map((s) => s.SectionId));

  console.log("\n10) DIFFERENT ANCHOR — after Gallery (spec example 19)");
  const galleryAfter = await j("POST", "/api/admin/cms/page-sections", {
    ...promoPayload, name: "Coding Competition", sectionType: "event", anchorKey: "gallery",
    placement: "after", contentJson: { eventDate: "2026-09-20T00:00:00.000Z", eventTime: "10 AM - 2 PM", location: "CITN Lab, Asola" },
  }, adminToken);
  pub = await j("GET", "/api/public/page-sections?page=home");
  const comp = pub.data.find((s) => s.SectionId === galleryAfter.data.id);
  check("event section at gallery/after", comp && comp.AnchorKey === "gallery" && comp.Placement === "after", comp);
  const compContent = JSON.parse(comp.ContentJson || "{}");
  check("event content stored (date/time/venue)", compContent.eventDate && compContent.eventTime && compContent.location, compContent);

  console.log("\n11) HIDE — unpublish without deleting");
  await j("PUT", `/api/admin/cms/page-sections/${createdId}`, { status: "draft" }, adminToken);
  pub = await j("GET", "/api/public/page-sections?page=home");
  check("unpublished section disappears publicly", !pub.data.some((s) => s.SectionId === createdId));
  const stillThere = await j("GET", `/api/admin/cms/page-sections/${createdId}`, undefined, adminToken);
  check("section still exists for admin after hide", stillThere.status === 200 && stillThere.data.Status === "draft");
  const otherSectionsRemain = pub.data.filter((s) => s.AnchorKey === "courses" && s.Placement === "before").length;
  check("rest of page sections unaffected", otherSectionsRemain === 3, otherSectionsRemain);

  console.log("\n12) DUPLICATE + DELETE + ARCHIVE");
  const dup = await j("POST", `/api/admin/cms/page-sections/${s2.data.id}/duplicate`, undefined, adminToken);
  check("duplicate created as new draft", dup.status === 200 && dup.data.id > 0 && dup.data.id !== s2.data.id, dup.data);
  const dupRow = await j("GET", `/api/admin/cms/page-sections/${dup.data.id}`, undefined, adminToken);
  check("duplicate is a draft copy", dupRow.data.Status === "draft" && dupRow.data.Name.includes("(copy)"), dupRow.data);
  pub = await j("GET", "/api/public/page-sections?page=home");
  check("duplicate not public (draft)", !pub.data.some((s) => s.SectionId === dup.data.id));
  const del = await j("DELETE", `/api/admin/cms/page-sections/${dup.data.id}`, undefined, adminToken);
  check("delete accepted", del.status === 200, del.data);
  const gone = await j("GET", `/api/admin/cms/page-sections/${dup.data.id}`, undefined, adminToken);
  check("deleted section gone (soft delete)", gone.status === 404, gone.status);
  pub = await j("GET", "/api/public/page-sections?page=home");
  check("deleted section not public", !pub.data.some((s) => s.SectionId === dup.data.id));

  console.log("\n13) FILTERS + PERSISTENCE — list survives 're-login'");
  const reloginToken = jwt.sign(
    { UserId: 1, UserName: "admin", UserTypeId: 1, role: "admin" },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
  const afterRelogin = await j("GET", "/api/admin/cms/page-sections", undefined, reloginToken);
  check("sections persist after logout/login", afterRelogin.status === 200 && afterRelogin.data.length >= 4, afterRelogin.data?.length);
  const filtered = await j("GET", "/api/admin/cms/page-sections?page=home&type=event", undefined, adminToken);
  check("filter by type works", filtered.data.every((r) => r.SectionType === "event") && filtered.data.length >= 1, filtered.data?.length);
  const byName = await j("GET", "/api/admin/cms/page-sections?q=Competition", undefined, adminToken);
  check("search works", byName.data.length >= 1 && byName.data[0].Name === "Coding Competition", byName.data?.length);
  const meta = await j("GET", "/api/admin/cms/page-sections/meta", undefined, adminToken);
  check("meta exposes registry for admin UI", meta.status === 200 && meta.data.pages?.length === 4 && meta.data.sectionTypes?.length === 7, meta.data);

  console.log("\n14) FAIL-SAFE — bad row in store never breaks the public page");
  db.sections.push({
    ...COLUMN_DEFAULTS,
    SectionId: 999999, PageKey: "home", SectionType: "unknown-type-from-future",
    AnchorKey: "hero", Placement: "before", Status: "published", Active: 1,
    ContentJson: "{corrupted",
  });
  pub = await j("GET", "/api/public/page-sections?page=home");
  check("public endpoint still returns healthy sections", Array.isArray(pub.data) && pub.data.length >= 3, pub.data?.length);
  db.sections = db.sections.filter((r) => r.SectionId !== 999999);

  console.log("\n15) PURE VALIDATORS — unit checks");
  check("bad JSON rejected by buildContentJson", buildContentJson("cards", "{oops").ok === false);
  const cards = buildContentJson("cards", { cards: [{ title: "Tally Pro", description: "Advanced", ctaLabel: "See", ctaUrl: "/courses", junk: "<script>alert(1)</script>" }] });
  const cardJson = JSON.stringify(cards.value);
  check("unknown card keys dropped", cards.ok && !cardJson.includes("<script") && !("junk" in (cards.value.cards?.[0] || {})), cards.value);
  const event = buildContentJson("event", { eventDate: "2026-12-01", location: "Auditorium" });
  check("event content validated", event.ok && !!event.value.eventDate && event.value.location === "Auditorium", event.value);
  check("registry anchors match real pages", registry.findPage("home").anchors.length === 11 && registry.anchorExists("contact", "map"));
  const anchored = await j("GET", "/api/public/page-sections?page=contact");
  check("contact page feed currently empty", Array.isArray(anchored.data) && anchored.data.length === 0);
  } catch (err) {
  fail += 1;
  console.error("TEST HARNESS ERROR:", err);
  } finally {
    // Exit directly: undici keep-alive sockets would otherwise hold
    // server.close() open forever.
    console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
    process.exit(fail ? 1 : 0);
  }
})();
