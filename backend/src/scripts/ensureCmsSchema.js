const { connectDB } = require("../config/db");

async function columnExists(pool, table, column) {
  const result = await pool
    .request()
    .input("table", table)
    .input("column", column)
    .query(`
      SELECT 1 AS ok
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = 'dbo'
        AND TABLE_NAME = @table
        AND COLUMN_NAME = @column
    `);
  return result.recordset.length > 0;
}

async function tableExists(pool, table) {
  const result = await pool
    .request()
    .input("table", table)
    .query(`
      SELECT 1 AS ok
      FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_SCHEMA = 'dbo'
        AND TABLE_NAME = @table
        AND TABLE_TYPE = 'BASE TABLE'
    `);
  return result.recordset.length > 0;
}

async function addColumnIfMissing(pool, table, column, definition) {
  if (!(await columnExists(pool, table, column))) {
    await pool.request().query(
      `ALTER TABLE dbo.[${table}] ADD [${column}] ${definition}`
    );
    console.log(`✅ Added column dbo.${table}.${column}`);
  }
}

async function ensureCmsSchema() {
  const pool = await connectDB();

  if (!(await tableExists(pool, "CmsMedia"))) {
    await pool.request().query(`
      CREATE TABLE dbo.CmsMedia (
        MediaId INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        FileName NVARCHAR(300) NOT NULL,
        OriginalName NVARCHAR(300) NULL,
        MimeType NVARCHAR(120) NULL,
        MediaType NVARCHAR(20) NOT NULL,
        Url NVARCHAR(500) NOT NULL,
        FileSize INT NULL,
        AltText NVARCHAR(300) NULL,
        CreatedOn DATETIME NOT NULL CONSTRAINT DF_CmsMedia_CreatedOn DEFAULT (GETDATE()),
        Active BIT NOT NULL CONSTRAINT DF_CmsMedia_Active DEFAULT (1)
      )
    `);
    console.log("✅ Created table dbo.CmsMedia");
  }

  if (!(await tableExists(pool, "CmsGalleryCategory"))) {
    await pool.request().query(`
      CREATE TABLE dbo.CmsGalleryCategory (
        CategoryId INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        Name NVARCHAR(120) NOT NULL,
        Slug NVARCHAR(140) NOT NULL,
        DisplayOrder INT NOT NULL CONSTRAINT DF_CmsGalleryCategory_Order DEFAULT (0),
        Active BIT NOT NULL CONSTRAINT DF_CmsGalleryCategory_Active DEFAULT (1)
      )
    `);
    console.log("✅ Created table dbo.CmsGalleryCategory");
  }

  if (!(await tableExists(pool, "CmsGalleryItem"))) {
    await pool.request().query(`
      CREATE TABLE dbo.CmsGalleryItem (
        GalleryId INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        Title NVARCHAR(200) NOT NULL,
        Description NVARCHAR(MAX) NULL,
        CategoryId INT NULL,
        MediaId INT NULL,
        ImageUrl NVARCHAR(500) NULL,
        AltText NVARCHAR(300) NULL,
        EventDate DATE NULL,
        Featured BIT NOT NULL CONSTRAINT DF_CmsGalleryItem_Featured DEFAULT (0),
        Published BIT NOT NULL CONSTRAINT DF_CmsGalleryItem_Published DEFAULT (1),
        DisplayOrder INT NOT NULL CONSTRAINT DF_CmsGalleryItem_Order DEFAULT (0),
        CreatedOn DATETIME NOT NULL CONSTRAINT DF_CmsGalleryItem_CreatedOn DEFAULT (GETDATE()),
        UpdatedOn DATETIME NULL,
        Active BIT NOT NULL CONSTRAINT DF_CmsGalleryItem_Active DEFAULT (1)
      )
    `);
    console.log("✅ Created table dbo.CmsGalleryItem");
  }

  if (!(await tableExists(pool, "CmsSocialPost"))) {
    await pool.request().query(`
      CREATE TABLE dbo.CmsSocialPost (
        SocialId INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        Platform NVARCHAR(40) NOT NULL CONSTRAINT DF_CmsSocial_Platform DEFAULT ('Instagram'),
        ContentType NVARCHAR(40) NOT NULL CONSTRAINT DF_CmsSocial_Type DEFAULT ('post'),
        Url NVARCHAR(500) NOT NULL,
        ExternalId NVARCHAR(120) NULL,
        Title NVARCHAR(200) NULL,
        Caption NVARCHAR(MAX) NULL,
        ThumbnailUrl NVARCHAR(500) NULL,
        MediaId INT NULL,
        Placement NVARCHAR(40) NOT NULL CONSTRAINT DF_CmsSocial_Placement DEFAULT ('homepage'),
        Featured BIT NOT NULL CONSTRAINT DF_CmsSocial_Featured DEFAULT (0),
        Published BIT NOT NULL CONSTRAINT DF_CmsSocial_Published DEFAULT (1),
        DisplayOrder INT NOT NULL CONSTRAINT DF_CmsSocial_Order DEFAULT (0),
        PublishDate DATETIME NULL,
        CreatedOn DATETIME NOT NULL CONSTRAINT DF_CmsSocial_CreatedOn DEFAULT (GETDATE()),
        Active BIT NOT NULL CONSTRAINT DF_CmsSocial_Active DEFAULT (1)
      )
    `);
    console.log("✅ Created table dbo.CmsSocialPost");
  }

  if (!(await tableExists(pool, "CmsHomepageSlide"))) {
    await pool.request().query(`
      CREATE TABLE dbo.CmsHomepageSlide (
        SlideId INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        Heading NVARCHAR(200) NULL,
        Subheading NVARCHAR(200) NULL,
        Description NVARCHAR(MAX) NULL,
        ImageUrl NVARCHAR(500) NULL,
        MediaId INT NULL,
        CtaText NVARCHAR(80) NULL,
        CtaUrl NVARCHAR(300) NULL,
        Published BIT NOT NULL CONSTRAINT DF_CmsSlide_Published DEFAULT (1),
        DisplayOrder INT NOT NULL CONSTRAINT DF_CmsSlide_Order DEFAULT (0),
        CreatedOn DATETIME NOT NULL CONSTRAINT DF_CmsSlide_CreatedOn DEFAULT (GETDATE()),
        Active BIT NOT NULL CONSTRAINT DF_CmsSlide_Active DEFAULT (1)
      )
    `);
    console.log("✅ Created table dbo.CmsHomepageSlide");
  }

  if (!(await tableExists(pool, "CmsPromotion"))) {
    await pool.request().query(`
      CREATE TABLE dbo.CmsPromotion (
        PromoId INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        Title NVARCHAR(200) NOT NULL,
        Subtitle NVARCHAR(300) NULL,
        ImageUrl NVARCHAR(500) NULL,
        MediaId INT NULL,
        CtaText NVARCHAR(80) NULL,
        CtaUrl NVARCHAR(300) NULL,
        StartDate DATETIME NULL,
        EndDate DATETIME NULL,
        Status NVARCHAR(20) NOT NULL CONSTRAINT DF_CmsPromo_Status DEFAULT ('published'),
        Featured BIT NOT NULL CONSTRAINT DF_CmsPromo_Featured DEFAULT (0),
        DisplayOrder INT NOT NULL CONSTRAINT DF_CmsPromo_Order DEFAULT (0),
        CreatedOn DATETIME NOT NULL CONSTRAINT DF_CmsPromo_CreatedOn DEFAULT (GETDATE()),
        Active BIT NOT NULL CONSTRAINT DF_CmsPromo_Active DEFAULT (1)
      )
    `);
    console.log("✅ Created table dbo.CmsPromotion");
  }

  if (!(await tableExists(pool, "CmsCourseCategory"))) {
    await pool.request().query(`
      CREATE TABLE dbo.CmsCourseCategory (
        CategoryId INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        Name NVARCHAR(120) NOT NULL,
        Slug NVARCHAR(140) NOT NULL,
        ParentId INT NULL,
        DisplayOrder INT NOT NULL CONSTRAINT DF_CmsCourseCat_Order DEFAULT (0),
        Active BIT NOT NULL CONSTRAINT DF_CmsCourseCat_Active DEFAULT (1)
      )
    `);
    console.log("✅ Created table dbo.CmsCourseCategory");
  }

  if (!(await tableExists(pool, "CmsCourseTag"))) {
    await pool.request().query(`
      CREATE TABLE dbo.CmsCourseTag (
        TagId INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        Name NVARCHAR(80) NOT NULL,
        Slug NVARCHAR(100) NOT NULL,
        Active BIT NOT NULL CONSTRAINT DF_CmsCourseTag_Active DEFAULT (1)
      )
    `);
    console.log("✅ Created table dbo.CmsCourseTag");
  }

  if (!(await tableExists(pool, "CmsCourseTagMap"))) {
    await pool.request().query(`
      CREATE TABLE dbo.CmsCourseTagMap (
        CourseId INT NOT NULL,
        TagId INT NOT NULL,
        CONSTRAINT PK_CmsCourseTagMap PRIMARY KEY (CourseId, TagId)
      )
    `);
    console.log("✅ Created table dbo.CmsCourseTagMap");
  }

  if (!(await tableExists(pool, "CmsPageSection"))) {
    await pool.request().query(`
      CREATE TABLE dbo.CmsPageSection (
        SectionId INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        Name NVARCHAR(200) NOT NULL,
        PageKey NVARCHAR(40) NOT NULL,
        SectionType NVARCHAR(40) NOT NULL,
        AnchorKey NVARCHAR(40) NOT NULL,
        Placement NVARCHAR(10) NOT NULL CONSTRAINT DF_CmsPageSection_Placement DEFAULT ('before'),
        SortOrder INT NOT NULL CONSTRAINT DF_CmsPageSection_Order DEFAULT (0),
        Title NVARCHAR(200) NULL,
        Subtitle NVARCHAR(300) NULL,
        Description NVARCHAR(MAX) NULL,
        ContentJson NVARCHAR(MAX) NULL,
        ImageUrl NVARCHAR(500) NULL,
        MediaId INT NULL,
        AltText NVARCHAR(300) NULL,
        CtaLabel NVARCHAR(80) NULL,
        CtaUrl NVARCHAR(500) NULL,
        SecondaryCtaLabel NVARCHAR(80) NULL,
        SecondaryCtaUrl NVARCHAR(500) NULL,
        Status NVARCHAR(20) NOT NULL CONSTRAINT DF_CmsPageSection_Status DEFAULT ('draft'),
        PublishFrom DATETIME NULL,
        PublishUntil DATETIME NULL,
        CreatedBy NVARCHAR(120) NULL,
        UpdatedBy NVARCHAR(120) NULL,
        CreatedOn DATETIME NOT NULL CONSTRAINT DF_CmsPageSection_CreatedOn DEFAULT (GETDATE()),
        UpdatedOn DATETIME NULL,
        Active BIT NOT NULL CONSTRAINT DF_CmsPageSection_Active DEFAULT (1)
      )
    `);
    console.log("✅ Created table dbo.CmsPageSection");
  }

  // One targeted index for the single public query pattern
  // (page + published + schedule window + anchor ordering).
  const sectionIndex = await pool.request().input("table", "CmsPageSection").query(`
    SELECT 1 AS ok
    FROM sys.indexes
    WHERE name = 'IX_CmsPageSection_Page' AND object_id = OBJECT_ID('dbo.CmsPageSection')
  `);
  if (!sectionIndex.recordset.length) {
    await pool.request().query(`
      CREATE NONCLUSTERED INDEX IX_CmsPageSection_Page
      ON dbo.CmsPageSection (PageKey, Status, Active)
      INCLUDE (AnchorKey, Placement, SortOrder)
    `);
    console.log("✅ Created index IX_CmsPageSection_Page");
  }

  await addColumnIfMissing(pool, "MasterCourse", "CategoryId", "INT NULL");
  await addColumnIfMissing(pool, "MasterCourse", "SubcategoryId", "INT NULL");
  await addColumnIfMissing(pool, "MasterCourse", "CourseLevel", "NVARCHAR(40) NULL");
  await addColumnIfMissing(pool, "MasterCourse", "CourseType", "NVARCHAR(40) NULL");
  await addColumnIfMissing(pool, "MasterCourse", "Keywords", "NVARCHAR(MAX) NULL");
  await addColumnIfMissing(pool, "MasterCourse", "Featured", "BIT NOT NULL CONSTRAINT DF_MasterCourse_Featured DEFAULT (0)");
  await addColumnIfMissing(pool, "MasterCourse", "DisplayOrder", "INT NOT NULL CONSTRAINT DF_MasterCourse_DisplayOrder DEFAULT (0)");
  await addColumnIfMissing(pool, "MasterCourse", "DiscountedFee", "INT NULL");
  await addColumnIfMissing(pool, "MasterCourse", "Certificate", "BIT NOT NULL CONSTRAINT DF_MasterCourse_Certificate DEFAULT (0)");

  const catCount = await pool.request().query("SELECT COUNT(*) AS c FROM dbo.CmsCourseCategory");
  if (!catCount.recordset[0].c) {
    await pool.request().query(`
      INSERT INTO dbo.CmsCourseCategory (Name, Slug, DisplayOrder, Active) VALUES
      ('Uncategorized', 'uncategorized', 0, 1),
      ('Computer Fundamentals', 'computer-fundamentals', 1, 1),
      ('Office & Productivity', 'office-productivity', 2, 1),
      ('Accounting', 'accounting', 3, 1),
      ('Graphic Design', 'graphic-design', 4, 1),
      ('Web Development', 'web-development', 5, 1),
      ('Programming', 'programming', 6, 1),
      ('Digital Marketing', 'digital-marketing', 7, 1),
      ('Communication', 'communication', 8, 1),
      ('Academic Support', 'academic-support', 9, 1),
      ('Professional Skills', 'professional-skills', 10, 1)
    `);
    console.log("✅ Seeded CmsCourseCategory");
  }

  const tagCount = await pool.request().query("SELECT COUNT(*) AS c FROM dbo.CmsCourseTag");
  if (!tagCount.recordset[0].c) {
    await pool.request().query(`
      INSERT INTO dbo.CmsCourseTag (Name, Slug, Active) VALUES
      ('Beginner', 'beginner', 1),
      ('Intermediate', 'intermediate', 1),
      ('Advanced', 'advanced', 1),
      ('Job Oriented', 'job-oriented', 1),
      ('Certificate', 'certificate', 1),
      ('Diploma', 'diploma', 1),
      ('Data Entry', 'data-entry', 1),
      ('Tally', 'tally', 1),
      ('MS Office', 'ms-office', 1),
      ('Web Development', 'web-development', 1),
      ('Graphic Design', 'graphic-design', 1),
      ('English', 'english', 1),
      ('Accounting', 'accounting', 1),
      ('Short Term', 'short-term', 1),
      ('Career', 'career', 1)
    `);
    console.log("✅ Seeded CmsCourseTag");
  }

  const galCatCount = await pool.request().query("SELECT COUNT(*) AS c FROM dbo.CmsGalleryCategory");
  if (!galCatCount.recordset[0].c) {
    await pool.request().query(`
      INSERT INTO dbo.CmsGalleryCategory (Name, Slug, DisplayOrder, Active) VALUES
      ('Campus', 'campus', 1, 1),
      ('Classroom', 'classroom', 2, 1),
      ('Computer Lab', 'computer-lab', 3, 1),
      ('Students', 'students', 4, 1),
      ('Events', 'events', 5, 1),
      ('Workshops', 'workshops', 6, 1),
      ('Seminars', 'seminars', 7, 1),
      ('Certificates', 'certificates', 8, 1),
      ('Faculty', 'faculty', 9, 1),
      ('Activities', 'activities', 10, 1)
    `);
    console.log("✅ Seeded CmsGalleryCategory");
  }
}

module.exports = { ensureCmsSchema };
