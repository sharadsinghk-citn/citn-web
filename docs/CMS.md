# CITN Content Management System

The existing Express + MSSQL + JWT admin stack now includes a CMS. Existing login, courses, fees, enrollments and student/teacher portals are unchanged.

## What was reused

- `backend/src/middleware/auth.js` and `roleCheck.js` (`UserTypeId = 1` = admin)
- `connectDB()` MSSQL pool
- Multer memory uploads, written under `backend/src/images/`
- Static serving at `/images` and `/uploads`
- Next.js `/api/admin/[...path]` proxy
- Existing `MasterCourse` table (new nullable columns only)

## New database tables

Created automatically on backend start by `backend/src/scripts/ensureCmsSchema.js`:

| Table | Purpose |
| --- | --- |
| `CmsMedia` | Shared media library |
| `CmsGalleryCategory` | Admin-managed gallery categories |
| `CmsGalleryItem` | Gallery images + metadata |
| `CmsSocialPost` | Instagram posts/reels (URL + thumbnail, not re-hosted video) |
| `CmsHomepageSlide` | Hero slides |
| `CmsPromotion` | Scheduled promotional banners |
| `CmsCourseCategory` | Course categories / subcategories |
| `CmsCourseTag` | Reusable tags |
| `CmsCourseTagMap` | Course ↔ tag many-to-many |

`MasterCourse` gained: `CategoryId`, `SubcategoryId`, `CourseLevel`, `CourseType`, `Keywords`, `Featured`, `DisplayOrder`, `DiscountedFee`, `Certificate`. Existing rows keep working (defaults / nulls).

## Admin API (JWT + admin role required)

Base: `/api/admin/cms`

- `GET/POST /media` · `DELETE /media/:id`
- `GET/POST /gallery` · `PUT/DELETE /gallery/:id` · `POST /gallery/reorder`
- `GET/POST /gallery/categories` · `PUT/DELETE /gallery/categories/:id`
- `GET/POST /social` · `PUT/DELETE /social/:id`
- `GET/POST /slides` · `PUT/DELETE /slides/:id`
- `GET/POST /promotions` · `PUT/DELETE /promotions/:id`
- `GET/POST /course-categories` · `PUT/DELETE /course-categories/:id`
- `GET/POST /course-tags` · `PUT/DELETE /course-tags/:id`
- `GET /courses/:id/meta` · `PUT /courses/:id/tags`

Uploads accept `jpg jpeg png webp gif mp4 webm`. Media still referenced by gallery/homepage/social cannot be deleted.

## Public API (no auth)

- `GET /api/public/gallery`
- `GET /api/public/social?placement=homepage|about`
- `GET /api/public/homepage` → `{ slides, promotions }`
- `GET /api/public/course-filters`
- `GET /api/public/courses/filter?category=&level=&type=&tags=&q=`
- Existing `GET /api/public/courses` is unchanged

Promotions are live only when `Status='published'` and the current time is between `StartDate` and `EndDate` (checked in SQL).

## Admin workflow

1. **Gallery image**  
   Login → Content → Gallery → Add image → upload → publish.

2. **Instagram post**  
   Content → Social media → paste Instagram URL → optional thumbnail/caption → set placement (homepage / about / both) → publish.  
   Frontend never iframes Instagram; it shows thumbnail + “View on Instagram”.

3. **Homepage promotion**  
   Content → Homepage → Promotions → title, image, CTA, start/end dates → status published.

4. **Hero slide**  
   Content → Homepage → Hero slides → image + heading + CTA. If no CMS slides exist, the original HomeBanner files still show.

5. **Course category / tags**  
   Courses → Categories / Tags → add names. Edit a course and assign category + tags.

6. **Public course filters**  
   `/courses?category=accounting&level=Beginner&tags=beginner,job-oriented`

## Environment

No new env vars. Uses existing:

- `DB_SERVER`, `DB_DATABASE`, `DB_USER`, `DB_PASSWORD`
- `JWT_SECRET`
- `NEXT_PUBLIC_BACKEND_URL` / `BACKEND_URL` on the Next.js app

## Migration

Restart the backend. `ensureCmsSchema()` creates missing tables/columns and seeds default categories/tags if those tables are empty. It does not drop or overwrite existing course data.

