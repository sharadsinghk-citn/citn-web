/* eslint-disable */
// Dev-only mock backend for the Dynamic Page Sections feature.
//
// Lets you run the full Next.js site + admin against an in-memory store
// (same fake pool approach as pageSections.smoke.js) when no SQL Server
// is available — e.g. in CI or a sandbox. The REAL routers, controllers
// and auth middleware all run; only the database is faked.
//
//   node test/mockCmsServer.js            → http://localhost:5000
//   login with: admin / admin123
//
// Seeded with a few sample sections so public pages render immediately.

process.env.JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-me";
process.env.PAGE_SECTIONS_CACHE_TTL_MS = process.env.PAGE_SECTIONS_CACHE_TTL_MS || "5000";

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const express = require("express");
const registry = require("../src/config/pageSectionsRegistry");

const ADMIN_PASSWORD = "admin123";
const passwordHash = bcrypt.hashSync(ADMIN_PASSWORD, 8);

/* ---------------- in-memory tables ---------------- */

const db = {
  sections: [],
  media: [
    { MediaId: 1, FileName: "sample-1.png", OriginalName: "sample-1.png", MimeType: "image/png", MediaType: "image", Url: "/images/cms/sample-1.png", FileSize: 1234, AltText: "Sample", CreatedOn: new Date(), Active: 1 },
    { MediaId: 2, FileName: "sample-2.png", OriginalName: "sample-2.png", MimeType: "image/png", MediaType: "image", Url: "/images/cms/sample-2.png", FileSize: 1234, AltText: "Sample 2", CreatedOn: new Date(), Active: 1 },
  ],
  nextSectionId: 1,
  nextMediaId: 10,
};

