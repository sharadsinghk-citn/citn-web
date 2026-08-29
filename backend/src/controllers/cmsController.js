const fs = require("fs");
const { connectDB } = require("../config/db");
const { saveBuffer, absoluteMediaPath } = require("../utils/cmsUpload");

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 140);
}

function bool(value, fallback = 0) {
  if (value === undefined || value === null || value === "") return fallback;
  return value === true || value === "true" || value === "1" || value === 1 ? 1 : 0;
}

function parseInstagram(url) {
  const match = String(url || "").match(
    /(?:instagram\.com|instagr\.am)\/(p|reel|reels|tv)\/([^/?#]+)/i
  );
  if (!match) return { ok: false };
  const kind = match[1].toLowerCase();
  return {
    ok: true,
    contentType: kind === "p" ? "post" : "reel",
    externalId: match[2],
  };
}

function parseYouTube(url) {
  const value = String(url || "").trim();
  let id = null;
  let kind = "video";
  const shorts = value.match(/youtube\.com\/shorts\/([A-Za-z0-9_-]{6,})/i);
  const live = value.match(/youtube\.com\/live\/([A-Za-z0-9_-]{6,})/i);
  const embed = value.match(/youtube\.com\/embed\/([A-Za-z0-9_-]{6,})/i);
  const watch = value.match(/[?&]v=([A-Za-z0-9_-]{6,})/i);
  const short = value.match(/youtu\.be\/([A-Za-z0-9_-]{6,})/i);
  if (shorts) { id = shorts[1]; kind = "shorts"; }
  else if (live) { id = live[1]; kind = "live"; }
  else if (embed) { id = embed[1]; }
  else if (watch) { id = watch[1]; }
  else if (short) { id = short[1]; }
  if (!id) return { ok: false };
  return {
    ok: true,
    contentType: kind,
    externalId: id,
    thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    embedUrl: `https://www.youtube.com/embed/${id}`,
  };
}

function detectPlatform(url) {
  const value = String(url || "");
  if (/youtube\.com|youtu\.be/i.test(value)) return "YouTube";
  if (/instagram\.com|instagr\.am/i.test(value)) return "Instagram";
  return null;
}

function parseSocialUrl(platform, url) {
  if (platform === "YouTube") return parseYouTube(url);
  return parseInstagram(url);
}

async function saveUploadedMedia(pool, file, altText) {
  const saved = saveBuffer(file);
  const inserted = await pool
    .request()
    .input("FileName", saved.fileName)
    .input("OriginalName", saved.originalName || null)
    .input("MimeType", saved.mimeType || null)
    .input("MediaType", saved.mediaType)
    .input("Url", saved.url)
    .input("FileSize", saved.fileSize || null)
    .input("AltText", altText || null)
    .query(`
      INSERT INTO dbo.CmsMedia
        (FileName, OriginalName, MimeType, MediaType, Url, FileSize, AltText, CreatedOn, Active)
      VALUES
        (@FileName, @OriginalName, @MimeType, @MediaType, @Url, @FileSize, @AltText, GETDATE(), 1);
      SELECT SCOPE_IDENTITY() AS MediaId;
    `);
  return {
    mediaId: inserted.recordset[0].MediaId,
    url: saved.url,
    fileName: saved.fileName,
    mediaType: saved.mediaType,
  };
}

async function mediaInUse(pool, mediaId, url) {
  const result = await pool
    .request()
    .input("id", mediaId || 0)
    .input("url", url || "")
    .query(`
      SELECT
        (SELECT COUNT(*) FROM dbo.CmsGalleryItem WHERE Active=1 AND (MediaId=@id OR ImageUrl=@url)) AS gallery,
        (SELECT COUNT(*) FROM dbo.CmsSocialPost WHERE Active=1 AND (MediaId=@id OR ThumbnailUrl=@url)) AS social,
        (SELECT COUNT(*) FROM dbo.CmsHomepageSlide WHERE Active=1 AND (MediaId=@id OR ImageUrl=@url)) AS slides,
        (SELECT COUNT(*) FROM dbo.CmsPromotion WHERE Active=1 AND (MediaId=@id OR ImageUrl=@url)) AS promos,
        (SELECT COUNT(*) FROM dbo.CmsPageSection WHERE Active=1 AND (MediaId=@id OR ImageUrl=@url OR (@url <> '' AND CHARINDEX(@url, ISNULL(ContentJson,'')) > 0)) AND (MediaId IS NOT NULL OR ImageUrl IS NOT NULL OR ContentJson IS NOT NULL)) AS sections
    `);
  const row = result.recordset[0];
  return row.gallery + row.social + row.slides + row.promos + row.sections;
}

/* ================= MEDIA ================= */

exports.listMedia = async (req, res) => {
  try {
    const { q, type } = req.query;
    const pool = await connectDB();
    const request = pool.request();
    let where = "WHERE Active = 1";
    if (q) {
      request.input("q", `%${q}%`);
      where += " AND (OriginalName LIKE @q OR FileName LIKE @q OR AltText LIKE @q)";
    }
    if (type === "image" || type === "video") {
      request.input("type", type);
      where += " AND MediaType = @type";
    }
    const result = await request.query(`
      SELECT * FROM dbo.CmsMedia ${where} ORDER BY MediaId DESC
    `);
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.uploadMedia = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });
    const pool = await connectDB();
    const saved = await saveUploadedMedia(pool, req.file, req.body.altText);
    res.json({ message: "Uploaded", ...saved });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

exports.deleteMedia = async (req, res) => {
  try {
    const pool = await connectDB();
    const found = await pool
      .request()
      .input("id", req.params.id)
      .query("SELECT * FROM dbo.CmsMedia WHERE MediaId=@id");
    if (!found.recordset.length) {
      return res.status(404).json({ message: "Media not found" });
    }
    const item = found.recordset[0];
    const used = await mediaInUse(pool, item.MediaId, item.Url);
    if (used > 0) {
      return res.status(409).json({
        message: "Media is still in use and cannot be deleted",
        inUse: used,
      });
    }
    await pool
      .request()
      .input("id", item.MediaId)
      .query("UPDATE dbo.CmsMedia SET Active=0 WHERE MediaId=@id");
    const disk = absoluteMediaPath(item.FileName);
    if (fs.existsSync(disk)) fs.unlinkSync(disk);
    res.json({ message: "Media deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/* ================= GALLERY CATEGORIES ================= */

exports.listGalleryCategories = async (_req, res) => {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT c.*,
        (SELECT COUNT(*) FROM dbo.CmsGalleryItem g WHERE g.CategoryId=c.CategoryId AND g.Active=1) AS ItemCount
      FROM dbo.CmsGalleryCategory c
      WHERE c.Active=1
      ORDER BY c.DisplayOrder, c.Name
    `);
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createGalleryCategory = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    if (!name) return res.status(400).json({ message: "Name is required" });
    const pool = await connectDB();
    const exists = await pool
      .request()
      .input("name", name)
      .query("SELECT 1 FROM dbo.CmsGalleryCategory WHERE LOWER(Name)=LOWER(@name) AND Active=1");
    if (exists.recordset.length) {
      return res.status(409).json({ message: "Category already exists" });
    }
    const max = await pool.request().query("SELECT ISNULL(MAX(DisplayOrder),0)+1 AS n FROM dbo.CmsGalleryCategory");
    await pool
      .request()
      .input("Name", name)
      .input("Slug", slugify(name))
      .input("DisplayOrder", max.recordset[0].n)
      .query(`
        INSERT INTO dbo.CmsGalleryCategory (Name, Slug, DisplayOrder, Active)
        VALUES (@Name, @Slug, @DisplayOrder, 1)
      `);
    res.json({ message: "Category created" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateGalleryCategory = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    if (!name) return res.status(400).json({ message: "Name is required" });
    const pool = await connectDB();
    await pool
      .request()
      .input("id", req.params.id)
      .input("Name", name)
      .input("Slug", slugify(name))
      .input("DisplayOrder", req.body.displayOrder ?? 0)
      .query(`
        UPDATE dbo.CmsGalleryCategory
        SET Name=@Name, Slug=@Slug, DisplayOrder=@DisplayOrder
        WHERE CategoryId=@id
      `);
    res.json({ message: "Category updated" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteGalleryCategory = async (req, res) => {
  try {
    const pool = await connectDB();
    const used = await pool
      .request()
      .input("id", req.params.id)
      .query("SELECT COUNT(*) AS c FROM dbo.CmsGalleryItem WHERE CategoryId=@id AND Active=1");
    if (used.recordset[0].c > 0) {
      return res.status(409).json({
        message: "Category is in use. Reassign gallery items first.",
      });
    }
    await pool
      .request()
      .input("id", req.params.id)
      .query("UPDATE dbo.CmsGalleryCategory SET Active=0 WHERE CategoryId=@id");
    res.json({ message: "Category deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.reorderGalleryCategories = async (req, res) => {
  try {
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    const pool = await connectDB();
    for (const item of items) {
      await pool
        .request()
        .input("id", item.id)
        .input("order", item.displayOrder)
        .query("UPDATE dbo.CmsGalleryCategory SET DisplayOrder=@order WHERE CategoryId=@id");
    }
    res.json({ message: "Order saved" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/* ================= GALLERY ITEMS ================= */

exports.listGalleryItems = async (req, res) => {
  try {
    const { q, category, published } = req.query;
    const pool = await connectDB();
    const request = pool.request();
    let where = "WHERE g.Active=1";
    if (q) {
      request.input("q", `%${q}%`);
      where += " AND (g.Title LIKE @q OR g.Description LIKE @q OR g.AltText LIKE @q)";
    }
    if (category) {
      request.input("category", category);
      where += " AND (c.Slug=@category OR g.CategoryId=@category)";
    }
    if (published === "1" || published === "0") {
      request.input("published", Number(published));
      where += " AND g.Published=@published";
    }
    const result = await request.query(`
      SELECT g.*, c.Name AS CategoryName, c.Slug AS CategorySlug
      FROM dbo.CmsGalleryItem g
      LEFT JOIN dbo.CmsGalleryCategory c ON c.CategoryId = g.CategoryId
      ${where}
      ORDER BY g.DisplayOrder, g.GalleryId DESC
    `);
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createGalleryItem = async (req, res) => {
  try {
    const title = String(req.body.title || "").trim();
    if (!title) return res.status(400).json({ message: "Title is required" });
    const pool = await connectDB();
    let imageUrl = req.body.imageUrl || null;
    let mediaId = req.body.mediaId || null;
    if (req.file) {
      const saved = await saveUploadedMedia(pool, req.file, req.body.altText);
      imageUrl = saved.url;
      mediaId = saved.mediaId;
    }
    const max = await pool.request().query("SELECT ISNULL(MAX(DisplayOrder),0)+1 AS n FROM dbo.CmsGalleryItem");
    await pool
      .request()
      .input("Title", title)
      .input("Description", req.body.description || null)
      .input("CategoryId", req.body.categoryId || null)
      .input("MediaId", mediaId)
      .input("ImageUrl", imageUrl)
      .input("AltText", req.body.altText || title)
      .input("EventDate", req.body.eventDate || null)
      .input("Featured", bool(req.body.featured))
      .input("Published", bool(req.body.published, 1))
      .input("DisplayOrder", req.body.displayOrder ?? max.recordset[0].n)
      .query(`
        INSERT INTO dbo.CmsGalleryItem
          (Title, Description, CategoryId, MediaId, ImageUrl, AltText, EventDate, Featured, Published, DisplayOrder, CreatedOn, Active)
        VALUES
          (@Title, @Description, @CategoryId, @MediaId, @ImageUrl, @AltText, @EventDate, @Featured, @Published, @DisplayOrder, GETDATE(), 1)
      `);
    res.json({ message: "Gallery item created" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateGalleryItem = async (req, res) => {
  try {
    const pool = await connectDB();
    let extra = "";
    const request = pool
      .request()
      .input("id", req.params.id)
      .input("Title", req.body.title)
      .input("Description", req.body.description || null)
      .input("CategoryId", req.body.categoryId || null)
      .input("AltText", req.body.altText || null)
      .input("EventDate", req.body.eventDate || null)
      .input("Featured", bool(req.body.featured))
      .input("Published", bool(req.body.published, 1))
      .input("DisplayOrder", req.body.displayOrder ?? 0);

    if (req.file) {
      const saved = await saveUploadedMedia(pool, req.file, req.body.altText);
      request.input("ImageUrl", saved.url).input("MediaId", saved.mediaId);
      extra = ", ImageUrl=@ImageUrl, MediaId=@MediaId";
    } else if (req.body.imageUrl) {
      request.input("ImageUrl", req.body.imageUrl);
      extra = ", ImageUrl=@ImageUrl";
    }

    await request.query(`
      UPDATE dbo.CmsGalleryItem
      SET Title=@Title, Description=@Description, CategoryId=@CategoryId,
          AltText=@AltText, EventDate=@EventDate, Featured=@Featured,
          Published=@Published, DisplayOrder=@DisplayOrder, UpdatedOn=GETDATE()
          ${extra}
      WHERE GalleryId=@id
    `);
    res.json({ message: "Gallery item updated" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteGalleryItem = async (req, res) => {
  try {
    const pool = await connectDB();
    await pool
      .request()
      .input("id", req.params.id)
      .query("UPDATE dbo.CmsGalleryItem SET Active=0, Published=0 WHERE GalleryId=@id");
    res.json({ message: "Gallery item deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.reorderGalleryItems = async (req, res) => {
  try {
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    const pool = await connectDB();
    for (const item of items) {
      await pool
        .request()
        .input("id", item.id)
        .input("order", item.displayOrder)
        .query("UPDATE dbo.CmsGalleryItem SET DisplayOrder=@order WHERE GalleryId=@id");
    }
    res.json({ message: "Order saved" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/* ================= SOCIAL ================= */

exports.listSocial = async (req, res) => {
  try {
    const { q, placement, platform } = req.query;
    const pool = await connectDB();
    const request = pool.request();
    let where = "WHERE Active=1";
    if (q) {
      request.input("q", `%${q}%`);
      where += " AND (Title LIKE @q OR Caption LIKE @q OR Url LIKE @q)";
    }
    if (placement) {
      request.input("placement", placement);
      where += " AND (Placement=@placement OR Placement='both')";
    }
    if (platform) {
      request.input("platform", platform);
      where += " AND Platform=@platform";
    }
    const result = await request.query(`
      SELECT * FROM dbo.CmsSocialPost ${where} ORDER BY DisplayOrder, SocialId DESC
    `);
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createSocial = async (req, res) => {
  try {
    const url = String(req.body.url || "").trim();
    const platform = req.body.platform || detectPlatform(url) || "Instagram";
    if (!url) {
      const label = platform === "YouTube" ? "YouTube URL" : "Instagram URL";
      return res.status(400).json({ message: `${label} is required` });
    }
    const parsed = parseSocialUrl(platform, url);
    if (!parsed.ok) {
      return res.status(400).json({
        message:
          platform === "YouTube"
            ? "Enter a valid YouTube video URL"
            : "Enter a valid Instagram post or reel URL",
      });
    }
    const pool = await connectDB();
    let thumbnailUrl = req.body.thumbnailUrl || parsed.thumbnail || null;
    let mediaId = req.body.mediaId || null;
    if (req.file) {
      const saved = await saveUploadedMedia(pool, req.file, req.body.title);
      thumbnailUrl = saved.url;
      mediaId = saved.mediaId;
    }
    const max = await pool.request().query("SELECT ISNULL(MAX(DisplayOrder),0)+1 AS n FROM dbo.CmsSocialPost");
    await pool
      .request()
      .input("Platform", platform)
      .input("ContentType", req.body.contentType || parsed.contentType)
      .input("Url", url)
      .input("ExternalId", parsed.externalId)
      .input("Title", req.body.title || null)
      .input("Caption", req.body.caption || null)
      .input("ThumbnailUrl", thumbnailUrl)
      .input("MediaId", mediaId)
      .input("Placement", req.body.placement || "homepage")
      .input("Featured", bool(req.body.featured))
      .input("Published", bool(req.body.published, 1))
      .input("DisplayOrder", req.body.displayOrder ?? max.recordset[0].n)
      .input("PublishDate", req.body.publishDate || null)
      .query(`
        INSERT INTO dbo.CmsSocialPost
          (Platform, ContentType, Url, ExternalId, Title, Caption, ThumbnailUrl, MediaId, Placement, Featured, Published, DisplayOrder, PublishDate, CreatedOn, Active)
        VALUES
          (@Platform, @ContentType, @Url, @ExternalId, @Title, @Caption, @ThumbnailUrl, @MediaId, @Placement, @Featured, @Published, @DisplayOrder, @PublishDate, GETDATE(), 1)
      `);
    res.json({ message: "Social post created" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateSocial = async (req, res) => {
  try {
    const url = String(req.body.url || "").trim();
    const platform = req.body.platform || (url ? detectPlatform(url) : null) || "Instagram";
    const parsed = url ? parseSocialUrl(platform, url) : null;
    if (url && !parsed.ok) {
      return res.status(400).json({
        message:
          platform === "YouTube"
            ? "Enter a valid YouTube video URL"
            : "Enter a valid Instagram post or reel URL",
      });
    }
    const pool = await connectDB();
    let extra = "";
    const request = pool
      .request()
      .input("id", req.params.id)
      .input("Platform", platform)
      .input("ContentType", req.body.contentType || (parsed && parsed.contentType) || "post")
      .input("Title", req.body.title || null)
      .input("Caption", req.body.caption || null)
      .input("Placement", req.body.placement || "homepage")
      .input("Featured", bool(req.body.featured))
      .input("Published", bool(req.body.published, 1))
      .input("DisplayOrder", req.body.displayOrder ?? 0)
      .input("PublishDate", req.body.publishDate || null);

    if (url) {
      request.input("Url", url).input("ExternalId", parsed.externalId);
      extra += ", Url=@Url, ExternalId=@ExternalId";
      if (parsed.thumbnail && !req.file) {
        request.input("ThumbnailUrl", parsed.thumbnail);
        extra += ", ThumbnailUrl=@ThumbnailUrl";
      }
    }

    if (req.file) {
      const saved = await saveUploadedMedia(pool, req.file, req.body.title);
      request.input("ThumbnailUrl", saved.url).input("MediaId", saved.mediaId);
      extra += ", ThumbnailUrl=@ThumbnailUrl, MediaId=@MediaId";
    }

    await request.query(`
      UPDATE dbo.CmsSocialPost
      SET Platform=@Platform, ContentType=@ContentType,
          Title=@Title, Caption=@Caption, Placement=@Placement, Featured=@Featured,
          Published=@Published, DisplayOrder=@DisplayOrder, PublishDate=@PublishDate
          ${extra}
      WHERE SocialId=@id
    `);
    res.json({ message: "Social post updated" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteSocial = async (req, res) => {
  try {
    const pool = await connectDB();
    await pool
      .request()
      .input("id", req.params.id)
      .query("UPDATE dbo.CmsSocialPost SET Active=0, Published=0 WHERE SocialId=@id");
    res.json({ message: "Social post deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.reorderSocial = async (req, res) => {
  try {
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    const pool = await connectDB();
    for (const item of items) {
      await pool
        .request()
        .input("id", item.id)
        .input("order", item.displayOrder)
        .query("UPDATE dbo.CmsSocialPost SET DisplayOrder=@order WHERE SocialId=@id");
    }
    res.json({ message: "Order saved" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/* ================= HOMEPAGE SLIDES ================= */

exports.listSlides = async (_req, res) => {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT * FROM dbo.CmsHomepageSlide WHERE Active=1 ORDER BY DisplayOrder, SlideId DESC
    `);
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createSlide = async (req, res) => {
  try {
    const pool = await connectDB();
    let imageUrl = req.body.imageUrl || null;
    let mediaId = req.body.mediaId || null;
    if (req.file) {
      const saved = await saveUploadedMedia(pool, req.file, req.body.heading);
      imageUrl = saved.url;
      mediaId = saved.mediaId;
    }
    const max = await pool.request().query("SELECT ISNULL(MAX(DisplayOrder),0)+1 AS n FROM dbo.CmsHomepageSlide");
    await pool
      .request()
      .input("Heading", req.body.heading || null)
      .input("Subheading", req.body.subheading || null)
      .input("Description", req.body.description || null)
      .input("ImageUrl", imageUrl)
      .input("MediaId", mediaId)
      .input("CtaText", req.body.ctaText || null)
      .input("CtaUrl", req.body.ctaUrl || null)
      .input("Published", bool(req.body.published, 1))
      .input("DisplayOrder", req.body.displayOrder ?? max.recordset[0].n)
      .query(`
        INSERT INTO dbo.CmsHomepageSlide
          (Heading, Subheading, Description, ImageUrl, MediaId, CtaText, CtaUrl, Published, DisplayOrder, CreatedOn, Active)
        VALUES
          (@Heading, @Subheading, @Description, @ImageUrl, @MediaId, @CtaText, @CtaUrl, @Published, @DisplayOrder, GETDATE(), 1)
      `);
    res.json({ message: "Slide created" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateSlide = async (req, res) => {
  try {
    const pool = await connectDB();
    let extra = "";
    const request = pool
      .request()
      .input("id", req.params.id)
      .input("Heading", req.body.heading || null)
      .input("Subheading", req.body.subheading || null)
      .input("Description", req.body.description || null)
      .input("CtaText", req.body.ctaText || null)
      .input("CtaUrl", req.body.ctaUrl || null)
      .input("Published", bool(req.body.published, 1))
      .input("DisplayOrder", req.body.displayOrder ?? 0);
    if (req.file) {
      const saved = await saveUploadedMedia(pool, req.file, req.body.heading);
      request.input("ImageUrl", saved.url).input("MediaId", saved.mediaId);
      extra = ", ImageUrl=@ImageUrl, MediaId=@MediaId";
    }
    await request.query(`
      UPDATE dbo.CmsHomepageSlide
      SET Heading=@Heading, Subheading=@Subheading, Description=@Description,
          CtaText=@CtaText, CtaUrl=@CtaUrl, Published=@Published, DisplayOrder=@DisplayOrder
          ${extra}
      WHERE SlideId=@id
    `);
    res.json({ message: "Slide updated" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteSlide = async (req, res) => {
  try {
    const pool = await connectDB();
    await pool
      .request()
      .input("id", req.params.id)
      .query("UPDATE dbo.CmsHomepageSlide SET Active=0, Published=0 WHERE SlideId=@id");
    res.json({ message: "Slide deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.reorderSlides = async (req, res) => {
  try {
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    const pool = await connectDB();
    for (const item of items) {
      await pool
        .request()
        .input("id", item.id)
        .input("order", item.displayOrder)
        .query("UPDATE dbo.CmsHomepageSlide SET DisplayOrder=@order WHERE SlideId=@id");
    }
    res.json({ message: "Order saved" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/* ================= PROMOTIONS ================= */

exports.listPromotions = async (_req, res) => {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT *,
        CASE
          WHEN Active=0 THEN 'inactive'
          WHEN Status='draft' THEN 'draft'
          WHEN StartDate IS NOT NULL AND StartDate > GETDATE() THEN 'scheduled'
          WHEN EndDate IS NOT NULL AND EndDate < GETDATE() THEN 'expired'
          ELSE 'published'
        END AS LiveStatus
      FROM dbo.CmsPromotion
      WHERE Active=1
      ORDER BY DisplayOrder, PromoId DESC
    `);
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createPromotion = async (req, res) => {
  try {
    const title = String(req.body.title || "").trim();
    if (!title) return res.status(400).json({ message: "Title is required" });
    const pool = await connectDB();
    let imageUrl = req.body.imageUrl || null;
    let mediaId = req.body.mediaId || null;
    if (req.file) {
      const saved = await saveUploadedMedia(pool, req.file, title);
      imageUrl = saved.url;
      mediaId = saved.mediaId;
    }
    const max = await pool.request().query("SELECT ISNULL(MAX(DisplayOrder),0)+1 AS n FROM dbo.CmsPromotion");
    await pool
      .request()
      .input("Title", title)
      .input("Subtitle", req.body.subtitle || null)
      .input("ImageUrl", imageUrl)
      .input("MediaId", mediaId)
      .input("CtaText", req.body.ctaText || null)
      .input("CtaUrl", req.body.ctaUrl || null)
      .input("StartDate", req.body.startDate || null)
      .input("EndDate", req.body.endDate || null)
      .input("Status", req.body.status || "published")
      .input("Featured", bool(req.body.featured))
      .input("DisplayOrder", req.body.displayOrder ?? max.recordset[0].n)
      .query(`
        INSERT INTO dbo.CmsPromotion
          (Title, Subtitle, ImageUrl, MediaId, CtaText, CtaUrl, StartDate, EndDate, Status, Featured, DisplayOrder, CreatedOn, Active)
        VALUES
          (@Title, @Subtitle, @ImageUrl, @MediaId, @CtaText, @CtaUrl, @StartDate, @EndDate, @Status, @Featured, @DisplayOrder, GETDATE(), 1)
      `);
    res.json({ message: "Promotion created" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updatePromotion = async (req, res) => {
  try {
    const pool = await connectDB();
    let extra = "";
    const request = pool
      .request()
      .input("id", req.params.id)
      .input("Title", req.body.title)
      .input("Subtitle", req.body.subtitle || null)
      .input("CtaText", req.body.ctaText || null)
      .input("CtaUrl", req.body.ctaUrl || null)
      .input("StartDate", req.body.startDate || null)
      .input("EndDate", req.body.endDate || null)
      .input("Status", req.body.status || "published")
      .input("Featured", bool(req.body.featured))
      .input("DisplayOrder", req.body.displayOrder ?? 0);
    if (req.file) {
      const saved = await saveUploadedMedia(pool, req.file, req.body.title);
      request.input("ImageUrl", saved.url).input("MediaId", saved.mediaId);
      extra = ", ImageUrl=@ImageUrl, MediaId=@MediaId";
    }
    await request.query(`
      UPDATE dbo.CmsPromotion
      SET Title=@Title, Subtitle=@Subtitle, CtaText=@CtaText, CtaUrl=@CtaUrl,
          StartDate=@StartDate, EndDate=@EndDate, Status=@Status, Featured=@Featured,
          DisplayOrder=@DisplayOrder ${extra}
      WHERE PromoId=@id
    `);
    res.json({ message: "Promotion updated" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deletePromotion = async (req, res) => {
  try {
    const pool = await connectDB();
    await pool
      .request()
      .input("id", req.params.id)
      .query("UPDATE dbo.CmsPromotion SET Active=0 WHERE PromoId=@id");
    res.json({ message: "Promotion deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/* ================= COURSE TAXONOMY ================= */

exports.listCourseCategories = async (_req, res) => {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT c.*, p.Name AS ParentName,
        (SELECT COUNT(*) FROM dbo.MasterCourse mc WHERE mc.CategoryId=c.CategoryId) AS CourseCount
      FROM dbo.CmsCourseCategory c
      LEFT JOIN dbo.CmsCourseCategory p ON p.CategoryId = c.ParentId
      WHERE c.Active=1
      ORDER BY c.DisplayOrder, c.Name
    `);
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createCourseCategory = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    if (!name) return res.status(400).json({ message: "Name is required" });
    const pool = await connectDB();
    const exists = await pool
      .request()
      .input("name", name)
      .query("SELECT 1 FROM dbo.CmsCourseCategory WHERE LOWER(Name)=LOWER(@name) AND Active=1");
    if (exists.recordset.length) return res.status(409).json({ message: "Category already exists" });
    const max = await pool.request().query("SELECT ISNULL(MAX(DisplayOrder),0)+1 AS n FROM dbo.CmsCourseCategory");
    await pool
      .request()
      .input("Name", name)
      .input("Slug", slugify(name))
      .input("ParentId", req.body.parentId || null)
      .input("DisplayOrder", req.body.displayOrder ?? max.recordset[0].n)
      .query(`
        INSERT INTO dbo.CmsCourseCategory (Name, Slug, ParentId, DisplayOrder, Active)
        VALUES (@Name, @Slug, @ParentId, @DisplayOrder, 1)
      `);
    res.json({ message: "Category created" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateCourseCategory = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    if (!name) return res.status(400).json({ message: "Name is required" });
    const pool = await connectDB();
    await pool
      .request()
      .input("id", req.params.id)
      .input("Name", name)
      .input("Slug", slugify(name))
      .input("ParentId", req.body.parentId || null)
      .input("DisplayOrder", req.body.displayOrder ?? 0)
      .query(`
        UPDATE dbo.CmsCourseCategory
        SET Name=@Name, Slug=@Slug, ParentId=@ParentId, DisplayOrder=@DisplayOrder
        WHERE CategoryId=@id
      `);
    res.json({ message: "Category updated" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteCourseCategory = async (req, res) => {
  try {
    const pool = await connectDB();
    const used = await pool
      .request()
      .input("id", req.params.id)
      .query("SELECT COUNT(*) AS c FROM dbo.MasterCourse WHERE CategoryId=@id OR SubcategoryId=@id");
    if (used.recordset[0].c > 0) {
      return res.status(409).json({ message: "Category is assigned to courses" });
    }
    await pool
      .request()
      .input("id", req.params.id)
      .query("UPDATE dbo.CmsCourseCategory SET Active=0 WHERE CategoryId=@id");
    res.json({ message: "Category deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.listCourseTags = async (_req, res) => {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT t.*,
        (SELECT COUNT(*) FROM dbo.CmsCourseTagMap m WHERE m.TagId=t.TagId) AS CourseCount
      FROM dbo.CmsCourseTag t
      WHERE t.Active=1
      ORDER BY t.Name
    `);
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createCourseTag = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    if (!name) return res.status(400).json({ message: "Name is required" });
    const pool = await connectDB();
    const exists = await pool
      .request()
      .input("name", name)
      .query("SELECT 1 FROM dbo.CmsCourseTag WHERE LOWER(Name)=LOWER(@name) AND Active=1");
    if (exists.recordset.length) return res.status(409).json({ message: "Tag already exists" });
    await pool
      .request()
      .input("Name", name)
      .input("Slug", slugify(name))
      .query("INSERT INTO dbo.CmsCourseTag (Name, Slug, Active) VALUES (@Name, @Slug, 1)");
    res.json({ message: "Tag created" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateCourseTag = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    if (!name) return res.status(400).json({ message: "Name is required" });
    const pool = await connectDB();
    await pool
      .request()
      .input("id", req.params.id)
      .input("Name", name)
      .input("Slug", slugify(name))
      .query("UPDATE dbo.CmsCourseTag SET Name=@Name, Slug=@Slug WHERE TagId=@id");
    res.json({ message: "Tag updated" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteCourseTag = async (req, res) => {
  try {
    const pool = await connectDB();
    await pool.request().input("id", req.params.id).query("DELETE FROM dbo.CmsCourseTagMap WHERE TagId=@id");
    await pool.request().input("id", req.params.id).query("UPDATE dbo.CmsCourseTag SET Active=0 WHERE TagId=@id");
    res.json({ message: "Tag deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.setCourseTags = async (req, res) => {
  try {
    const courseId = req.params.id;
    const tagIds = Array.isArray(req.body.tagIds) ? req.body.tagIds : [];
    const pool = await connectDB();
    await pool.request().input("id", courseId).query("DELETE FROM dbo.CmsCourseTagMap WHERE CourseId=@id");
    for (const tagId of tagIds) {
      await pool
        .request()
        .input("CourseId", courseId)
        .input("TagId", tagId)
        .query("INSERT INTO dbo.CmsCourseTagMap (CourseId, TagId) VALUES (@CourseId, @TagId)");
    }
    res.json({ message: "Tags updated" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getCourseMeta = async (req, res) => {
  try {
    const pool = await connectDB();
    const tags = await pool
      .request()
      .input("id", req.params.id)
      .query(`
        SELECT t.TagId, t.Name, t.Slug
        FROM dbo.CmsCourseTagMap m
        JOIN dbo.CmsCourseTag t ON t.TagId = m.TagId
        WHERE m.CourseId=@id AND t.Active=1
      `);
    res.json({ tags: tags.recordset });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/* ================= PUBLIC ================= */

exports.publicGallery = async (req, res) => {
  try {
    const { category, featured } = req.query;
    const pool = await connectDB();
    const request = pool.request();
    let where = "WHERE g.Active=1 AND g.Published=1";
    if (category) {
      request.input("category", category);
      where += " AND c.Slug=@category";
    }
    if (featured === "1") where += " AND g.Featured=1";
    const result = await request.query(`
      SELECT g.GalleryId, g.Title, g.Description, g.ImageUrl, g.AltText, g.EventDate,
             g.Featured, g.DisplayOrder, c.Name AS CategoryName, c.Slug AS CategorySlug
      FROM dbo.CmsGalleryItem g
      LEFT JOIN dbo.CmsGalleryCategory c ON c.CategoryId = g.CategoryId
      ${where}
      ORDER BY g.DisplayOrder, g.GalleryId DESC
    `);
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.publicSocial = async (req, res) => {
  try {
    const placement = req.query.placement || "homepage";
    const platform = req.query.platform || "Instagram";
    const pool = await connectDB();
    const result = await pool
      .request()
      .input("placement", placement)
      .input("platform", platform)
      .query(`
        SELECT SocialId, Platform, ContentType, Url, ExternalId, Title, Caption,
               ThumbnailUrl, Placement, Featured, DisplayOrder, PublishDate, CreatedOn
        FROM dbo.CmsSocialPost
        WHERE Active=1 AND Published=1
          AND Platform=@platform
          AND (Placement=@placement OR Placement='both')
          AND (PublishDate IS NULL OR PublishDate <= GETDATE())
        ORDER BY Featured DESC, DisplayOrder, SocialId DESC
      `);
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.publicHomepage = async (_req, res) => {
  try {
    const pool = await connectDB();
    const slides = await pool.request().query(`
      SELECT SlideId, Heading, Subheading, Description, ImageUrl, CtaText, CtaUrl, DisplayOrder
      FROM dbo.CmsHomepageSlide
      WHERE Active=1 AND Published=1
      ORDER BY DisplayOrder, SlideId DESC
    `);
    const promotions = await pool.request().query(`
      SELECT PromoId, Title, Subtitle, ImageUrl, CtaText, CtaUrl, Featured, DisplayOrder
      FROM dbo.CmsPromotion
      WHERE Active=1
        AND Status='published'
        AND (StartDate IS NULL OR StartDate <= GETDATE())
        AND (EndDate IS NULL OR EndDate >= GETDATE())
      ORDER BY DisplayOrder, PromoId DESC
    `);
    res.json({
      slides: slides.recordset,
      promotions: promotions.recordset,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.publicCourseFilters = async (_req, res) => {
  try {
    const pool = await connectDB();
    const categories = await pool.request().query(`
      SELECT CategoryId, Name, Slug, ParentId
      FROM dbo.CmsCourseCategory
      WHERE Active=1
      ORDER BY DisplayOrder, Name
    `);
    const tags = await pool.request().query(`
      SELECT TagId, Name, Slug FROM dbo.CmsCourseTag WHERE Active=1 ORDER BY Name
    `);
    res.json({ categories: categories.recordset, tags: tags.recordset });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.publicFilteredCourses = async (req, res) => {
  try {
    const {
      q,
      category,
      tags,
      level,
      type,
      minFee,
      maxFee,
    } = req.query;
    const pool = await connectDB();
    const request = pool.request();
    let where = "WHERE mc.OnWeb=1 AND mc.Active=1";

    if (q) {
      request.input("q", `%${q}%`);
      where += ` AND (
        mc.CourseName LIKE @q
        OR mc.CourseDescription LIKE @q
        OR ISNULL(mc.Keywords,'') LIKE @q
      )`;
    }
    if (category) {
      request.input("category", category);
      where += " AND (cat.Slug=@category OR sub.Slug=@category)";
    }
    if (level) {
      request.input("level", level);
      where += " AND LOWER(ISNULL(mc.CourseLevel,'')) = LOWER(@level)";
    }
    if (type) {
      request.input("type", type);
      where += " AND LOWER(ISNULL(mc.CourseType,'')) = LOWER(@type)";
    }
    if (minFee) {
      request.input("minFee", Number(minFee));
      where += " AND ISNULL(mc.DiscountedFee, mc.CourseFees) >= @minFee";
    }
    if (maxFee) {
      request.input("maxFee", Number(maxFee));
      where += " AND ISNULL(mc.DiscountedFee, mc.CourseFees) <= @maxFee";
    }

    let tagJoin = "";
    if (tags) {
      const slugs = String(tags)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (slugs.length) {
        slugs.forEach((slug, i) => request.input(`tag${i}`, slug));
        const inList = slugs.map((_, i) => `@tag${i}`).join(",");
        tagJoin = `
          AND mc.CourseId IN (
            SELECT m.CourseId
            FROM dbo.CmsCourseTagMap m
            JOIN dbo.CmsCourseTag t ON t.TagId = m.TagId
            WHERE t.Slug IN (${inList})
            GROUP BY m.CourseId
            HAVING COUNT(DISTINCT t.Slug) = ${slugs.length}
          )
        `;
      }
    }

    const result = await request.query(`
      SELECT
        mc.CourseId, mc.CourseName, mc.CourseFees, mc.DiscountedFee,
        mc.CourseDuration, mc.CourseDescription, mc.CoursePoster,
        mc.CourseLevel, mc.CourseType, mc.Featured, mc.Certificate, mc.DisplayOrder,
        cat.Name AS CategoryName, cat.Slug AS CategorySlug,
        sub.Name AS SubcategoryName, sub.Slug AS SubcategorySlug,
        (
          SELECT t.Name AS name, t.Slug AS slug
          FROM dbo.CmsCourseTagMap m
          JOIN dbo.CmsCourseTag t ON t.TagId = m.TagId
          WHERE m.CourseId = mc.CourseId
          FOR JSON PATH
        ) AS TagsJson
      FROM dbo.MasterCourse mc
      LEFT JOIN dbo.CmsCourseCategory cat ON cat.CategoryId = mc.CategoryId
      LEFT JOIN dbo.CmsCourseCategory sub ON sub.CategoryId = mc.SubcategoryId
      ${where}
      ${tagJoin}
      ORDER BY ISNULL(mc.DisplayOrder, 0), mc.CourseName
    `);

    const rows = result.recordset.map((row) => ({
      ...row,
      Tags: row.TagsJson ? JSON.parse(row.TagsJson) : [],
    }));
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
