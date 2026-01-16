"use client";

import { useState, useMemo } from "react";
import {
  Search,
  RefreshCw,
  Eye,
  Edit,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";

interface Column {
  header: string;
  accessor: string;
  cell?: (value: any, row: any) => React.ReactNode;
  width?: string;
}

interface DataTableProps {
  title?: string;
  columns: Column[];
  data: any[];

  searchable?: boolean;
  pagination?: boolean;
  pageSize?: number;

  selectable?: boolean;
  onRowHover?: (row: any | null) => void;

  onView?: (row: any) => void;
  onEdit?: (row: any) => void;
  onDelete?: (row: any) => void;

  onRefresh?: () => void;
}

export default function DataTable({
  title,
  columns,
  data,

  searchable = true,
  pagination = true,
  pageSize = 10,

  selectable = false,
  onRowHover,

  onView,
  onEdit,
  onDelete,

  onRefresh,
}: DataTableProps) {
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedRows, setSelectedRows] = useState<number[]>([]);
  const [sortConfig, setSortConfig] = useState<{
    key: string;
    direction: "asc" | "desc";
  } | null>(null);

  const hasActions = !!(onView || onEdit || onDelete);

  /* ================= FILTER ================= */
  const filteredData = useMemo(() => {
    if (!search) return data;

    return data.filter((row) =>
      columns.some((c) =>
        String(row[c.accessor] ?? "")
          .toLowerCase()
          .includes(search.toLowerCase())
      )
    );
  }, [data, search, columns]);

  /* ================= SORT ================= */
  const sortedData = useMemo(() => {
    if (!sortConfig) return filteredData;

    return [...filteredData].sort((a, b) => {
      const aVal = a[sortConfig.key];
      const bVal = b[sortConfig.key];

      if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
      return 0;
    });
  }, [filteredData, sortConfig]);

  /* ================= PAGINATION ================= */
  const totalPages = Math.ceil(sortedData.length / pageSize);
  const startIndex = (currentPage - 1) * pageSize;
  const pageData = pagination
    ? sortedData.slice(startIndex, startIndex + pageSize)
    : sortedData;

  const handleSort = (key: string) => {
    setSortConfig((prev) =>
      prev?.key === key
        ? { key, direction: prev.direction === "asc" ? "desc" : "asc" }
        : { key, direction: "asc" }
    );
  };

  const handleSelectAll = () => {
    if (selectedRows.length === pageData.length) {
      setSelectedRows([]);
    } else {
      setSelectedRows(pageData.map((_, i) => startIndex + i));
    }
  };

  const handleSelectRow = (index: number) => {
    setSelectedRows((prev) =>
      prev.includes(index)
        ? prev.filter((i) => i !== index)
        : [...prev, index]
    );
  };

  return (
    <div className="bg-white rounded-xl border overflow-hidden">
      {/* HEADER */}
      {(title || searchable || onRefresh) && (
        <div className="p-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {title && <h2 className="text-lg font-semibold">{title}</h2>}

          <div className="flex gap-3">
            {searchable && (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search..."
                  className="pl-10 pr-4 py-2 border rounded-lg text-sm"
                />
              </div>
            )}

            {onRefresh && (
              <button
                onClick={onRefresh}
                className="p-2 border rounded-lg hover:bg-gray-50"
              >
                <RefreshCw size={16} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* TABLE */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              {selectable && (
                <th className="p-3 w-10">
                  <input
                    type="checkbox"
                    checked={selectedRows.length === pageData.length && pageData.length > 0}
                    onChange={handleSelectAll}
                  />
                </th>
              )}

              {columns.map((col) => (
                <th
                  key={col.accessor}
                  onClick={() => handleSort(col.accessor)}
                  className="p-3 text-left text-xs font-medium uppercase cursor-pointer"
                  style={{ width: col.width }}
                >
                  {col.header}
                  {sortConfig?.key === col.accessor &&
                    (sortConfig.direction === "asc" ? " ↑" : " ↓")}
                </th>
              ))}

              {hasActions && (
                <th className="p-3 text-right text-xs font-medium uppercase">
                  Actions
                </th>
              )}
            </tr>
          </thead>

          <tbody className="divide-y">
            {pageData.length ? (
              pageData.map((row, i) => {
                const absoluteIndex = startIndex + i;

                return (
                  <tr
                    key={absoluteIndex}
                    className={`hover:bg-gray-50 ${
                      selectedRows.includes(absoluteIndex) ? "bg-blue-50" : ""
                    }`}
                    onMouseEnter={() => onRowHover?.(row)}
                    onMouseLeave={() => onRowHover?.(null)}
                  >
                    {selectable && (
                      <td className="p-3">
                        <input
                          type="checkbox"
                          checked={selectedRows.includes(absoluteIndex)}
                          onChange={() => handleSelectRow(absoluteIndex)}
                        />
                      </td>
                    )}

                    {columns.map((col) => (
                      <td key={col.accessor} className="p-3 text-sm">
                        {col.cell
                          ? col.cell(row[col.accessor], row)
                          : row[col.accessor]}
                      </td>
                    ))}

                    {hasActions && (
                      <td className="p-3">
                        <div className="flex justify-end gap-2">
                          {onView && (
                            <button onClick={() => onView(row)}>
                              <Eye size={16} />
                            </button>
                          )}
                          {onEdit && (
                            <button onClick={() => onEdit(row)}>
                              <Edit size={16} />
                            </button>
                          )}
                          {onDelete && (
                            <button onClick={() => onDelete(row)}>
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })
            ) : (
              <tr>
                <td
                  colSpan={
                    columns.length +
                    (selectable ? 1 : 0) +
                    (hasActions ? 1 : 0)
                  }
                  className="p-6 text-center text-gray-500"
                >
                  No data found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* PAGINATION */}
      {pagination && totalPages > 1 && (
        <div className="p-4 border-t flex justify-between items-center">
          <span className="text-sm text-gray-500">
            Showing {startIndex + 1}–{Math.min(startIndex + pageSize, sortedData.length)} of {sortedData.length}
          </span>

          <div className="flex gap-2">
            <button onClick={() => setCurrentPage(1)} disabled={currentPage === 1}>
              <ChevronsLeft size={16} />
            </button>
            <button onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}>
              <ChevronLeft size={16} />
            </button>
            <span className="px-3 text-sm">
              {currentPage} / {totalPages}
            </span>
            <button onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}>
              <ChevronRight size={16} />
            </button>
            <button onClick={() => setCurrentPage(totalPages)}>
              <ChevronsRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
