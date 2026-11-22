/* eslint-disable */
// End-to-end smoke test verifying Master Table CRUD (MasterExam, MasterGrade,
// MasterUserType without Active/CreatedBy/UpdatedOn columns, StudentInitialCode,
// etc.) against SQL Server IDENTITY & column constraints.

process.env.JWT_SECRET = "master-tables-smoke-secret";

const path = require("path");
const assert = require("assert");
const express = require("express");
const jwt = require("jsonwebtoken");

// Simulated SQL Server table schemas + rows
const schemas = {
  MasterExam: [
    { COLUMN_NAME: "ExamId", DATA_TYPE: "int", IS_NULLABLE: "NO", CHARACTER_MAXIMUM_LENGTH: null, COLUMN_DEFAULT: null, ORDINAL_POSITION: 1, IS_IDENTITY: 1, IS_PRIMARY_KEY: 1 },
    { COLUMN_NAME: "CourseId", DATA_TYPE: "int", IS_NULLABLE: "YES", CHARACTER_MAXIMUM_LENGTH: null, COLUMN_DEFAULT: null, ORDINAL_POSITION: 2, IS_IDENTITY: 0, IS_PRIMARY_KEY: 0 },
    { COLUMN_NAME: "ExamName", DATA_TYPE: "varchar", IS_NULLABLE: "YES", CHARACTER_MAXIMUM_LENGTH: 200, COLUMN_DEFAULT: null, ORDINAL_POSITION: 3, IS_IDENTITY: 0, IS_PRIMARY_KEY: 0 },
    { COLUMN_NAME: "TheoryMaxMarks", DATA_TYPE: "int", IS_NULLABLE: "YES", CHARACTER_MAXIMUM_LENGTH: null, COLUMN_DEFAULT: null, ORDINAL_POSITION: 4, IS_IDENTITY: 0, IS_PRIMARY_KEY: 0 },
    { COLUMN_NAME: "PracticalMaxMarks", DATA_TYPE: "int", IS_NULLABLE: "YES", CHARACTER_MAXIMUM_LENGTH: null, COLUMN_DEFAULT: null, ORDINAL_POSITION: 5, IS_IDENTITY: 0, IS_PRIMARY_KEY: 0 },
    { COLUMN_NAME: "AssignmentMaxMarks", DATA_TYPE: "int", IS_NULLABLE: "YES", CHARACTER_MAXIMUM_LENGTH: null, COLUMN_DEFAULT: null, ORDINAL_POSITION: 6, IS_IDENTITY: 0, IS_PRIMARY_KEY: 0 },
    { COLUMN_NAME: "VivaMaxMarks", DATA_TYPE: "int", IS_NULLABLE: "YES", CHARACTER_MAXIMUM_LENGTH: null, COLUMN_DEFAULT: null, ORDINAL_POSITION: 7, IS_IDENTITY: 0, IS_PRIMARY_KEY: 0 },
    { COLUMN_NAME: "Active", DATA_TYPE: "int", IS_NULLABLE: "YES", CHARACTER_MAXIMUM_LENGTH: null, COLUMN_DEFAULT: null, ORDINAL_POSITION: 8, IS_IDENTITY: 0, IS_PRIMARY_KEY: 0 },
    { COLUMN_NAME: "CreatedBy", DATA_TYPE: "int", IS_NULLABLE: "YES", CHARACTER_MAXIMUM_LENGTH: null, COLUMN_DEFAULT: null, ORDINAL_POSITION: 9, IS_IDENTITY: 0, IS_PRIMARY_KEY: 0 },
    { COLUMN_NAME: "CreatedOn", DATA_TYPE: "datetime", IS_NULLABLE: "YES", CHARACTER_MAXIMUM_LENGTH: null, COLUMN_DEFAULT: "(getdate())", ORDINAL_POSITION: 10, IS_IDENTITY: 0, IS_PRIMARY_KEY: 0 },
    { COLUMN_NAME: "UpdatedBy", DATA_TYPE: "int", IS_NULLABLE: "YES", CHARACTER_MAXIMUM_LENGTH: null, COLUMN_DEFAULT: null, ORDINAL_POSITION: 11, IS_IDENTITY: 0, IS_PRIMARY_KEY: 0 },
    { COLUMN_NAME: "UpdatedOn", DATA_TYPE: "datetime", IS_NULLABLE: "YES", CHARACTER_MAXIMUM_LENGTH: null, COLUMN_DEFAULT: null, ORDINAL_POSITION: 12, IS_IDENTITY: 0, IS_PRIMARY_KEY: 0 },
  ],
  MasterUserType: [
    // Table WITHOUT Active, CreatedBy, CreatedOn, UpdatedBy, UpdatedOn!
    { COLUMN_NAME: "UserTypeId", DATA_TYPE: "int", IS_NULLABLE: "NO", CHARACTER_MAXIMUM_LENGTH: null, COLUMN_DEFAULT: null, ORDINAL_POSITION: 1, IS_IDENTITY: 1, IS_PRIMARY_KEY: 1 },
    { COLUMN_NAME: "UserTypeName", DATA_TYPE: "varchar", IS_NULLABLE: "YES", CHARACTER_MAXIMUM_LENGTH: 200, COLUMN_DEFAULT: null, ORDINAL_POSITION: 2, IS_IDENTITY: 0, IS_PRIMARY_KEY: 0 },
  ],
  MasterGrade: [
    { COLUMN_NAME: "GradeId", DATA_TYPE: "int", IS_NULLABLE: "NO", CHARACTER_MAXIMUM_LENGTH: null, COLUMN_DEFAULT: null, ORDINAL_POSITION: 1, IS_IDENTITY: 1, IS_PRIMARY_KEY: 1 },
    { COLUMN_NAME: "GradeName", DATA_TYPE: "varchar", IS_NULLABLE: "NO", CHARACTER_MAXIMUM_LENGTH: 200, COLUMN_DEFAULT: null, ORDINAL_POSITION: 2, IS_IDENTITY: 0, IS_PRIMARY_KEY: 0 },
    { COLUMN_NAME: "GradeFrom", DATA_TYPE: "decimal", IS_NULLABLE: "NO", CHARACTER_MAXIMUM_LENGTH: null, COLUMN_DEFAULT: null, ORDINAL_POSITION: 3, IS_IDENTITY: 0, IS_PRIMARY_KEY: 0 },
    { COLUMN_NAME: "GradeTo", DATA_TYPE: "decimal", IS_NULLABLE: "NO", CHARACTER_MAXIMUM_LENGTH: null, COLUMN_DEFAULT: null, ORDINAL_POSITION: 4, IS_IDENTITY: 0, IS_PRIMARY_KEY: 0 },
    { COLUMN_NAME: "CourseId", DATA_TYPE: "int", IS_NULLABLE: "YES", CHARACTER_MAXIMUM_LENGTH: null, COLUMN_DEFAULT: null, ORDINAL_POSITION: 5, IS_IDENTITY: 0, IS_PRIMARY_KEY: 0 },
    { COLUMN_NAME: "Active", DATA_TYPE: "int", IS_NULLABLE: "YES", CHARACTER_MAXIMUM_LENGTH: null, COLUMN_DEFAULT: null, ORDINAL_POSITION: 6, IS_IDENTITY: 0, IS_PRIMARY_KEY: 0 },
    { COLUMN_NAME: "CreatedBy", DATA_TYPE: "int", IS_NULLABLE: "YES", CHARACTER_MAXIMUM_LENGTH: null, COLUMN_DEFAULT: null, ORDINAL_POSITION: 7, IS_IDENTITY: 0, IS_PRIMARY_KEY: 0 },
    { COLUMN_NAME: "CreatedOn", DATA_TYPE: "datetime", IS_NULLABLE: "YES", CHARACTER_MAXIMUM_LENGTH: null, COLUMN_DEFAULT: "(getdate())", ORDINAL_POSITION: 8, IS_IDENTITY: 0, IS_PRIMARY_KEY: 0 },
    { COLUMN_NAME: "UpdatedBy", DATA_TYPE: "int", IS_NULLABLE: "YES", CHARACTER_MAXIMUM_LENGTH: null, COLUMN_DEFAULT: null, ORDINAL_POSITION: 9, IS_IDENTITY: 0, IS_PRIMARY_KEY: 0 },
    { COLUMN_NAME: "UpdatedOn", DATA_TYPE: "datetime", IS_NULLABLE: "YES", CHARACTER_MAXIMUM_LENGTH: null, COLUMN_DEFAULT: null, ORDINAL_POSITION: 10, IS_IDENTITY: 0, IS_PRIMARY_KEY: 0 },
  ],
};

