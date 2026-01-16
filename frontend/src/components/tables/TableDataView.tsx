"use client";

import { useState, useMemo } from "react";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Edit,
  Trash2,
  ChevronUp,
  ChevronDown,
} from "lucide-react";

/* =========================
   Types
========================= */

type SchemaColumn = {
  COLUMN_NAME: string;
  DATA_TYPE?: string;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

type TableDataViewProps = {
  data?: Record<string, any>[];
  schema?: SchemaColumn[];
  loading?: boolean;
  searchTerm?: string;
  onSearch?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  pagination: Pagination;
  onPageChange: (page: number) => void;
  selectedRows?: Record<string, any>[];
  onSelectRows: (rows: Record<string, any>[]) => void;
  onEdit: (row: Record<string, any>) => void;
  onDelete: (row: Record<string, any>) => void;
  onRefresh: () => void;
  primaryKey?: string;
};

/* =========================
   Component
========================= */

export default function TableDataView({
  data = [],
  schema = [],
  loading = false,
  searchTerm = "",
  onSearch,
  pagination,
  onPageChange,
  selectedRows = [],
  onSelectRows,
  onEdit,
  onDelete,
  onRefresh,
  primaryKey,
}: TableDataViewProps) {
  const safeData = Array.isArray(data) ? data : [];
  const safeSchema = Array.isArray(schema) ? schema : [];
  const safeSelectedRows = Array.isArray(selectedRows) ? selectedRows : [];

  const [sortColumn, setSortColumn] = useState<string>("");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  /* =========================
     Columns
  ========================= */

  const displayColumns = useMemo(() => safeSchema, [safeSchema]);

  const handleSort = (columnName: string) => {
    if (sortColumn === columnName) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortColumn(columnName);
      setSortDirection("asc");
    }
  };

  /* =========================
     Selection
  ========================= */

  const getPrimaryKey = () =>
    primaryKey || safeSchema[0]?.COLUMN_NAME || "__rowIndex";

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      onSelectRows([...safeData]);
    } else {
      onSelectRows([]);
    }
  };

  const handleSelectRow = (row: Record<string, any>, checked: boolean) => {
    const pk = getPrimaryKey();

    if (checked) {
      onSelectRows([...safeSelectedRows, row]);
    } else {
      onSelectRows(
        safeSelectedRows.filter((r) => r?.[pk] !== row?.[pk])
      );
    }
  };

  const isRowSelected = (row: Record<string, any>) => {
    const pk = getPrimaryKey();
    return safeSelectedRows.some((r) => r?.[pk] === row?.[pk]);
  };

  /* =========================
     Sorting
  ========================= */

  const sortedData = useMemo(() => {
    if (!sortColumn) return safeData;

    return [...safeData].sort((a, b) => {
      const aVal = a?.[sortColumn];
      const bVal = b?.[sortColumn];

      if (aVal === bVal) return 0;
      if (aVal == null) return 1;
      if (bVal == null) return -1;

      if (typeof aVal === "string" && typeof bVal === "string") {
        return sortDirection === "asc"
          ? aVal.localeCompare(bVal)
          : bVal.localeCompare(aVal);
      }

      return sortDirection === "asc"
        ? aVal < bVal
          ? -1
          : 1
        : aVal > bVal
        ? -1
        : 1;
    });
  }, [safeData, sortColumn, sortDirection]);

  /* =========================
     Pagination safety
  ========================= */

  const safeTotal = pagination?.total ?? 0;
  const safeTotalPages = pagination?.totalPages ?? 1;
  const safePage = pagination?.page ?? 1;
  const safeLimit = pagination?.limit ?? 10;

  /* =========================
     Cell Renderer
  ========================= */

  const renderCellValue = (value: any) => {
    if (value === null || value === undefined) {
      return <span className="text-gray-400 italic">null</span>;
    }

    if (typeof value === "boolean") {
      return (
        <span
          className={`px-2 py-1 rounded-full text-xs ${
            value
              ? "bg-green-100 text-green-800"
              : "bg-red-100 text-red-800"
          }`}
        >
          {value.toString()}
        </span>
      );
    }

    if (typeof value === "object") {
      return JSON.stringify(value);
    }

    if (typeof value === "string" && value.length > 50) {
      return `${value.substring(0, 50)}...`;
    }

    return String(value);
  };

  /* =========================
     Render
  ========================= */

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-col md:flex-row gap-4 justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search in table..."
            value={searchTerm}
            onChange={onSearch}
            className="pl-10 pr-4 py-2 w-full border rounded-lg focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onRefresh}
            disabled={loading}
            className="p-2 border rounded-lg hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
            />
          </button>

          <div className="flex items-center border rounded-lg overflow-hidden">
            <button
              onClick={() => onPageChange(safePage - 1)}
              disabled={safePage <= 1}
              className="p-2 border-r hover:bg-gray-50 disabled:opacity-50"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <span className="px-4 py-2 text-sm">
              Page {safePage} of {safeTotalPages}
            </span>

            <button
              onClick={() => onPageChange(safePage + 1)}
              disabled={safePage >= safeTotalPages}
              className="p-2 border-l hover:bg-gray-50 disabled:opacity-50"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3">
                  <input
                    type="checkbox"
                    checked={
                      safeData.length > 0 &&
                      safeSelectedRows.length === safeData.length
                    }
                    onChange={(e) => handleSelectAll(e.target.checked)}
                  />
                </th>

                {displayColumns.map((column) => (
                  <th
                    key={column.COLUMN_NAME}
                    onClick={() => handleSort(column.COLUMN_NAME)}
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase cursor-pointer"
                  >
                    <div className="flex items-center gap-1">
                      {column.COLUMN_NAME}
                      {sortColumn === column.COLUMN_NAME &&
                        (sortDirection === "asc" ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        ))}
                    </div>
                  </th>
                ))}

                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td
                    colSpan={displayColumns.length + 2}
                    className="px-6 py-12 text-center"
                  >
                    <div className="animate-spin h-8 w-8 mx-auto border-b-2 border-blue-600 rounded-full" />
                  </td>
                </tr>
              ) : sortedData.length === 0 ? (
                <tr>
                  <td
                    colSpan={displayColumns.length + 2}
                    className="px-6 py-12 text-center text-gray-500"
                  >
                    No records found
                  </td>
                </tr>
              ) : (
                sortedData.map((row, index) => (
                  <tr
                    key={index}
                    className={`hover:bg-gray-50 ${
                      isRowSelected(row) ? "bg-blue-50" : ""
                    }`}
                  >
                    <td className="px-6 py-4">
                      <input
                        type="checkbox"
                        checked={isRowSelected(row)}
                        onChange={(e) =>
                          handleSelectRow(row, e.target.checked)
                        }
                      />
                    </td>

                    {displayColumns.map((column) => (
                      <td
                        key={column.COLUMN_NAME}
                        className="px-6 py-4 text-sm"
                      >
                        {renderCellValue(row[column.COLUMN_NAME])}
                      </td>
                    ))}

                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => onEdit(row)}>
                          <Edit className="h-4 w-4 text-blue-600" />
                        </button>
                        <button onClick={() => onDelete(row)}>
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Footer */}
      <div className="text-sm text-gray-600">
        Showing{" "}
        {safeTotal === 0
          ? 0
          : (safePage - 1) * safeLimit + 1}{" "}
        to {Math.min(safePage * safeLimit, safeTotal)} of {safeTotal} records
        {safeSelectedRows.length > 0 && (
          <span className="ml-3">
            • {safeSelectedRows.length} selected
          </span>
        )}
      </div>
    </div>
  );
}
