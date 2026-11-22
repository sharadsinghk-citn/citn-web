"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import {
  Download,
  Plus,
  Eye,
  Database,
  Columns,
} from "lucide-react";
import { toast } from "react-hot-toast";

import TableDataView from "@/components/tables/TableDataView";
import TableSchemaView from "@/components/tables/TableSchemaView";
import DataFormModal from "@/components/tables/DataFormModal";
import BulkActions from "@/components/tables/BulkActions";

/* =========================
   Types
========================= */

type TableRow = Record<string, any>;

type SchemaColumn = {
  COLUMN_NAME: string;
  IS_PRIMARY_KEY?: number | boolean;
  IS_IDENTITY?: number | boolean;
};

type TableInfo = {
  table_name: string;
  primary_key?: string;
  has_active_column?: boolean;
  has_primary_key?: boolean;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

/* =========================
   Component
========================= */

export default function TableManagementPage() {
  const params = useParams<{ tableName: string }>();
  const tableName = params?.tableName;

  const [activeTab, setActiveTab] = useState<"data" | "schema">("data");
  const [tableData, setTableData] = useState<TableRow[]>([]);
  const [tableSchema, setTableSchema] = useState<SchemaColumn[]>([]);
  const [tableInfo, setTableInfo] = useState<TableInfo | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [selectedRows, setSelectedRows] = useState<TableRow[]>([]);
  const [showFormModal, setShowFormModal] = useState<boolean>(false);
  const [editingRow, setEditingRow] = useState<TableRow | null>(null);

  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 50,
    total: 0,
    totalPages: 1,
  });

  /* =========================
     Fetch Table Data
  ========================= */

  const fetchTableData = useCallback(async () => {
    if (!tableName) return;

    try {
      setLoading(true);

      const res = await fetch(
        `/api/admin/tables/table/${tableName}/data?page=${pagination.page}&limit=${pagination.limit}&search=${encodeURIComponent(
          searchTerm
        )}`
      );

      const json = await res.json();

      if (!res.ok || !Array.isArray(json?.data)) {
        throw new Error("Invalid data response");
      }

      setTableData(json.data);
      setPagination((prev) => ({
        ...prev,
        total: json.total ?? 0,
        totalPages: json.totalPages ?? 1,
      }));
    } catch {
      toast.error("Failed to fetch table data");
      setTableData([]);
      setPagination((prev) => ({ ...prev, total: 0, totalPages: 1 }));
    } finally {
      setLoading(false);
    }
  }, [tableName, pagination.page, pagination.limit, searchTerm]);

  /* =========================
     Fetch Schema + Info
  ========================= */

  const fetchTableSchema = useCallback(async () => {
    if (!tableName) return;

    try {
      const schemaRes = await fetch(`/api/admin/tables/table/${tableName}/schema`);
      const schemaJson = await schemaRes.json();

      setTableSchema(Array.isArray(schemaJson) ? schemaJson : []);

      const infoRes = await fetch(`/api/admin/tables/manage`);
      const infoJson = await infoRes.json();

      const allTables = [
        ...(infoJson?.masterTables || []),
        ...(infoJson?.otherTables || []),
      ];

      const found = allTables.find(
        (t: TableInfo) => t.table_name === tableName
      );

      setTableInfo(found ?? null);
    } catch {
      toast.error("Failed to fetch table schema");
      setTableSchema([]);
      setTableInfo(null);
    }
  }, [tableName]);

  /* =========================
     Effects
  ========================= */

  useEffect(() => {
    if (!tableName) return;
    fetchTableData();
    fetchTableSchema();
  }, [tableName, fetchTableData, fetchTableSchema]);

  /* =========================
     Handlers
  ========================= */

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const handlePageChange = (page: number) => {
    setPagination((prev) => ({ ...prev, page }));
  };

  const handleAddNew = () => {
    setEditingRow(null);
    setShowFormModal(true);
  };

  const handleEdit = (row: TableRow) => {
    setEditingRow(row);
    setShowFormModal(true);
  };

  const getPrimaryKey = () => {
    if (tableInfo?.primary_key) return tableInfo.primary_key;
    const pkCol = tableSchema.find(
      (c) =>
        c.IS_PRIMARY_KEY === 1 ||
        c.IS_PRIMARY_KEY === true ||
        c.IS_IDENTITY === 1 ||
        c.IS_IDENTITY === true
    );
    return pkCol?.COLUMN_NAME || tableSchema[0]?.COLUMN_NAME;
  };

  const handleDelete = async (row: TableRow) => {
    const pk = getPrimaryKey();
    if (!pk) return toast.error("Primary key not found");

    if (!confirm("Are you sure you want to delete this record?")) return;

    try {
      const res = await fetch(
        `/api/admin/tables/table/${tableName}/pk/${pk}/id/${row[pk]}`,
        { method: "DELETE" }
      );

      if (!res.ok) throw new Error();
      toast.success("Record deleted");
      fetchTableData();
    } catch {
      toast.error("Failed to delete record");
    }
  };