const rows = {
  MasterExam: [
    {
      ExamId: 1,
      CourseId: 10,
      ExamName: "Midterm Exam",
      TheoryMaxMarks: 50,
      PracticalMaxMarks: 30,
      AssignmentMaxMarks: 10,
      VivaMaxMarks: 10,
      Active: 1,
      CreatedBy: 1,
      CreatedOn: "2026-01-01T00:00:00.000Z",
      UpdatedBy: null,
      UpdatedOn: null,
    },
  ],
  MasterUserType: [
    { UserTypeId: 1, UserTypeName: "Admin" },
    { UserTypeId: 2, UserTypeName: "Teacher" },
  ],
  MasterGrade: [
    { GradeId: 1, GradeName: "A+", GradeFrom: 85, GradeTo: 100, CourseId: 10, Active: 1, CreatedBy: 1, CreatedOn: "2026-01-01T00:00:00.000Z", UpdatedBy: null, UpdatedOn: null },
  ],
};

const nextIds = { MasterExam: 2, MasterUserType: 3, MasterGrade: 2 };

function makeRequest() {
  const inputs = {};
  return {
    input(name, _typeOrVal, maybeVal) {
      inputs[name] = maybeVal !== undefined ? maybeVal : _typeOrVal;
      return this;
    },
    async query(q) {
      const sql = q.replace(/\s+/g, " ").trim();

      // Management tables listing
      if (sql.includes("FROM INFORMATION_SCHEMA.TABLES t")) {
        const recordset = Object.keys(schemas).map((tName) => {
          const pkCol = schemas[tName].find((c) => c.IS_PRIMARY_KEY === 1);
          const hasActive = schemas[tName].some((c) => c.COLUMN_NAME === "Active") ? 1 : 0;
          return {
            schema_name: "dbo",
            table_name: tName,
            primary_key: pkCol ? pkCol.COLUMN_NAME : null,
            table_type: "BASE TABLE",
            has_active_column: hasActive,
            has_primary_key: pkCol ? 1 : 0,
          };
        });
        return { recordset };
      }

      // Column metadata lookup (getTableColumnMeta)
      if (sql.includes("FROM INFORMATION_SCHEMA.COLUMNS c") && sql.includes("IS_IDENTITY")) {
        const tbl = inputs.table;
        return { recordset: schemas[tbl] ? schemas[tbl].map((c) => ({ ...c })) : [] };
      }

      // Active column check
      if (sql.includes("FROM INFORMATION_SCHEMA.COLUMNS") && sql.includes("COLUMN_NAME = 'Active'")) {
        const tbl = inputs.table;
        const has = (schemas[tbl] || []).some((c) => c.COLUMN_NAME === "Active");
        return { recordset: has ? [{ ok: 1 }] : [] };
      }
      if (sql.includes("FROM INFORMATION_SCHEMA.COLUMNS") && sql.includes("COLUMN_NAME='Active'")) {
        const m = sql.match(/TABLE_NAME='([^']+)'/);
        const tbl = m ? m[1] : "";
        const has = (schemas[tbl] || []).some((c) => c.COLUMN_NAME === "Active");
        return { recordset: has ? [{ ok: 1 }] : [] };
      }

      // Searchable varchar columns
      if (sql.includes("FROM INFORMATION_SCHEMA.COLUMNS") && sql.includes("DATA_TYPE IN")) {
        const m = sql.match(/TABLE_NAME='([^']+)'/);
        const tbl = m ? m[1] : "";
        const cols = (schemas[tbl] || [])
          .filter((c) => c.DATA_TYPE === "varchar")
          .map((c) => ({ COLUMN_NAME: c.COLUMN_NAME }));
        return { recordset: cols };
      }

      // COUNT(*)
      const countMatch = sql.match(/^SELECT COUNT\(\*\) AS total FROM \[dbo\]\.\[(\w+)\]$/i);
      if (countMatch) {
        const tbl = countMatch[1];
        return { recordset: [{ total: (rows[tbl] || []).length }] };
      }

      // SELECT * FROM [dbo].[Table]
      const selectMatch = sql.match(/^SELECT \* FROM \[dbo\]\.\[(\w+)\]/i);
      if (selectMatch) {
        const tbl = selectMatch[1];
        return { recordset: (rows[tbl] || []).map((r) => ({ ...r })) };
      }

      // INSERT INTO [dbo].[Table] (...) VALUES (...)
      const insertMatch = sql.match(/^INSERT INTO \[dbo\]\.\[(\w+)\]\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)$/i);
      if (insertMatch) {
        const tbl = insertMatch[1];
        const tblSchema = schemas[tbl];
        if (!tblSchema) throw new Error(`Unknown table ${tbl}`);

        const colNames = insertMatch[2].split(",").map((s) => s.trim().replace(/^\[|\]$/g, ""));
        const valTokens = insertMatch[3].split(",").map((s) => s.trim());

        const newRow = {};
        for (const sc of tblSchema) {
          if (sc.IS_IDENTITY === 1) {
            // SQL Server strictly forbids inserting into IDENTITY column without IDENTITY_INSERT ON!
            if (colNames.includes(sc.COLUMN_NAME)) {
              throw new Error(`Cannot insert explicit value for identity column in table '${tbl}' when IDENTITY_INSERT is set to OFF.`);
            }
            newRow[sc.COLUMN_NAME] = nextIds[tbl]++;
          } else {
            newRow[sc.COLUMN_NAME] = sc.COLUMN_DEFAULT ? "2026-11-22T00:00:00.000Z" : null;
          }
        }

        colNames.forEach((col, idx) => {
          const schemaCol = tblSchema.find((c) => c.COLUMN_NAME === col);
          if (!schemaCol) {
            throw new Error(`Invalid column name '${col}'.`);
          }
          const tok = valTokens[idx];
          if (tok.toUpperCase() === "GETDATE()") {
            newRow[col] = "2026-11-22T12:00:00.000Z";
          } else if (tok.startsWith("@")) {
            newRow[col] = inputs[tok.slice(1)];
          }
        });

        rows[tbl].push(newRow);
        return { rowsAffected: [1] };
      }

      // UPDATE [dbo].[Table] SET ... WHERE [PK] = @id
      const updateMatch = sql.match(/^UPDATE \[dbo\]\.\[(\w+)\]\s+SET\s+(.+)\s+WHERE\s+\[(\w+)\]\s*=\s*@id$/i);
      if (updateMatch) {
        const tbl = updateMatch[1];
        const setPart = updateMatch[2];
        const pkCol = updateMatch[3];
        const tblSchema = schemas[tbl];
        if (!tblSchema) throw new Error(`Unknown table ${tbl}`);

        // Active=0 soft delete shortcut
        if (setPart.trim().replace(/\s+/g, "") === "Active=0") {
          const hasActive = tblSchema.some((c) => c.COLUMN_NAME === "Active");
          if (!hasActive) throw new Error("Invalid column name 'Active'.");
          const target = rows[tbl].find((r) => r[pkCol] == inputs.id);
          if (!target) return { rowsAffected: [0] };
          target.Active = 0;
          return { rowsAffected: [1] };
        }

        const target = rows[tbl].find((r) => r[pkCol] == inputs.id);
        if (!target) return { rowsAffected: [0] };

        const pairs = setPart.split(",").map((p) => p.trim());
        for (const pair of pairs) {
          const m = pair.match(/^\[(\w+)\]\s*=\s*(.+)$/);
          if (!m) throw new Error(`Malformed SET assignment: ${pair}`);
          const col = m[1];
          const rhs = m[2].trim();

          const schemaCol = tblSchema.find((c) => c.COLUMN_NAME === col);
          if (!schemaCol) {
            // Exact SQL Server error when updating non-existent column!
            throw new Error(`Invalid column name '${col}'.`);
          }
          if (schemaCol.IS_IDENTITY === 1) {
            // Exact SQL Server error when updating IDENTITY column!
            throw new Error(`Cannot update identity column '${col}'.`);
          }

          if (rhs.toUpperCase() === "GETDATE()") {
            target[col] = "2026-11-22T12:30:00.000Z";
          } else if (rhs.startsWith("@")) {
            target[col] = inputs[rhs.slice(1)];
          }
        }

        return { rowsAffected: [1] };
      }

      // DELETE FROM [dbo].[Table] WHERE [PK] = @id
      const deleteMatch = sql.match(/^DELETE FROM \[dbo\]\.\[(\w+)\] WHERE \[(\w+)\]\s*=\s*@id$/i);
      if (deleteMatch) {
        const tbl = deleteMatch[1];
        const pkCol = deleteMatch[2];
        const before = rows[tbl].length;
        rows[tbl] = rows[tbl].filter((r) => r[pkCol] != inputs.id);
        return { rowsAffected: [before - rows[tbl].length] };
      }

      throw new Error(`Unhandled SQL in masterTables smoke test: ${sql}`);
    },
  };
}

