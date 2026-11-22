const { connectDB } = require("../config/db");

const SAFE_IDENT_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

function assertSafeIdent(name, label = "identifier") {
  if (!name || typeof name !== "string" || !SAFE_IDENT_RE.test(name)) {
    const err = new Error(`Invalid ${label}`);
    err.status = 400;
    throw err;
  }
  return name;
}

const SYSTEM_MANAGED_COLUMNS = new Set([
  "createdby",
  "createdon",
  "updatedby",
  "updatedon",
]);

/**
 * Inspect table columns + IDENTITY/PK metadata from SQL Server so we:
 *  - never include IDENTITY or primary-key columns in INSERT/UPDATE SET
 *  - only write columns that actually exist on the target table (e.g. MasterUserType
 *    has no Active/CreatedBy/UpdatedOn columns)
 *  - coerce empty strings to NULL for nullable/numeric/date columns
 */
async function getTableColumnMeta(pool, table) {
  assertSafeIdent(table, "table name");

  const result = await pool.request()
    .input("table", table)
    .query(`
      SELECT
        c.COLUMN_NAME,
        c.DATA_TYPE,
        c.IS_NULLABLE,
        c.CHARACTER_MAXIMUM_LENGTH,
        c.COLUMN_DEFAULT,
        c.ORDINAL_POSITION,
        ISNULL(COLUMNPROPERTY(OBJECT_ID(QUOTENAME(c.TABLE_SCHEMA) + '.' + QUOTENAME(c.TABLE_NAME)), c.COLUMN_NAME, 'IsIdentity'), 0) AS IS_IDENTITY,
        CASE WHEN pk.COLUMN_NAME IS NOT NULL THEN 1 ELSE 0 END AS IS_PRIMARY_KEY
      FROM INFORMATION_SCHEMA.COLUMNS c
      LEFT JOIN (
        SELECT ku.TABLE_SCHEMA, ku.TABLE_NAME, ku.COLUMN_NAME
        FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS tc
        INNER JOIN INFORMATION_SCHEMA.KEY_COLUMN_USAGE ku
          ON tc.CONSTRAINT_NAME = ku.CONSTRAINT_NAME
          AND tc.TABLE_SCHEMA = ku.TABLE_SCHEMA
          AND tc.TABLE_NAME = ku.TABLE_NAME
        WHERE tc.CONSTRAINT_TYPE = 'PRIMARY KEY'
      ) pk
        ON pk.TABLE_SCHEMA = c.TABLE_SCHEMA
        AND pk.TABLE_NAME = c.TABLE_NAME
        AND pk.COLUMN_NAME = c.COLUMN_NAME
      WHERE c.TABLE_NAME = @table
      ORDER BY c.ORDINAL_POSITION
    `);

  return result.recordset || [];
}

function normalizeColumnValue(rawValue, colMeta) {
  if (rawValue === undefined) return undefined;
  if (rawValue === null) return null;

  const dataType = String(colMeta?.DATA_TYPE || "").toLowerCase();

  if (rawValue === "") {
    if (
      dataType.includes("char") ||
      dataType.includes("text")
    ) {
      return colMeta?.IS_NULLABLE === "YES" ? null : "";
    }
    return null;
  }

  if (
    dataType.includes("int") ||
    dataType.includes("decimal") ||
    dataType.includes("numeric") ||
    dataType.includes("float") ||
    dataType.includes("real") ||
    dataType.includes("money")
  ) {
    if (typeof rawValue === "boolean") return rawValue ? 1 : 0;
    const n = Number(rawValue);
    return Number.isNaN(n) ? null : n;
  }

  if (dataType === "bit") {
    if (typeof rawValue === "boolean") return rawValue ? 1 : 0;
    if (rawValue === 1 || rawValue === "1" || String(rawValue).toLowerCase() === "true") return 1;
    if (rawValue === 0 || rawValue === "0" || String(rawValue).toLowerCase() === "false") return 0;
    return Boolean(rawValue) ? 1 : 0;
  }

  if (dataType.includes("date") || dataType.includes("time")) {
    if (rawValue instanceof Date) return rawValue;
    const d = new Date(rawValue);
    return Number.isNaN(d.getTime()) ? rawValue : d;
  }

  return rawValue;
}