function seed() {
  const base = {
    Active: 1, MediaId: null, AltText: null, SecondaryCtaLabel: null,
    SecondaryCtaUrl: null, CreatedBy: "seed", UpdatedBy: null,
    CreatedOn: new Date(), UpdatedOn: null,
  };
  const iso = (d) => new Date(d).toISOString();
  const week = (n) => iso(Date.now() + n * 7 * 24 * 3600 * 1000);
  db.sections = [
    { ...base, SectionId: db.nextSectionId++, Name: "AI Test Series Launch", PageKey: "home", SectionType: "promo", AnchorKey: "courses", Placement: "before", SortOrder: 1, Title: "AI Test Series 2026", Subtitle: "Admissions open", Description: "Practice with topic-wise tests, mock exams and performance analysis. Launch price for the first 100 students.", ImageUrl: "/images/cms/sample-1.png", CtaLabel: "Start Test Series", CtaUrl: "/courses", Status: "published", PublishFrom: null, PublishUntil: null, ContentJson: JSON.stringify({ badge: "New", imageSide: "left" }) },
    { ...base, SectionId: db.nextSectionId++, Name: "Upcoming Coding Competition", PageKey: "home", SectionType: "event", AnchorKey: "gallery", Placement: "after", SortOrder: 1, Title: "Inter-Batch Coding Competition", Description: "Compete with your batch — logic, speed and debugging rounds. Certificates for all finalists.", ImageUrl: null, CtaLabel: "Register Now", CtaUrl: "https://wa.me/919911011767", Status: "published", PublishFrom: null, PublishUntil: null, ContentJson: JSON.stringify({ badge: "Competition", eventDate: week(2), eventTime: "10:00 AM – 2:00 PM", location: "CITN Computer Lab, Asola" }) },
    { ...base, SectionId: db.nextSectionId++, Name: "Admissions Announcement", PageKey: "about", SectionType: "banner", AnchorKey: "hero", Placement: "before", SortOrder: 1, Title: "New batches start every Monday", Description: "Walk in for free counselling — Mon to Sat, 9 AM to 7 PM.", ImageUrl: null, CtaLabel: "Contact us", CtaUrl: "/contact", Status: "published", PublishFrom: null, PublishUntil: null, ContentJson: JSON.stringify({ badge: "Admissions", theme: "dark" }) },
    { ...base, SectionId: db.nextSectionId++, Name: "Popular Courses", PageKey: "courses", SectionType: "cards", AnchorKey: "catalog", Placement: "after", SortOrder: 1, Title: "Most popular right now", Description: "Job-oriented programs our students pick the most.", ImageUrl: null, CtaLabel: null, CtaUrl: null, Status: "published", PublishFrom: null, PublishUntil: null, ContentJson: JSON.stringify({ columns: 3, cards: [ { title: "Tally Prime with GST", description: "Accounting plus GST filing, 3 months.", badge: "Bestseller", ctaLabel: "View course", ctaUrl: "/courses" }, { title: "Graphic Design Pro", description: "Photoshop, Illustrator and real projects.", ctaLabel: "View course", ctaUrl: "/courses" }, { title: "Web Development", description: "HTML, CSS, JavaScript and deployment.", badge: "New", ctaLabel: "View course", ctaUrl: "/courses" } ] }) },
    { ...base, SectionId: db.nextSectionId++, Name: "Campus Tour Video", PageKey: "contact", SectionType: "video", AnchorKey: "map", Placement: "before", SortOrder: 1, Title: "Take a look around CITN", Description: "A quick walk through our classrooms and computer lab.", ImageUrl: null, CtaLabel: "Plan a visit", CtaUrl: "/contact", Status: "published", PublishFrom: null, PublishUntil: null, ContentJson: JSON.stringify({ badge: "Campus", videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" }) },
  ];
}
seed();

/* ---------------- fake mssql pool ---------------- */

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
  return rows.sort((a, b) => {
    const ka = ranks[a.AnchorKey] ?? 99;
    const kb = ranks[b.AnchorKey] ?? 99;
    if (ka !== kb) return ka - kb;
    const pa = a.Placement === "before" ? 0 : 1;
    const pb = b.Placement === "before" ? 0 : 1;
    if (pa !== pb) return pa - pb;
    if (a.SortOrder !== b.SortOrder) return a.SortOrder - b.SortOrder;
    return b.SectionId - a.SectionId;
  });
}

function makeFakePool() {
  return {
    request() {
      const inputs = {};
      return {
        input(name, value) { inputs[name] = value; return this; },
        async query(sql) {
          const text = sql.replace(/\s+/g, " ").trim();

          // --- auth ---
          if (text.includes("FROM dbo.UserDetail")) {
            return {
              recordset: [{
                UserId: 1, UserName: "admin", UserTypeId: 1,
                Password: passwordHash, StudentId: null, EmployeeId: null,
              }],
            };
          }

          // --- media ---
          if (text.includes("INSERT INTO dbo.CmsMedia")) {
            const row = { MediaId: db.nextMediaId++, Active: 1, CreatedOn: new Date(), ...inputs };
            db.media.unshift(row);
            return { recordset: [{ MediaId: row.MediaId }] };
          }
          if (text.includes("FROM dbo.CmsMedia")) {
            let rows = db.media.filter((m) => m.Active === 1);
            if ("q" in inputs) {
              const q = String(inputs.q).replace(/%/g, "").toLowerCase();
              rows = rows.filter((m) => `${m.OriginalName} ${m.FileName} ${m.AltText}`.toLowerCase().includes(q));
            }
            if ("type" in inputs) rows = rows.filter((m) => m.MediaType === inputs.type);
            if (text.includes("WHERE MediaId=@id")) {
              rows = db.media.filter((m) => m.MediaId === Number(inputs.id));
            }
            return { recordset: rows.map((r) => ({ ...r })) };
          }

          // --- page sections: INSERT ---
          if (text.includes("INSERT INTO dbo.CmsPageSection")) {
            const row = { SectionId: db.nextSectionId++, ...COLUMN_DEFAULTS };
            for (const key of Object.keys(COLUMN_DEFAULTS)) {
              if (key in inputs) row[key] = inputs[key];
            }
            if (text.includes("'draft', @PublishFrom")) row.Status = "draft";
            row.Active = 1;
            row.CreatedOn = new Date();
            db.sections.push(row);
            return { recordset: [{ SectionId: row.SectionId }] };
          }

          // --- page sections: UPDATE ---
          if (text.includes("UPDATE dbo.CmsPageSection SET")) {
            const row = db.sections.find((r) => r.SectionId === inputs.id && r.Active === 1);
            if (row) {
              if (text.includes("SET Active = 0")) row.Active = 0;
              else if (text.includes("SET SortOrder = @sortOrder")) row.SortOrder = inputs.sortOrder;
              else {
                for (const key of Object.keys(COLUMN_DEFAULTS)) {
                  if (key in inputs && key !== "id") row[key] = inputs[key];
                }
              }
              row.UpdatedOn = new Date();
            }
            if (text.includes("SELECT PageKey FROM dbo.CmsPageSection")) {
              const target = db.sections.find((r) => r.SectionId === inputs.id && r.Active === 1);
              return { recordset: target ? [{ PageKey: target.PageKey }] : [] };
            }
            return { recordset: [] };
          }

          // --- page sections: MAX(SortOrder) ---
          if (text.includes("ISNULL(MAX(SortOrder)")) {
            const group = db.sections.filter(
              (r) => r.Active === 1 && r.PageKey === inputs.pageKey &&
                     r.AnchorKey === inputs.anchorKey && r.Placement === inputs.placement
            );
            const max = group.reduce((acc, r) => Math.max(acc, r.SortOrder), 0);
            return { recordset: [{ n: max + 1 }] };
          }

          if (!text.includes("FROM dbo.CmsPageSection")) {
            console.warn("[mock] unhandled query:", text.slice(0, 100));
            return { recordset: [] };
          }

          // --- page sections: single row ---
          if (text.includes("SELECT * FROM dbo.CmsPageSection WHERE SectionId = @id")) {
            const row = db.sections.find((r) => r.SectionId === inputs.id && r.Active === 1);
            return { recordset: row ? [{ ...row }] : [] };
          }

          // --- page sections: public list ---
          if (text.includes("Status = 'published'")) {
            const now = new Date();
            const rows = db.sections.filter(
              (r) =>
                r.Active === 1 && r.Status === "published" && r.PageKey === inputs.pageKey &&
                (!r.PublishFrom || new Date(r.PublishFrom) <= now) &&
                (!r.PublishUntil || new Date(r.PublishUntil) >= now)
            );
            return { recordset: sortRows([...rows], text).map((r) => ({ ...r })) };
          }

          // --- page sections: admin list ---
          const rows = db.sections.filter((r) => {
            if (!r.Active) return false;
            if ("pageKey" in inputs && r.PageKey !== inputs.pageKey) return false;
            if ("status" in inputs && r.Status !== inputs.status) return false;
            if ("type" in inputs && r.SectionType !== inputs.type) return false;
            if ("q" in inputs) {
              const q = String(inputs.q).replace(/%/g, "").toLowerCase();
              if (!`${r.Name} ${r.Title || ""}`.toLowerCase().includes(q)) return false;
            }
            return true;
          });
          const withStatus = sortRows([...rows], text).map((r) => ({
            ...r,
            LiveStatus:
              r.Status === "draft" ? "draft" :
              r.Status === "archived" ? "archived" :
              r.PublishFrom && new Date(r.PublishFrom) > new Date() ? "scheduled" :
              r.PublishUntil && new Date(r.PublishUntil) < new Date() ? "expired" : "live",
          }));
          return { recordset: withStatus };
        },
      };
    },
  };
}

const dbModulePath = require.resolve("../src/config/db.js");
require.cache[dbModulePath] = {
  id: dbModulePath,
  filename: dbModulePath,
  loaded: true,
  exports: { connectDB: async () => makeFakePool(), config: {} },
};

/* ---------------- app: real routers + faked DB ---------------- */

const authRouter = require("../src/routes/auth");
const publicRouter = require("../src/routes/publicRoutes");
const cmsRouter = require("../src/routes/cms");
const path = require("path");

const app = express();
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use("/images", express.static(path.join(__dirname, "../src/images"), { maxAge: "1h" }));
app.use("/uploads", express.static(path.join(__dirname, "../src/uploads"), { maxAge: "1h" }));
app.use("/api/auth", authRouter);
app.use("/api/public", publicRouter);
app.use("/api/admin/cms", cmsRouter);

app.get("/__mock/sections", (_req, res) => res.json(db.sections));

const PORT = process.env.PORT || 5000;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`✅ Mock CITN backend (in-memory DB) on http://0.0.0.0:${PORT}`);
  console.log(`   login → admin / ${ADMIN_PASSWORD}`);
  console.log(`   seeded sections: ${db.sections.map((s) => s.Name).join(", ")}`);
  console.log(`   registry: ${registry.PAGES.map((p) => p.key).join(", ")}`);
});
