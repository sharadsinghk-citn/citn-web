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
import { isDecorationsActive } from "@/components/christmas/christmas-config";

export interface Column<T = any> {
  header: string;
  accessor: keyof T | string;
  cell?: (value: any, row: T) => React.ReactNode;
  width?: string;
}

export interface DataTableProps<T = any> {
  title?: string;
  columns: Column<T>[];
  data: T[];

  searchable?: boolean;
  pagination?: boolean;
  pageSize?: number;

  selectable?: boolean;
  onRowHover?: (row: T | null) => void;

  onView?: (row: T) => void;
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void;

  onRefresh?: () => void;

  // External control
  totalItems?: number;
  currentPage?: number;
  onPageChange?: (page: number) => void;

  loading?: boolean;
}

export default function DataTable<T = any>({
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

  totalItems,
  currentPage,
  onPageChange,

  loading = false,
}: DataTableProps<T>) {
  const [search, setSearch] = useState("");
  const [internalPage, setInternalPage] = useState(1);
  const [selectedRows, setSelectedRows] = useState<number[]>([]);
  const [sortConfig, setSortConfig] = useState<{
    key: string;
    direction: "asc" | "desc";
  } | null>(null);

  const hasActions = !!(onView || onEdit || onDelete);
  const xmas = isDecorationsActive();

  const activePage = currentPage ?? internalPage;
  const changePage = onPageChange ?? setInternalPage;

const filteredData = useMemo(() => {
  if (!search) return data;

  const terms = search.toLowerCase().split(" ");

  return data.filter((row: any) => {
    return terms.every((term) => {
      
      // ONLY ALLOWED FIELDS
      const searchableFields = [
        "StudentFirstName",
        "StudentLastName",
        "RegistrationNumber",
      ];

      return searchableFields.some((field) => {
        const value = String(row[field] ?? "").toLowerCase();

        if (!value) return false;

        // normal match
        if (value.includes(term)) return true;

        // smart REG search
        if (field === "RegistrationNumber") {
          const clean = value.replaceAll("/", " ");
          const parts = value.split("/");

          return (
            clean.includes(term) ||
            parts.some((p) => p.includes(term))
          );
        }

        return false;
      });
    });
  });
}, [data, search]);

  /* ================= SORT ================= */
  const sortedData = useMemo(() => {
    if (!sortConfig) return filteredData;

    return [...filteredData].sort((a: any, b: any) => {
      const aVal = a[sortConfig.key];
      const bVal = b[sortConfig.key];

      if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
      return 0;
    });
  }, [filteredData, sortConfig]);

  /* ================= PAGINATION ================= */
  const effectiveTotal = totalItems ?? sortedData.length;
  const totalPages = Math.ceil(effectiveTotal / pageSize);

  const startIndex = (activePage - 1) * pageSize;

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
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  size={16}
                />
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
          <thead className={xmas ? "bg-rose-50/50 text-[#8F1025]" : "bg-gray-50"}>
            <tr>
              {selectable && (
                <th className="p-3 w-10">
                  <input
                    type="checkbox"
                    checked={
                      selectedRows.length === pageData.length &&
                      pageData.length > 0
                    }
                    onChange={handleSelectAll}
                  />
                </th>
              )}

              {columns.map((col) => (
                <th
                  key={String(col.accessor)}
                  onClick={() => handleSort(String(col.accessor))}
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
            {loading ? (
              <tr>
                <td
                  colSpan={
                    columns.length +
                    (selectable ? 1 : 0) +
                    (hasActions ? 1 : 0)
                  }
                  className="p-6 text-center text-gray-500"
                >
                  Loading...
                </td>
              </tr>
            ) : pageData.length ? (
              pageData.map((row: any, i) => {
                const absoluteIndex = startIndex + i;

                return (
                  <tr
                    key={absoluteIndex}
                    className={`transition-colors ${
                      xmas ? "hover:bg-rose-50/35" : "hover:bg-gray-50"
                    } ${
                      selectedRows.includes(absoluteIndex)
                        ? xmas
                          ? "bg-rose-50"
                          : "bg-blue-50"
                        : ""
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
                      <td
                        key={String(col.accessor)}
                        className="p-3 text-sm"
                      >
                        {col.cell
                          ? col.cell(
                              (row as any)[col.accessor as string],
                              row
                            )
                          : (row as any)[col.accessor as string]}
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
            Showing {startIndex + 1}–
            {Math.min(startIndex + pageSize, effectiveTotal)} of{" "}
            {effectiveTotal}
          </span>

          <div className="flex gap-2">
            <button
              onClick={() => changePage(1)}
              disabled={activePage === 1}
            >
              <ChevronsLeft size={16} />
            </button>

            <button
              onClick={() => changePage(Math.max(1, activePage - 1))}
            >
              <ChevronLeft size={16} />
            </button>

            <span className="px-3 text-sm">
              {activePage} / {totalPages}
            </span>

            <button
              onClick={() =>
                changePage(Math.min(totalPages, activePage + 1))
              }
            >
              <ChevronRight size={16} />
            </button>

            <button onClick={() => changePage(totalPages)}>
              <ChevronsRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
