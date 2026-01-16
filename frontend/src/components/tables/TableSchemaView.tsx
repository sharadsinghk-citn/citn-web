"use client";

import { useState, useMemo, useEffect } from "react";
import {
  Database,
  Columns,
  Key,
  Link as LinkIcon,
  Lock,
  Unlock,
  FileText,
  Calendar,
  Hash,
  CheckCircle,
  XCircle,
  Info,
  AlertCircle,
  Copy,
} from "lucide-react";

/* =========================
   Types
========================= */

type SchemaColumn = {
  COLUMN_NAME: string;
  DATA_TYPE: string;
  IS_NULLABLE?: "YES" | "NO";
  COLUMN_DEFAULT?: string | null;
  CHARACTER_MAXIMUM_LENGTH?: number | null;
  ORDINAL_POSITION?: number;
};

type TableInfo = {
  primary_key?: string;
  has_active_column?: boolean;
  schema_name?: string;
  table_type?: string;
};

type Props = {
  schema?: unknown;
  tableInfo?: TableInfo | null;
  tableName: string;
};

/* =========================
   Component
========================= */

export default function TableSchemaView({
  schema,
  tableInfo,
  tableName,
}: Props) {
  /** HARD SAFETY: schema must always be array */
  const safeSchema: SchemaColumn[] = useMemo(
    () => (Array.isArray(schema) ? schema : []),
    [schema]
  );

  const [constraints, setConstraints] = useState<any[]>([]);
const [relationships, setRelationships] = useState<any[]>([]);
const [loadingMeta, setLoadingMeta] = useState(false);


  const [expandedSection, setExpandedSection] = useState<
    "columns" | "constraints" | "relationships" | "metadata"
  >("columns");

  const [showSampleData, setShowSampleData] = useState(false);
  const [sampleData, setSampleData] = useState<Record<string, any>[]>([]);

  /* =========================
     Helpers
  ========================= */

useEffect(() => {
  if (!tableName) return;

  const fetchMeta = async () => {
    try {
      setLoadingMeta(true);

      const [constraintsRes, inferredRes] = await Promise.all([
        fetch(`/api/admin/tables/table/${tableName}/constraints`),
        fetch(`/api/admin/tables/table/${tableName}/inferred-relationships`)
      ]);

      const constraintsJson = await constraintsRes.json();
      const inferredJson = await inferredRes.json();

      setConstraints(Array.isArray(constraintsJson) ? constraintsJson : []);
      setRelationships(Array.isArray(inferredJson) ? inferredJson : []);
    } catch (err) {
      console.error("Schema meta fetch error", err);
      setConstraints([]);
      setRelationships([]);
    } finally {
      setLoadingMeta(false);
    }
  };

  fetchMeta();
}, [tableName]);


  const getIconForDataType = (dataType?: string) => {
    const type = (dataType || "").toLowerCase();

    if (type.includes("int") || type.includes("numeric") || type.includes("decimal"))
      return <Hash className="h-4 w-4 text-blue-500" />;

    if (type.includes("varchar") || type.includes("char") || type.includes("text"))
      return <FileText className="h-4 w-4 text-green-500" />;

    if (type.includes("date") || type.includes("time"))
      return <Calendar className="h-4 w-4 text-purple-500" />;

    if (type.includes("bit") || type.includes("bool"))
      return <CheckCircle className="h-4 w-4 text-yellow-500" />;

    return <Columns className="h-4 w-4 text-gray-500" />;
  };

  const getDataTypeColor = (dataType?: string) => {
    const type = (dataType || "").toLowerCase();

    if (type.includes("int") || type.includes("numeric"))
      return "bg-blue-100 text-blue-800";

    if (type.includes("varchar") || type.includes("char"))
      return "bg-green-100 text-green-800";

    if (type.includes("date") || type.includes("time"))
      return "bg-purple-100 text-purple-800";

    if (type.includes("bit") || type.includes("bool"))
      return "bg-yellow-100 text-yellow-800";

    return "bg-gray-100 text-gray-800";
  };

  const copyToClipboard = (text?: string | null) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
  };

  const handleShowSampleData = async () => {
    try {
      const res = await fetch(`/api/admin/tables/table/${tableName}/data?limit=5`);
      const json = await res.json();

      setSampleData(Array.isArray(json?.data) ? json.data : []);
      setShowSampleData(true);
    } catch {
      setSampleData([]);
    }
  };

  const renderConstraintIcon = (type: string) => {
    switch (type) {
      case "PRIMARY KEY":
        return <Key className="h-4 w-4 text-yellow-600" />;
      case "FOREIGN KEY":
        return <LinkIcon className="h-4 w-4 text-blue-600" />;
      case "UNIQUE":
        return <Lock className="h-4 w-4 text-green-600" />;
      default:
        return <Info className="h-4 w-4 text-gray-600" />;
    }
  };

  /* =========================
     Derived stats (SAFE)
  ========================= */

  const totalColumns = safeSchema.length;

  const requiredColumns = safeSchema.filter(
    (c) => c.IS_NULLABLE === "NO"
  ).length;

  const stringColumns = safeSchema.filter((c) =>
    c.DATA_TYPE?.toLowerCase().includes("char") ||
    c.DATA_TYPE?.toLowerCase().includes("text")
  ).length;

  const numericColumns = safeSchema.filter((c) =>
    c.DATA_TYPE?.toLowerCase().includes("int") ||
    c.DATA_TYPE?.toLowerCase().includes("numeric") ||
    c.DATA_TYPE?.toLowerCase().includes("decimal")
  ).length;

  /* =========================
     Render
  ========================= */

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg border p-6">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <Database className="h-6 w-6" />
          {tableName}
          <span className="text-sm text-gray-500">
            ({totalColumns} columns)
          </span>
        </h2>

        <div className="flex flex-wrap gap-3 mt-3">
          {tableInfo?.primary_key && (
            <span className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full text-sm flex items-center gap-2">
              <Key className="h-4 w-4" />
              PK: {tableInfo.primary_key}
            </span>
          )}

          {tableInfo?.has_active_column && (
            <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm flex items-center gap-2">
              <Unlock className="h-4 w-4" />
              Soft Delete
            </span>
          )}

          <span className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm flex items-center gap-2">
            <Columns className="h-4 w-4" />
            Schema: {tableInfo?.schema_name || "dbo"}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b">
        <nav className="flex gap-4">
          {["columns", "constraints", "relationships", "metadata"].map(
            (section) => (
              <button
                key={section}
                onClick={() =>
                  setExpandedSection(section as any)
                }
                className={`py-2 border-b-2 text-sm capitalize ${
                  expandedSection === section
                    ? "border-blue-500 text-blue-600"
                    : "border-transparent text-gray-500"
                }`}
              >
                {section}
              </button>
            )
          )}
        </nav>
      </div>

      {/* Columns */}
      {expandedSection === "columns" && (
        <div className="bg-white border rounded-lg overflow-x-auto">
          <table className="min-w-full divide-y">
            <thead className="bg-gray-50">
              <tr>
                {["Column", "Type", "Nullable", "Default", "Max", "Pos"].map(
                  (h) => (
                    <th
                      key={h}
                      className="px-6 py-3 text-xs font-medium text-gray-500 uppercase"
                    >
                      {h}
                    </th>
                  )
                )}
              </tr>
            </thead>

            <tbody className="divide-y">
              {safeSchema.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-10 text-center text-gray-500"
                  >
                    No schema information available
                  </td>
                </tr>
              ) : (
                safeSchema.map((col) => (
                  <tr key={col.COLUMN_NAME}>
                    <td className="px-6 py-4 font-medium">
                      <div className="flex items-center gap-2">
                        {getIconForDataType(col.DATA_TYPE)}
                        {col.COLUMN_NAME}
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <span
                        className={`px-2 py-1 rounded-full text-xs ${getDataTypeColor(
                          col.DATA_TYPE
                        )}`}
                      >
                        {col.DATA_TYPE}
                      </span>
                    </td>

                    <td className="px-6 py-4">
                      {col.IS_NULLABLE === "NO" ? (
                        <span className="text-red-600 flex items-center gap-1">
                          <XCircle className="h-4 w-4" /> Required
                        </span>
                      ) : (
                        <span className="text-gray-500 flex items-center gap-1">
                          <CheckCircle className="h-4 w-4" /> Nullable
                        </span>
                      )}
                    </td>

                    <td className="px-6 py-4 font-mono text-sm">
                      {col.COLUMN_DEFAULT ?? "NULL"}
                      {col.COLUMN_DEFAULT && (
                        <button
                          onClick={() => copyToClipboard(col.COLUMN_DEFAULT)}
                          className="ml-2 text-gray-400 hover:text-gray-700"
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                      )}
                    </td>

                    <td className="px-6 py-4 text-center">
                      {col.CHARACTER_MAXIMUM_LENGTH ?? "—"}
                    </td>

                    <td className="px-6 py-4 text-center">
                      {col.ORDINAL_POSITION ?? "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
{/* Constraints */}
{expandedSection === "constraints" && (
  <div className="bg-white border rounded-lg p-6">
    {loadingMeta ? (
      <p className="text-gray-500">Loading constraints...</p>
    ) : constraints.length === 0 ? (
      <p className="text-gray-500">No constraints defined</p>
    ) : (
      <table className="min-w-full divide-y">
        <thead>
          <tr>
            <th className="px-4 py-2 text-left">Type</th>
            <th className="px-4 py-2 text-left">Column</th>
            <th className="px-4 py-2 text-left">Name</th>
          </tr>
        </thead>
        <tbody>
          {constraints.map((c, i) => (
            <tr key={i} className="border-t">
              <td className="px-4 py-2">{c.constraint_type}</td>
              <td className="px-4 py-2">{c.column_name}</td>
              <td className="px-4 py-2 text-sm text-gray-500">
                {c.constraint_name}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    )}
  </div>
)}

{/* Relationships */}
{expandedSection === "relationships" && (
  <div className="bg-white border rounded-lg p-6">
    {loadingMeta ? (
      <p className="text-gray-500">Loading relationships...</p>
    ) : relationships.length === 0 ? (
      <p className="text-gray-500">No relationships detected</p>
    ) : (
      <table className="min-w-full divide-y">
        <thead>
          <tr>
            <th className="px-4 py-2 text-left">From</th>
            <th className="px-4 py-2 text-left">Column</th>
            <th className="px-4 py-2 text-left">To</th>
            <th className="px-4 py-2 text-left">Type</th>
          </tr>
        </thead>
        <tbody>
          {relationships.map((r, i) => (
            <tr key={i} className="border-t">
              <td className="px-4 py-2">{r.source_table}</td>
              <td className="px-4 py-2">{r.source_column}</td>
              <td className="px-4 py-2">
                {r.target_table}.{r.target_column}
              </td>
              <td className="px-4 py-2">
                <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs">
                  {r.relationship_type}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    )}
  </div>
)}


      {/* Metadata */}
      {expandedSection === "metadata" && (
        <div className="bg-white border rounded-lg p-6 grid md:grid-cols-2 gap-6">
          <div>
            <p className="text-sm text-gray-600">
              Required columns: <b>{requiredColumns}</b>
            </p>
            <p className="text-sm text-gray-600">
              String columns: <b>{stringColumns}</b>
            </p>
            <p className="text-sm text-gray-600">
              Numeric columns: <b>{numericColumns}</b>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