// Mock ../config/db before loading routes/controllers
const dbPath = path.resolve(__dirname, "../src/config/db.js");
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    sql: {},
    connectDB: async () => ({ request: makeRequest }),
  },
};

const tableRoutes = require("../src/routes/tableRoutes");
const adminRoutes = require("../src/routes/admin");

async function run() {
  const app = express();
  app.use(express.json());
  app.use("/api/admin/tables", tableRoutes);
  app.use("/api/admin", adminRoutes);

  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const adminToken = jwt.sign(
    { UserId: 1, UserTypeId: 1, EmployeeId: 5 },
    process.env.JWT_SECRET
  );
  const headers = {
    Authorization: `Bearer ${adminToken}`,
    "Content-Type": "application/json",
  };

  let passed = 0;
  function check(name, cond, detail) {
    if (!cond) {
      console.error(`FAIL: ${name}`, detail || "");
      process.exitCode = 1;
      throw new Error(name);
    }
    passed++;
    console.log(`PASS: ${name}`);
  }

  try {
    // 1. GET /api/admin/tables/manage works via tableRoutes!
    {
      const r = await fetch(`${baseUrl}/api/admin/tables/manage`, { headers });
      const body = await r.json();
      check("GET /api/admin/tables/manage returns masterTables", r.status === 200 && Array.isArray(body.masterTables), body);
      const examMeta = body.masterTables.find((t) => t.table_name === "MasterExam");
      check("MasterExam primary_key detected as ExamId", examMeta && examMeta.primary_key === "ExamId", examMeta);
    }

    // 2. GET /api/admin/tables/table/MasterExam/schema returns IS_IDENTITY & IS_PRIMARY_KEY
    {
      const r = await fetch(`${baseUrl}/api/admin/tables/table/MasterExam/schema`, { headers });
      const cols = await r.json();
      check("GET MasterExam schema succeeds", r.status === 200 && cols.length === 12, cols);
      const pkCol = cols.find((c) => c.COLUMN_NAME === "ExamId");
      check("ExamId flagged as IS_IDENTITY=1 and IS_PRIMARY_KEY=1", pkCol.IS_IDENTITY === 1 && pkCol.IS_PRIMARY_KEY === 1, pkCol);
    }

    // 3. PUT /api/admin/tables/table/MasterExam/pk/ExamId/id/1 EVEN IF caller sends ExamId, CreatedBy, CreatedOn in body!
    {
      const r = await fetch(`${baseUrl}/api/admin/tables/table/MasterExam/pk/ExamId/id/1`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          ExamId: 1, // Previously caused SQL Server error: Cannot update identity column 'ExamId'
          CourseId: 10,
          ExamName: "Updated Final Exam",
          TheoryMaxMarks: 60,
          PracticalMaxMarks: 25,
          AssignmentMaxMarks: 10,
          VivaMaxMarks: 5,
          Active: 1,
          CreatedBy: 999, // Must NOT overwrite original CreatedBy=1
          CreatedOn: "2020-01-01",
        }),
      });
      const body = await r.json();
      check("PUT MasterExam update succeeds (200)", r.status === 200, body);
      const updated = rows.MasterExam.find((x) => x.ExamId === 1);
      check("MasterExam ExamName & TheoryMaxMarks updated", updated.ExamName === "Updated Final Exam" && updated.TheoryMaxMarks === 60 && updated.VivaMaxMarks === 5, updated);
      check("MasterExam CreatedBy preserved (not overwritten)", updated.CreatedBy === 1, updated);
      check("MasterExam UpdatedBy & UpdatedOn populated", updated.UpdatedBy === 5 && Boolean(updated.UpdatedOn), updated);
    }

    // 4. Setting Active = 0 via PUT MasterExam works (previously cleanInsertPayload forced Active = 1!)
    {
      const r = await fetch(`${baseUrl}/api/admin/tables/table/MasterExam/pk/ExamId/id/1`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          ExamName: "Updated Final Exam",
          Active: 0,
        }),
      });
      check("PUT MasterExam Active=0 succeeds", r.status === 200);
      check("MasterExam Active actually updated to 0", rows.MasterExam[0].Active === 0, rows.MasterExam[0]);
    }

    // 5. Clearing a nullable numeric field (CourseId = null) on MasterGrade works
    {
      const r = await fetch(`${baseUrl}/api/admin/tables/table/MasterGrade/pk/GradeId/id/1`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          GradeName: "A++",
          GradeFrom: "90",
          GradeTo: "100",
          CourseId: null,
        }),
      });
      check("PUT MasterGrade clearing nullable CourseId succeeds", r.status === 200);
      check("MasterGrade CourseId is now null & GradeFrom=90", rows.MasterGrade[0].CourseId === null && rows.MasterGrade[0].GradeFrom === 90, rows.MasterGrade[0]);
    }

    // 6. POST /api/admin/tables/table/MasterExam/data inserts new exam cleanly
    {
      const r = await fetch(`${baseUrl}/api/admin/tables/table/MasterExam/data`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          ExamId: 999, // Should be ignored for IDENTITY
          CourseId: "10",
          ExamName: "Practical Assessment",
          TheoryMaxMarks: "40",
          PracticalMaxMarks: "60",
          AssignmentMaxMarks: "",
          VivaMaxMarks: null,
        }),
      });
      const body = await r.json();
      check("POST MasterExam insert succeeds", r.status === 200, body);
      const inserted = rows.MasterExam.find((x) => x.ExamName === "Practical Assessment");
      check("Inserted MasterExam got auto identity ExamId=2, Active=1, CreatedBy=5", inserted && inserted.ExamId === 2 && inserted.Active === 1 && inserted.CreatedBy === 5 && inserted.AssignmentMaxMarks === null, inserted);
    }

    // 7. POST & PUT on MasterUserType (which has NO Active, CreatedBy, UpdatedBy, UpdatedOn columns!)
    {
      const postRes = await fetch(`${baseUrl}/api/admin/tables/table/MasterUserType/data`, {
        method: "POST",
        headers,
        body: JSON.stringify({ UserTypeName: "Coordinator" }),
      });
      check("POST MasterUserType (no Active/CreatedBy cols) succeeds", postRes.status === 200);

      const putRes = await fetch(`${baseUrl}/api/admin/tables/table/MasterUserType/pk/UserTypeId/id/3`, {
        method: "PUT",
        headers,
        body: JSON.stringify({ UserTypeId: 3, UserTypeName: "Academic Coordinator" }),
      });
      check("PUT MasterUserType (no Active/UpdatedOn cols) succeeds", putRes.status === 200);
      const ut = rows.MasterUserType.find((u) => u.UserTypeId === 3);
      check("MasterUserType updated cleanly", ut && ut.UserTypeName === "Academic Coordinator", ut);
    }

    // 8. Legacy route PUT /api/admin/table/MasterExam/pk/ExamId/id/2 also uses safe update logic
    {
      const r = await fetch(`${baseUrl}/api/admin/table/MasterExam/pk/ExamId/id/2`, {
        method: "PUT",
        headers,
        body: JSON.stringify({ ExamId: 2, ExamName: "Practical Assessment v2", PracticalMaxMarks: 70 }),
      });
      check("Legacy PUT /api/admin/table/MasterExam/pk/ExamId/id/2 succeeds", r.status === 200);
      const ex2 = rows.MasterExam.find((x) => x.ExamId === 2);
      check("Legacy PUT updated ExamName & PracticalMaxMarks", ex2.ExamName === "Practical Assessment v2" && ex2.PracticalMaxMarks === 70, ex2);
    }

    // 9. DELETE soft-deletes MasterExam (sets Active=0) and hard-deletes MasterUserType
    {
      const delExam = await fetch(`${baseUrl}/api/admin/tables/table/MasterExam/pk/ExamId/id/2`, {
        method: "DELETE",
        headers,
      });
      check("DELETE MasterExam soft-deletes", delExam.status === 200 && rows.MasterExam.find((x) => x.ExamId === 2).Active === 0);

      const delUt = await fetch(`${baseUrl}/api/admin/tables/table/MasterUserType/pk/UserTypeId/id/3`, {
        method: "DELETE",
        headers,
      });
      check("DELETE MasterUserType hard-deletes", delUt.status === 200 && !rows.MasterUserType.find((u) => u.UserTypeId === 3));
    }

    console.log(`\nAll ${passed} assertions passed!`);
  } finally {
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