function buildInsertPayload(rawData, schemaCols, userId) {
  const colMap = new Map();
  for (const col of schemaCols) {
    colMap.set(col.COLUMN_NAME.toLowerCase(), col);
  }

  const cleaned = {};

  for (const [key, val] of Object.entries(rawData || {})) {
    const lower = key.toLowerCase();
    const meta = colMap.get(lower);

    // If schema metadata is available, skip unknown, identity, or PK columns
    if (schemaCols.length > 0) {
      if (!meta) continue;
      if (meta.IS_IDENTITY === 1 || meta.IS_PRIMARY_KEY === 1) continue;
    } else {
      if (lower === "id" || lower === "studinitialcodeid") continue;
    }

    if (SYSTEM_MANAGED_COLUMNS.has(lower)) continue;

    const targetName = meta ? meta.COLUMN_NAME : key;
    const normalized = normalizeColumnValue(val, meta);
    if (normalized !== undefined) {
      cleaned[targetName] = normalized;
    }
  }

  // Populate Active = 1 if table has Active column and caller didn't pass one
  const activeCol = colMap.get("active");
  if (activeCol && !(activeCol.COLUMN_NAME in cleaned)) {
    cleaned[activeCol.COLUMN_NAME] = 1;
  }

  // Populate CreatedBy if table has CreatedBy column
  const createdByCol = colMap.get("createdby");
  if (createdByCol && !(createdByCol.COLUMN_NAME in cleaned)) {
    cleaned[createdByCol.COLUMN_NAME] = userId || 1;
  }

  return { cleaned, colMap };
}

function buildUpdatePayload(rawData, schemaCols, pkColumn, userId) {
  const colMap = new Map();
  for (const col of schemaCols) {
    colMap.set(col.COLUMN_NAME.toLowerCase(), col);
  }

  const pkLower = String(pkColumn || "").toLowerCase();
  const cleaned = {};

  for (const [key, val] of Object.entries(rawData || {})) {
    const lower = key.toLowerCase();
    if (lower === pkLower) continue;
    if (SYSTEM_MANAGED_COLUMNS.has(lower)) continue;

    const meta = colMap.get(lower);
    if (schemaCols.length > 0) {
      if (!meta) continue;
      if (meta.IS_IDENTITY === 1 || meta.IS_PRIMARY_KEY === 1) continue;
    } else {
      if (lower === "id" || lower === "studinitialcodeid") continue;
    }

    const targetName = meta ? meta.COLUMN_NAME : key;
    const normalized = normalizeColumnValue(val, meta);
    if (normalized !== undefined) {
      cleaned[targetName] = normalized;
    }
  }

  // Set UpdatedBy if table has that column
  const updatedByCol = colMap.get("updatedby");
  if (updatedByCol) {
    cleaned[updatedByCol.COLUMN_NAME] = userId || 1;
  }

  return { cleaned, colMap };
}

