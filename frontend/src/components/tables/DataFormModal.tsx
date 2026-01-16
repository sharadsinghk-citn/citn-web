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

const SYSTEM_COLUMNS = [
  "CreatedOn",
  "UpdatedOn",
  "CreatedBy",
  "UpdatedBy",
  "Active",
];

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
  console.log("🟢 DataFormModal render", {
    isOpen,
    tableName,
    primaryKey,
    initialData,
  });

  /* =========================
     Safe schema
  ========================= */

  const safeSchema: SchemaColumn[] = useMemo(() => {
    const s = Array.isArray(schema) ? schema : [];
    console.log("📐 safeSchema", s);
    return s;
  }, [schema]);

  const [formData, setFormData] = useState<Record<string, any>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  /* =========================
     Init form
  ========================= */

  useEffect(() => {
    console.log("🔁 init form", { initialData });

    if (initialData) {
      setFormData({ ...initialData });
      return;
    }

    const initialForm: Record<string, any> = {};

    safeSchema.forEach((col) => {
      if (
        !SYSTEM_COLUMNS.includes(col.COLUMN_NAME) &&
        col.COLUMN_NAME !== primaryKey
      ) {
        initialForm[col.COLUMN_NAME] = "";
      }
    });

    console.log("📝 initial formData", initialForm);
    setFormData(initialForm);
  }, [initialData, safeSchema, primaryKey]);

  /* =========================
     Change handler
  ========================= */

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type } = e.target as HTMLInputElement;
    const checked = (e.target as HTMLInputElement).checked;

    let finalValue: any = value;

    if (type === "checkbox") finalValue = checked;
    else if (type === "number") finalValue = value === "" ? null : Number(value);
    else if (type === "datetime-local") finalValue = value || null;

    console.log("✏️ handleChange", { name, finalValue });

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
    console.log("🔍 validateForm start", formData);

    const newErrors: Record<string, string> = {};

    safeSchema.forEach((column) => {
      const colName = column.COLUMN_NAME;

      // 🚫 Ignore system columns
      if (SYSTEM_COLUMNS.includes(colName)) return;

      // 🚫 Ignore PK
      if (primaryKey === colName) return;

      if (column.IS_NULLABLE === "NO") {
        const value = formData[colName];
        if (value === "" || value === null || value === undefined) {
          newErrors[colName] = "This field is required";
        }
      }
    });

    console.log("❌ validation errors", newErrors);

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  /* =========================
     Submit
  ========================= */

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log("🚀 handleSubmit fired");

    if (!validateForm()) {
      console.warn("⛔ validation failed");
      return;
    }

    setLoading(true);

    try {
      const payload: Record<string, any> = {};
      Object.entries(formData).forEach(([k, v]) => {
        if (v !== "" && v !== null && v !== undefined) payload[k] = v;
      });

      console.log("📦 submit payload", payload);
      console.log("📤 calling onSubmit");

      await onSubmit(payload);

      console.log("✅ onSubmit finished");
    } catch (err) {
      console.error("🔥 submit error", err);
    } finally {
      setLoading(false);
    }
  };

  /* =========================
     Input type resolver
  ========================= */

  const getInputType = (column: SchemaColumn) => {
    const type = column.DATA_TYPE.toLowerCase();

    if (type.includes("int") || type.includes("decimal") || type.includes("numeric"))
      return "number";
    if (type.includes("date") || type.includes("time")) return "datetime-local";
    if (type.includes("bit") || type.includes("bool")) return "checkbox";
    if (type.includes("text") || type.includes("varchar"))
      return column.CHARACTER_MAXIMUM_LENGTH && column.CHARACTER_MAXIMUM_LENGTH > 255
        ? "textarea"
        : "text";

    return "text";
  };

  if (!isOpen) return null;

  /* =========================
     Render
  ========================= */

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Database className="h-5 w-5" />
            {initialData ? "Edit Record" : "Add New Record"} in {tableName}
          </h3>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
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
              if (
                SYSTEM_COLUMNS.includes(column.COLUMN_NAME) ||
                (!initialData && primaryKey === column.COLUMN_NAME)
              ) {
                return null;
              }

              const isPrimaryKey = primaryKey === column.COLUMN_NAME;

              return (
                <div key={column.COLUMN_NAME} className="space-y-1">
                  <label className="text-sm font-medium flex gap-2">
                    {column.COLUMN_NAME}
                    {isPrimaryKey && (
                      <Key className="h-3 w-3 text-yellow-600" />
                    )}
                  </label>

                  <input
                    type={getInputType(column)}
                    name={column.COLUMN_NAME}
                    value={formData[column.COLUMN_NAME] ?? ""}
                    onChange={handleChange}
                    disabled={isPrimaryKey && !!initialData}
                    className="w-full border rounded-lg px-3 py-2"
                  />

                  {errors[column.COLUMN_NAME] && (
                    <p className="text-sm text-red-600">
                      {errors[column.COLUMN_NAME]}
                    </p>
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
              className="px-4 py-2 border rounded-lg"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg flex items-center gap-2"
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