const handleBulkDelete = async (): Promise<void> => {
    if (selectedRows.length === 0) return;

    const pk = getPrimaryKey();
if (!pk) {
  toast.error("Primary key not found");
  return;
}

    if (!confirm(`Delete ${selectedRows.length} records?`)) return;

    try {
      const ids = selectedRows.map((r) => r[pk]);

      const res = await fetch(
        `/api/admin/tables/table/${tableName}/pk/${pk}/bulk-delete`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids }),
        }
      );

      if (!res.ok) throw new Error();
      toast.success(`${selectedRows.length} records deleted`);
      setSelectedRows([]);
      fetchTableData();
    } catch {
      toast.error("Failed to delete records");
    }
  };

  const handleExport = async () => {
    try {
      const res = await fetch(
        `/api/admin/tables/export/${tableName}?format=csv`
      );

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = `${tableName}_${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(a);
      a.click();

      URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast.success("Export successful");
    } catch {
      toast.error("Failed to export data");
    }
  };

  const handleFormSubmit = async (formData: Record<string, any>) => {
    try {
      const pk = getPrimaryKey();
      let res: Response;

      if (editingRow && pk) {
        res = await fetch(
          `/api/admin/tables/table/${tableName}/pk/${pk}/id/${editingRow[pk]}`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(formData),
          }
        );
      } else {
        res = await fetch(`/api/admin/tables/table/${tableName}/data`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        });
      }

      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.message || "Failed to save record");
      }

      toast.success(editingRow ? "Record updated" : "Record added");
      setShowFormModal(false);
      setEditingRow(null);
      fetchTableData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save record");
    }
  };

  /* =========================
     Loading state
  ========================= */

  if (loading && tableData.length === 0) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  /* =========================
     Render
  ========================= */

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Database className="h-6 w-6" />
            {tableName}
          </h1>
          <p className="text-gray-600">
            {tableSchema.length} columns •{" "}
            {tableInfo?.has_active_column ? "Soft delete" : "Hard delete"}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={handleExport}
            className="px-4 py-2 border rounded-lg flex items-center gap-2"
          >
            <Download className="h-4 w-4" />
            Export
          </button>

          <button
            onClick={handleAddNew}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            Add New
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b">
        <nav className="flex space-x-8 gap-4">
          <button
            onClick={() => setActiveTab("data")}
            className={`py-2 border-b-2 ${
              activeTab === "data"
                ? "border-blue-500 text-blue-600"
                : "border-transparent text-gray-500"
            }`}
          >
            <Eye className="inline h-4 w-4 mr-2" />
            Data ({pagination.total})
          </button>

          <button
            onClick={() => setActiveTab("schema")}
            className={`py-2 border-b-2 ${
              activeTab === "schema"
                ? "border-blue-500 text-blue-600"
                : "border-transparent text-gray-500"
            }`}
          >
            <Columns className="inline h-4 w-4 mr-2" />
            Schema
          </button>
        </nav>
      </div>

      {/* Bulk Actions */}
      {selectedRows.length > 0 && (
        <BulkActions
          selectedCount={selectedRows.length}
          onDelete={handleBulkDelete}
          onClearSelection={() => setSelectedRows([])}
        />
      )}

      {/* Content */}
      {activeTab === "data" ? (
        <TableDataView
          data={tableData}
          schema={tableSchema}
          loading={loading}
          searchTerm={searchTerm}
          onSearch={handleSearch}
          pagination={pagination}
          onPageChange={handlePageChange}
          selectedRows={selectedRows}
          onSelectRows={setSelectedRows}
          onEdit={handleEdit}
          onDelete={handleDelete}
          onRefresh={fetchTableData}
          primaryKey={tableInfo?.primary_key}
        />
      ) : (
        <TableSchemaView
          schema={tableSchema}
          tableInfo={tableInfo}
          tableName={tableName}
        />
      )}

      {/* Form Modal */}
      {showFormModal && (
<DataFormModal
  isOpen={showFormModal}
  onClose={() => {
    setShowFormModal(false);
    setEditingRow(null);
  }}
  onSubmit={handleFormSubmit}
  schema={tableSchema}
  initialData={editingRow}
  tableName={tableName}
  primaryKey={tableInfo?.primary_key}
/>

      )}
    </div>
  );
}
