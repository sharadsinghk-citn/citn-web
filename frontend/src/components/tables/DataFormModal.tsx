"use client";

import { useState, useEffect, useMemo } from "react";
import { X, Save, Key, Database } from "lucide-react";

/* =========================
   Types
========================= */

type SchemaColumn = {
  COLUMN_NAME: string;
  DATA_TYPE: string;
  IS_NULLABLE?: "YES" | "NO";
  CHARACTER_MAXIMUM_LENGTH?: number | null;
  COLUMN_DEFAULT?: string | null;
  IS_IDENTITY?: number | boolean;
  IS_PRIMARY_KEY?: number | boolean;
};

type Props = {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: Record<string, any>) => Promise<void> | void;
  schema?: unknown;
  initialData?: Record<string, any> | null;
  tableName: string;
  primaryKey?: string;
};

/* =========================
   Constants
========================= */

const SYSTEM_MANAGED_COLUMNS = new Set([
  "createdon",
  "updatedon",
  "createdby",
  "updatedby",
]);

function formatDateTimeLocal(raw: any): string {
  if (!raw) return "";
  if (typeof raw === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(raw)) {
    const d = new Date(raw);
    if (!Number.isNaN(d.getTime())) {
      const pad = (n: number) => String(n).padStart(2, "0");
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
        d.getDate()
      )}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }
    return raw.slice(0, 16);
  }
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
    d.getDate()
  )}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDateOnly(raw: any): string {
  if (!raw) return "";
  if (typeof raw === "string" && /^\d{4}-\d{2}-\d{2}/.test(raw)) {
    return raw.slice(0, 10);
  }
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/* =========================
   Component
========================= */

export default function DataFormModal({
  isOpen,
  onClose,
  onSubmit,
  schema,
  initialData,
  tableName,
  primaryKey,
}: Props) {
  /* =========================
     Safe schema
  ========================= */

  const safeSchema: SchemaColumn[] = useMemo(() => {
    return Array.isArray(schema) ? schema : [];
  }, [schema]);

  const resolvedPk = useMemo(() => {
    if (primaryKey) return primaryKey;
    const pkCol = safeSchema.find(
      (c) => c.IS_PRIMARY_KEY === 1 || c.IS_PRIMARY_KEY === true || c.IS_IDENTITY === 1 || c.IS_IDENTITY === true
    );
    return pkCol?.COLUMN_NAME || safeSchema[0]?.COLUMN_NAME;
  }, [primaryKey, safeSchema]);

  const [formData, setFormData] = useState<Record<string, any>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const getInputType = (column: SchemaColumn) => {
    const colLower = column.COLUMN_NAME.toLowerCase();
    const type = String(column.DATA_TYPE || "").toLowerCase();

    if (colLower === "active") return "active-select";
    if (type === "bit" || type.includes("bool")) return "checkbox";
    if (
      type.includes("int") ||
      type.includes("decimal") ||
      type.includes("numeric") ||
      type.includes("float") ||
      type.includes("real") ||
      type.includes("money")
    ) {
      return "number";
    }
    if (type === "date") return "date";
    if (type.includes("date") || type.includes("time")) return "datetime-local";
    if (
      type.includes("text") ||
      (type.includes("char") &&
        column.CHARACTER_MAXIMUM_LENGTH !== null &&
        column.CHARACTER_MAXIMUM_LENGTH !== undefined &&
        (column.CHARACTER_MAXIMUM_LENGTH === -1 ||
          column.CHARACTER_MAXIMUM_LENGTH > 255))
    ) {
      return "textarea";
    }

    return "text";
  };

  /* =========================
     Init form
  ========================= */

  useEffect(() => {
    setErrors({});

    if (initialData) {
      const populated: Record<string, any> = {};
      safeSchema.forEach((col) => {
        const name = col.COLUMN_NAME;
        if (SYSTEM_MANAGED_COLUMNS.has(name.toLowerCase())) return;

        const rawVal = initialData[name];
        const inputType = getInputType(col);

        if (inputType === "datetime-local") {
          populated[name] = formatDateTimeLocal(rawVal);
        } else if (inputType === "date") {
          populated[name] = formatDateOnly(rawVal);
        } else if (inputType === "checkbox") {
          populated[name] =
            rawVal === true || rawVal === 1 || rawVal === "1";
        } else if (inputType === "active-select") {
          populated[name] =
            rawVal === 0 || rawVal === "0" || rawVal === false ? 0 : 1;
        } else {
          populated[name] = rawVal ?? "";
        }
      });
      setFormData(populated);
      return;
    }

    const initialForm: Record<string, any> = {};

    safeSchema.forEach((col) => {
      const name = col.COLUMN_NAME;
      const lower = name.toLowerCase();
      const isPkOrIdentity =
        name === resolvedPk ||
        col.IS_IDENTITY === 1 ||
        col.IS_IDENTITY === true ||
        col.IS_PRIMARY_KEY === 1 ||
        col.IS_PRIMARY_KEY === true;

      if (SYSTEM_MANAGED_COLUMNS.has(lower) || isPkOrIdentity) return;

      const inputType = getInputType(col);
      if (inputType === "active-select") {
        initialForm[name] = 1;
      } else if (inputType === "checkbox") {
        initialForm[name] = false;
      } else {
        initialForm[name] = "";
      }
    });

    setFormData(initialForm);
  }, [initialData, safeSchema, resolvedPk, isOpen]);

  /* =========================
     Change handler
  ========================= */

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const target = e.target;
    const { name, value } = target;
    const type = target.type;

    let finalValue: any = value;

    if (type === "checkbox") {
      finalValue = (target as HTMLInputElement).checked;
    } else if (name.toLowerCase() === "active") {
      finalValue = Number(value);
    } else if (type === "number") {
      finalValue = value === "" ? "" : Number(value);
    }

    setFormData((prev) => ({ ...prev, [name]: finalValue }));

    if (errors[name]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[name];
        return copy;
      });
    }
  };

  /* =========================
     Validation
  ========================= */

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    safeSchema.forEach((column) => {
      const colName = column.COLUMN_NAME;
      const lower = colName.toLowerCase();

      if (SYSTEM_MANAGED_COLUMNS.has(lower)) return;

      const isPkOrIdentity =
        colName === resolvedPk ||
        column.IS_IDENTITY === 1 ||
        column.IS_IDENTITY === true ||
        column.IS_PRIMARY_KEY === 1 ||
        column.IS_PRIMARY_KEY === true;

      if (isPkOrIdentity) return;

      // Skip required check if column has a DB default and we're creating
      if (!initialData && column.COLUMN_DEFAULT) return;

      if (column.IS_NULLABLE === "NO") {
        const inputType = getInputType(column);
        if (inputType === "checkbox" || inputType === "active-select") return;

        const value = formData[colName];
        if (value === "" || value === null || value === undefined) {
          newErrors[colName] = "This field is required";
        }
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  /* =========================
     Submit
  ========================= */

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      const payload: Record<string, any> = {};

      safeSchema.forEach((col) => {
        const colName = col.COLUMN_NAME;
        const lower = colName.toLowerCase();

        if (SYSTEM_MANAGED_COLUMNS.has(lower)) return;

        const isPkOrIdentity =
          colName === resolvedPk ||
          col.IS_IDENTITY === 1 ||
          col.IS_IDENTITY === true ||
          col.IS_PRIMARY_KEY === 1 ||
          col.IS_PRIMARY_KEY === true;

        // Never include primary key / identity column in insert or update body
        if (isPkOrIdentity) return;

        const rawVal = formData[colName];
        const inputType = getInputType(col);

        if (rawVal === "" || rawVal === null || rawVal === undefined) {
          if (initialData && col.IS_NULLABLE !== "NO") {
            // Allow clearing nullable columns when editing
            payload[colName] = null;
          }
          return;
        }

        if (inputType === "number") {
          const num = Number(rawVal);
          if (!Number.isNaN(num)) payload[colName] = num;
        } else if (inputType === "checkbox") {
          payload[colName] = Boolean(rawVal);
        } else if (inputType === "active-select") {
          payload[colName] = Number(rawVal);
        } else {
          payload[colName] = rawVal;
        }
      });

      await onSubmit(payload);
    } catch (err) {
      console.error("Submit error:", err);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  /* =========================
     Render
  ========================= */

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Database className="h-5 w-5 text-blue-600" />
            {initialData ? "Edit Record" : "Add New Record"} in {tableName}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-6 py-6"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {safeSchema.map((column) => {
              const colName = column.COLUMN_NAME;
              const lower = colName.toLowerCase();

              if (SYSTEM_MANAGED_COLUMNS.has(lower)) {
                return null;
              }

              const isPrimaryKey =
                resolvedPk === colName ||
                column.IS_PRIMARY_KEY === 1 ||
                column.IS_PRIMARY_KEY === true ||
                column.IS_IDENTITY === 1 ||
                column.IS_IDENTITY === true;

              if (!initialData && isPrimaryKey) {
                return null;
              }

              const inputType = getInputType(column);
              const isRequired =
                !isPrimaryKey &&
                column.IS_NULLABLE === "NO" &&
                inputType !== "checkbox" &&
                inputType !== "active-select";

              return (
                <div
                  key={colName}
                  className={
                    inputType === "textarea"
                      ? "space-y-1 md:col-span-2"
                      : "space-y-1"
                  }
                >
                  <label className="text-sm font-medium text-gray-700 flex items-center gap-1.5">
                    <span>{colName}</span>
                    {isRequired && <span className="text-red-500">*</span>}
                    {isPrimaryKey && (
                      <Key className="h-3.5 w-3.5 text-yellow-600" />
                    )}
                  </label>

                  {inputType === "textarea" ? (
                    <textarea
                      name={colName}
                      value={formData[colName] ?? ""}
                      onChange={handleChange}
                      disabled={isPrimaryKey && !!initialData}
                      rows={3}
                      className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500"
                    />
                  ) : inputType === "checkbox" ? (
                    <div className="pt-1.5">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          name={colName}
                          checked={Boolean(formData[colName])}
                          onChange={handleChange}
                          disabled={isPrimaryKey && !!initialData}
                          className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="text-sm text-gray-600">
                          {formData[colName] ? "Yes" : "No"}
                        </span>
                      </label>
                    </div>
                  ) : inputType === "active-select" ? (
                    <select
                      name={colName}
                      value={formData[colName] ?? 1}
                      onChange={handleChange}
                      className="w-full border rounded-lg px-3 py-2 bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value={1}>Active (1)</option>
                      <option value={0}>Inactive (0)</option>
                    </select>
                  ) : (
                    <input
                      type={inputType}
                      name={colName}
                      step={
                        column.DATA_TYPE?.toLowerCase().includes("decimal") ||
                        column.DATA_TYPE?.toLowerCase().includes("numeric") ||
                        column.DATA_TYPE?.toLowerCase().includes("float")
                          ? "any"
                          : undefined
                      }
                      value={formData[colName] ?? ""}
                      onChange={handleChange}
                      disabled={isPrimaryKey && !!initialData}
                      className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-500"
                    />
                  )}

                  {errors[colName] && (
                    <p className="text-sm text-red-600">{errors[colName]}</p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Footer */}
          <div className="sticky bottom-0 mt-8 bg-white border-t pt-4 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg flex items-center gap-2"
            >
              <Save className="h-4 w-4" />
              {loading ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
