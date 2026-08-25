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