// Get all tables in the database
exports.getAllTables = async (req, res) => {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT 
        t.TABLE_SCHEMA as schema_name,
        t.TABLE_NAME as table_name,
        pk.COLUMN_NAME as primary_key,
        t.TABLE_TYPE as table_type
      FROM INFORMATION_SCHEMA.TABLES t
      LEFT JOIN (
        SELECT ku.TABLE_SCHEMA, ku.TABLE_NAME, ku.COLUMN_NAME
        FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS tc
        INNER JOIN INFORMATION_SCHEMA.KEY_COLUMN_USAGE ku
          ON tc.CONSTRAINT_NAME = ku.CONSTRAINT_NAME
          AND tc.TABLE_SCHEMA = ku.TABLE_SCHEMA
          AND tc.TABLE_NAME = ku.TABLE_NAME
        WHERE tc.CONSTRAINT_TYPE = 'PRIMARY KEY'
      ) pk
        ON pk.TABLE_NAME = t.TABLE_NAME 
        AND pk.TABLE_SCHEMA = t.TABLE_SCHEMA
      WHERE t.TABLE_TYPE = 'BASE TABLE'
        AND t.TABLE_NAME NOT LIKE 'sys%'
        AND t.TABLE_NAME NOT LIKE 'MS%'
      ORDER BY t.TABLE_NAME
    `);
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getTableSchema = async (req, res) => {
  try {
    const { table } = req.params;
    const pool = await connectDB();

    if (!table) {
      return res.status(400).json({ message: "Table name required" });
    }

    const cols = await getTableColumnMeta(pool, table);
    res.json(cols);
  } catch (err) {
    console.error("SCHEMA ERROR:", err);
    res.status(err.status || 500).json({ message: err.message });
  }
};

exports.getTableData = async (req, res) => {
  try {
    const { table } = req.params;
    const {
      page = 1,
      limit,
      search = "",
      sortBy,
      sortOrder = "ASC"
    } = req.query;

    const pool = await connectDB();
    const isPaginated = limit !== undefined && Number(limit) > 0;

    /* ================= TOTAL COUNT ================= */
    const countResult = await pool.request().query(
      `SELECT COUNT(*) AS total FROM [dbo].[${table}]`
    );
    const total = countResult.recordset[0].total;

    /* ================= SEARCH ================= */
    const columnsResult = await pool.request().query(`
      SELECT COLUMN_NAME
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_NAME='${table}'
        AND DATA_TYPE IN ('varchar','nvarchar','char','nchar','text')
    `);

    let whereClause = "";
    if (search && columnsResult.recordset.length) {
      const conditions = columnsResult.recordset
        .map(c => `[${c.COLUMN_NAME}] LIKE '%${search}%'`)
        .join(" OR ");
      whereClause = `WHERE (${conditions})`;
    }

    /* ================= ORDER BY ================= */
    let orderClause = "ORDER BY (SELECT NULL)";
    if (sortBy) {
      orderClause = `ORDER BY [${sortBy}] ${
        sortOrder === "DESC" ? "DESC" : "ASC"
      }`;
    }

    /* ================= QUERY ================= */
    let query = `
      SELECT * FROM [dbo].[${table}]
      ${whereClause}
      ${orderClause}
    `;

    if (isPaginated) {
      const offset = (Number(page) - 1) * Number(limit);
      query += ` OFFSET ${offset} ROWS FETCH NEXT ${limit} ROWS ONLY`;
    }

    const dataResult = await pool.request().query(query);

    if (!isPaginated) {
      return res.json({ data: dataResult.recordset, total });
    }

    res.json({
      data: dataResult.recordset,
      total,
      page: Number(page),
      limit: Number(limit),
      totalPages: Math.ceil(total / limit)
    });
  } catch (err) {
    console.error("GET TABLE DATA ERROR:", err);
    res.status(500).json({ message: err.message });
  }
};

exports.insertTableData = async (req, res) => {
  try {
    const { table } = req.params;
    assertSafeIdent(table, "table name");

    const pool = await connectDB();
    const schemaCols = await getTableColumnMeta(pool, table);
    const userId = req.user?.EmployeeId || req.user?.UserId || 1;

    const { cleaned: data, colMap } = buildInsertPayload(req.body, schemaCols, userId);

    const columns = Object.keys(data);
    if (!columns.length) {
      return res.status(400).json({ message: "No insertable fields provided" });
    }

    const request = pool.request();
    const columnNames = columns.map((c) => `[${c}]`);
    const paramNames = columns.map((c, i) => {
      request.input(`p${i}`, data[c]);
      return `@p${i}`;
    });

    // If CreatedOn exists and has no DB default, set GETDATE()
    const createdOnCol = colMap.get("createdon");
    if (createdOnCol && !createdOnCol.COLUMN_DEFAULT) {
      columnNames.push(`[${createdOnCol.COLUMN_NAME}]`);
      paramNames.push("GETDATE()");
    }

    const query = `
      INSERT INTO [dbo].[${table}] (${columnNames.join(", ")})
      VALUES (${paramNames.join(", ")})
    `;

    await request.query(query);

    res.json({ message: "Inserted successfully" });
  } catch (err) {
    console.error("INSERT ERROR:", err);
    res.status(err.status || 500).json({ message: err.message });
  }
};

exports.updateTableData = async (req, res) => {
  try {
    const { table, pk, id } = req.params;
    assertSafeIdent(table, "table name");
    assertSafeIdent(pk, "primary key");

    const pool = await connectDB();
    const schemaCols = await getTableColumnMeta(pool, table);
    const userId = req.user?.EmployeeId || req.user?.UserId || 1;

    const { cleaned: data, colMap } = buildUpdatePayload(
      req.body,
      schemaCols,
      pk,
      userId
    );

    const keys = Object.keys(data);
    const updatedOnCol = colMap.get("updatedon");

    if (!keys.length && !updatedOnCol) {
      return res.status(400).json({ message: "No updatable fields provided" });
    }

    const request = pool.request();
    const assignments = keys.map((col, i) => {
      request.input(`v${i}`, data[col]);
      return `[${col}] = @v${i}`;
    });

    if (updatedOnCol) {
      assignments.push(`[${updatedOnCol.COLUMN_NAME}] = GETDATE()`);
    }

    const pkMeta = colMap.get(pk.toLowerCase());
    const normalizedId = normalizeColumnValue(id, pkMeta);
    request.input("id", normalizedId !== undefined ? normalizedId : id);

    const result = await request.query(`
      UPDATE [dbo].[${table}]
      SET ${assignments.join(", ")}
      WHERE [${pk}] = @id
    `);

    if (result.rowsAffected && result.rowsAffected[0] === 0) {
      return res.status(404).json({ message: "Record not found" });
    }

    res.json({ message: "Updated successfully" });
  } catch (err) {
    console.error("UPDATE ERROR:", err);
    res.status(err.status || 500).json({ message: err.message });
  }
};

exports.deleteTableData = async (req, res) => {
  try {
    const { table, pk, id } = req.params;
    assertSafeIdent(table, "table name");
    assertSafeIdent(pk, "primary key");

    const pool = await connectDB();

    const hasActive = await pool.request()
      .input("table", table)
      .query(`
        SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_NAME = @table AND COLUMN_NAME = 'Active'
      `);

    const query = hasActive.recordset.length
      ? `UPDATE [dbo].[${table}] SET Active = 0 WHERE [${pk}] = @id`
      : `DELETE FROM [dbo].[${table}] WHERE [${pk}] = @id`;

    await pool.request().input("id", id).query(query);

    res.json({ message: "Deleted successfully" });
  } catch (err) {
    console.error("DELETE ERROR:", err);
    res.status(err.status || 500).json({ message: err.message });
  }
};

exports.getInferredRelationships = async (req, res) => {
  try {
    const { table } = req.params;
    const pool = await connectDB();

    const result = await pool.request()
      .input("table", table)
      .query(`
        WITH cols AS (
          SELECT 
            t.TABLE_NAME,
            c.COLUMN_NAME
          FROM INFORMATION_SCHEMA.COLUMNS c
          JOIN INFORMATION_SCHEMA.TABLES t
            ON t.TABLE_NAME = c.TABLE_NAME
          WHERE c.COLUMN_NAME LIKE '%Id'
        ),
        pks AS (
          SELECT 
            k.TABLE_NAME,
            k.COLUMN_NAME
          FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE k
        )
        SELECT DISTINCT
          c1.TABLE_NAME AS source_table,
          c1.COLUMN_NAME AS source_column,
          c2.TABLE_NAME AS target_table,
          c2.COLUMN_NAME AS target_column,
          'INFERRED' AS relationship_type
        FROM cols c1
        INNER JOIN pks c2
          ON c1.COLUMN_NAME = c2.COLUMN_NAME
        WHERE c1.TABLE_NAME = @table
          AND c1.TABLE_NAME <> c2.TABLE_NAME
        ORDER BY target_table
      `);

    res.json(result.recordset);
  } catch (err) {
    console.error("INFERRED RELATION ERROR:", err);
    res.status(500).json({ message: err.message });
  }
};


exports.getTableRelationships = async (req, res) => {
  try {
    const { table } = req.params;
    const pool = await connectDB();

    const result = await pool.request()
      .input("table", table)
      .query(`
        SELECT 
          fk.name AS constraint_name,

          -- Relationship direction
          CASE 
            WHEN pt.name = @table THEN 'OUTGOING'
            WHEN rt.name = @table THEN 'INCOMING'
          END AS relationship_type,

          pt.name AS parent_table,
          pc.name AS parent_column,

          rt.name AS referenced_table,
          rc.name AS referenced_column

        FROM sys.foreign_keys fk
        INNER JOIN sys.foreign_key_columns fkc
          ON fk.object_id = fkc.constraint_object_id

        INNER JOIN sys.tables pt
          ON fkc.parent_object_id = pt.object_id
        INNER JOIN sys.columns pc
          ON fkc.parent_object_id = pc.object_id
          AND fkc.parent_column_id = pc.column_id

        INNER JOIN sys.tables rt
          ON fkc.referenced_object_id = rt.object_id
        INNER JOIN sys.columns rc
          ON fkc.referenced_object_id = rc.object_id
          AND fkc.referenced_column_id = rc.column_id

        WHERE pt.name = @table
           OR rt.name = @table

        ORDER BY relationship_type, constraint_name
      `);

    res.json(result.recordset);
  } catch (err) {
    console.error("RELATIONSHIP FETCH ERROR:", err);
    res.status(500).json({ message: err.message });
  }
};


exports.getTableConstraints = async (req, res) => {
  try {
    const { table } = req.params;
    const pool = await connectDB();

    const result = await pool.request()
      .input("table", table)
      .query(`
        /* PRIMARY & UNIQUE */
        SELECT 
          kc.name AS constraint_name,
          kc.type_desc AS constraint_type,
          c.name AS column_name,
          t.name AS table_name
        FROM sys.key_constraints kc
        JOIN sys.tables t ON kc.parent_object_id = t.object_id
        JOIN sys.index_columns ic ON kc.unique_index_id = ic.index_id 
          AND kc.parent_object_id = ic.object_id
        JOIN sys.columns c ON ic.column_id = c.column_id 
          AND ic.object_id = c.object_id
        WHERE t.name = @table

        UNION ALL

        /* FOREIGN KEYS */
        SELECT 
          fk.name AS constraint_name,
          'FOREIGN KEY' AS constraint_type,
          pc.name AS column_name,
          pt.name AS table_name
        FROM sys.foreign_keys fk
        JOIN sys.foreign_key_columns fkc 
          ON fk.object_id = fkc.constraint_object_id
        JOIN sys.tables pt 
          ON fkc.parent_object_id = pt.object_id
        JOIN sys.columns pc 
          ON fkc.parent_object_id = pc.object_id 
          AND fkc.parent_column_id = pc.column_id
        WHERE pt.name = @table

        ORDER BY constraint_type, column_name
      `);

    res.json(result.recordset);
  } catch (err) {
    console.error("CONSTRAINT FETCH ERROR:", err);
    res.status(500).json({ message: err.message });
  }
};

// ✅ KEEP THIS ONLY
exports.searchAcrossTables = async (req, res) => {
  try {
    const { query, tables } = req.body;
    const pool = await connectDB();

    if (!query || !Array.isArray(tables)) {
      return res.status(400).json({ message: "Invalid search parameters" });
    }

    const results = [];

    for (const table of tables) {
      const cols = await pool.request().query(`
        SELECT COLUMN_NAME
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_NAME='${table.replace(/'/g, "''")}'
          AND DATA_TYPE IN ('varchar','nvarchar','char','nchar','text')
      `);

      if (!cols.recordset.length) continue;

      const where = cols.recordset
        .map(c => `[${c.COLUMN_NAME}] LIKE '%${query.replace(/'/g, "''")}%'`)
        .join(" OR ");

      const data = await pool.request().query(`
        SELECT TOP 10 * FROM [dbo].[${table}]
        WHERE ${where}
      `);

      if (data.recordset.length) {
        results.push({ table, data: data.recordset });
      }
    }

    res.json(results);
  } catch (err) {
    console.error("SEARCH ERROR:", err);
    res.status(500).json({ message: err.message });
  }
};


exports.bulkDeleteTableData = async (req, res) => {
  try {
    const { table, pk } = req.params;
    assertSafeIdent(table, "table name");
    assertSafeIdent(pk, "primary key");
    const { ids } = req.body;

    if (!Array.isArray(ids) || !ids.length) {
      return res.status(400).json({ message: "No IDs provided" });
    }

    const pool = await connectDB();
    const hasActive = await pool.request()
      .input("table", table)
      .query(`
        SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_NAME = @table AND COLUMN_NAME = 'Active'
      `);

    const reqPool = pool.request();
    const paramNames = ids.map((val, idx) => {
      reqPool.input(`id${idx}`, val);
      return `@id${idx}`;
    });

    const query = hasActive.recordset.length
      ? `UPDATE [dbo].[${table}] SET Active = 0 WHERE [${pk}] IN (${paramNames.join(",")})`
      : `DELETE FROM [dbo].[${table}] WHERE [${pk}] IN (${paramNames.join(",")})`;

    await reqPool.query(query);

    res.json({ message: "Bulk delete successful" });
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message });
  }
};

exports._helpers = {
  assertSafeIdent,
  getTableColumnMeta,
  normalizeColumnValue,
  buildInsertPayload,
  buildUpdatePayload,
};