## Dynamic page sections (2026-08-29)

Admin-created sections (banners, promos, events, cards, CTAs, video) that
render inside the existing public pages at admin-chosen positions — no code
changes or deployments needed. This is a structured CMS, not a page builder.

### New table

`CmsPageSection` (created automatically by `ensureCmsSchema()` on backend
start) + index `IX_CmsPageSection_Page (PageKey, Status, Active)`:

```
SectionId, Name, PageKey, SectionType, AnchorKey, Placement, SortOrder,
Title, Subtitle, Description, ContentJson, ImageUrl, MediaId, AltText,
CtaLabel, CtaUrl, SecondaryCtaLabel, SecondaryCtaUrl,
Status (draft|published|archived), PublishFrom, PublishUntil,
CreatedBy, UpdatedBy, CreatedOn, UpdatedOn, Active
```

### Pages + anchors

Anchors are stable keys mirroring the real sections on each page (kept in
`backend/src/config/pageSectionsRegistry.js` and
`frontend/src/lib/pageSections.ts`):

| Page | Anchors (in order) |
|---|---|
| home | hero, intro, stats, promotions, courses, howItWorks, gallery, youtube, instagram, cta, footer |
| about | hero, stats, coreConcepts, missionVision, foundersMessage, faculty, achievements, gallery, youtube, instagram, cta, footer |
| contact | hero, contactForm, map, footer |
| courses | hero, catalog, footer |

A section stores `pageKey + anchorKey + placement(before/after)` and renders
in the matching `<SectionSlot />` marker on that page. Multiple sections
around the same anchor are ordered by `SortOrder` (up/down arrows in the
admin list; `POST /page-sections/reorder` persists the new order).

### Section types

`banner` (announcement strip) · `promo` (image + heading + CTA, optional
background) · `imageText` (image side + text) · `cta` (centered dark band) ·
`event` (date/time/venue + register CTA) · `cards` (2–4 column card grid,
max 12 cards) · `video` (YouTube-only, click-to-load embed). Flexible fields
(badge, theme, bgImage, imageSide, event fields, cards) live in
`ContentJson` — validated and key-filtered by
`backend/src/utils/sectionContent.js`, never stored or rendered as raw HTML.

### APIs

Admin (JWT + admin role, under `/api/admin/cms`):

- `GET /page-sections?page=&status=&type=&q=` — list with computed `LiveStatus`
- `POST /page-sections` (multipart optional `file`) · `GET/PUT/DELETE /page-sections/:id`
- `POST /page-sections/:id/duplicate` — copies as draft
- `POST /page-sections/reorder` — `{ ids: [...] }` for one placement group
- `GET /page-sections/meta` — pages/anchors/types for the admin UI

Public:

- `GET /api/public/page-sections?page=home` — **one request per page**;
  returns only published + in-schedule sections (checked in SQL with
  `GETDATE()`), ordered for placement, projection limited to rendering
  fields. Served from a 30 s in-memory cache invalidated on every admin
  mutation (`PAGE_SECTIONS_CACHE_TTL_MS` overrides). Errors return `[]` —
  the public page never breaks because of this feature.

### Frontend

- `frontend/src/components/sections/` — `DynamicSectionsProvider` (single
  fetch per page) + `SectionSlot` (stable anchor markers) +
  `DynamicSectionRenderer` (type map + error boundary; one broken section
  renders nothing, the rest of the page is untouched).
- Admin UI: **Content → Page sections** (`/admin/content/sections`) with
  list + filters (page/status/type/search), create/edit (`/new`, `/[id]`)
  and a device-width preview (`/preview/[id]`) available for drafts — no
  publishing needed to preview.
- Media reuses the existing CmsMedia library and upload endpoint
  (images are client-compressed to ≤0.6 MB / 1920 px before upload).
- CTA destinations accept internal paths, http(s), WhatsApp/Instagram/
  YouTube presets (the site's existing links), `mailto:` and `tel:` —
  `javascript:` / `data:` / protocol-relative URLs are stripped server-side.

Dev/testing helper: `node backend/test/mockCmsServer.js` runs the real
routers against an in-memory database (no SQL Server) and seeds sample
sections; `node backend/test/pageSections.smoke.js` runs the 61-check
API test suite.

### With zero sections created, existing pages render exactly as before.
