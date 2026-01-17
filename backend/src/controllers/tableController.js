const { connectDB } = require("../config/db");


const AUTO_COLUMNS = [
  "id",
  "createdby",
  "createdon",
  "updatedby",
  "updatedon",
  "active"
];

function cleanInsertPayload(data, userId) {
  const cleaned = {};

  for (const key in data) {
    const lower = key.toLowerCase();

    // Skip system managed columns
    if (AUTO_COLUMNS.includes(lower)) continue;

    // Skip primary key
    if (lower === "studinitialcodeid") continue;

    cleaned[key] = data[key];
  }

  // 🔥 Ensure Active always exists
  if (!("Active" in cleaned)) {
    cleaned["Active"] = 1;
  }

  // 🔥 Ensure CreatedBy is set
  if (!("CreatedBy" in cleaned)) {
    cleaned["CreatedBy"] = userId || 1;   // fallback 1 for safety
  }

  return cleaned;
}



// Get all tables in the database
exports.getAllTables = async (req, res) => {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT 
        t.TABLE_SCHEMA as schema_name,
        t.TABLE_NAME as table_name,
        c.COLUMN_NAME as primary_key,
        t.TABLE_TYPE as table_type
      FROM INFORMATION_SCHEMA.TABLES t
      LEFT JOIN INFORMATION_SCHEMA.KEY_COLUMN_USAGE c
        ON c.TABLE_NAME = t.TABLE_NAME 
        AND c.TABLE_SCHEMA = t.TABLE_SCHEMA
        AND c.CONSTRAINT_NAME LIKE 'PK_%'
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

    const result = await pool.request().query(`
      SELECT 
        COLUMN_NAME,
        DATA_TYPE,
        IS_NULLABLE,
        CHARACTER_MAXIMUM_LENGTH,
        COLUMN_DEFAULT,
        ORDINAL_POSITION
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_NAME = '${table.replace(/'/g, "''")}'
      ORDER BY ORDINAL_POSITION
    `);

    res.json(result.recordset);
  } catch (err) {
    console.error("SCHEMA ERROR:", err);
    res.status(500).json({ message: err.message });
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

    // ✅ CLEAN PAYLOAD
    const data = cleanInsertPayload(req.body);

    if (!Object.keys(data).length) {
      return res.status(400).json({ message: "No insertable fields provided" });
    }

    const pool = await connectDB();
    const columns = Object.keys(data);
    const values = Object.values(data);

    const params = columns.map((_, i) => `@p${i}`).join(",");
    const columnNames = columns.map(c => `[${c}]`).join(",");

    const request = pool.request();
    values.forEach((v, i) => request.input(`p${i}`, v));

    const query = `
      INSERT INTO [dbo].[${table}] (${columnNames})
      VALUES (${params})
    `;

    await request.query(query);

    res.json({ message: "Inserted successfully" });
  } catch (err) {
    console.error("INSERT ERROR:", err);
    res.status(500).json({ message: err.message });
  }
};

exports.updateTableData = async (req, res) => {
  try {
    const { table, pk, id } = req.params;
    const data = cleanInsertPayload(req.body);

    if (!Object.keys(data).length) {
      return res.status(400).json({ message: "No updatable fields provided" });
    }

    const setClause = Object.keys(data)
      .map((c, i) => `[${c}] = @v${i}`)
      .join(",");

    const pool = await connectDB();
    const request = pool.request();

    Object.values(data).forEach((v, i) => request.input(`v${i}`, v));
    request.input("id", id);

    await request.query(`
      UPDATE [dbo].[${table}]
      SET ${setClause}
      WHERE [${pk}] = @id
    `);

    res.json({ message: "Updated successfully" });
  } catch (err) {
    console.error("UPDATE ERROR:", err);
    res.status(500).json({ message: err.message });
  }
};
exports.deleteTableData = async (req, res) => {
  try {
    const { table, pk, id } = req.params;
    const pool = await connectDB();

    const hasActive = await pool.request().query(`
      SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_NAME='${table}' AND COLUMN_NAME='Active'
    `);

    const query = hasActive.recordset.length
      ? `UPDATE [dbo].[${table}] SET Active=0 WHERE [${pk}]=@id`
      : `DELETE FROM [dbo].[${table}] WHERE [${pk}]=@id`;

    await pool.request().input("id", id).query(query);

    res.json({ message: "Deleted successfully" });
  } catch (err) {
    console.error("DELETE ERROR:", err);
    res.status(500).json({ message: err.message });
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
    const { ids } = req.body;

    if (!Array.isArray(ids) || !ids.length) {
      return res.status(400).json({ message: "No IDs provided" });
    }

    const pool = await connectDB();
    const idList = ids.map(id => `'${id}'`).join(",");

    await pool.request().query(`
      DELETE FROM [dbo].[${table}]
      WHERE [${pk}] IN (${idList})
    `);

    res.json({ message: "Bulk delete successful" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
