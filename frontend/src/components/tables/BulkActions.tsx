"use client";

import { useState, useEffect } from "react";
import {
  Trash2,
  X,
  Download,
  Edit,
  Copy,
  Archive,
  AlertCircle,
} from "lucide-react";
import { toast } from "react-hot-toast";

/* =========================
   Types
========================= */

type ActionType =
  | "delete"
  | "export"
  | "copy"
  | "archive"
  | "update";

type Props = {
  selectedCount: number;
  onDelete: () => void | Promise<void>;
  onClearSelection: () => void;
  onExport?: () => void | Promise<void>;
  onArchive?: () => void | Promise<void>;
  onCopy?: () => void | Promise<void>;
  onUpdate?: () => void | Promise<void>;
  disabledActions?: ActionType[];
};

/* =========================
   Component
========================= */

export default function BulkActions({
  selectedCount = 0,
  onDelete,
  onClearSelection,
  onExport,
  onArchive,
  onCopy,
  onUpdate,
  disabledActions = [],
}: Props) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [showUpdateDialog, setShowUpdateDialog] = useState(false);

  const isDisabled = (action: ActionType) =>
    disabledActions.includes(action) || selectedCount === 0;

  /* =========================
     Handlers
  ========================= */

  const handleDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    await onDelete();
    setConfirmDelete(false);
    onClearSelection();
    toast.success(`Deleted ${selectedCount} record(s)`);
  };

  const handleArchive = async () => {
    if (!onArchive) return;

    if (!confirmArchive) {
      setConfirmArchive(true);
      return;
    }

    await onArchive();
    setConfirmArchive(false);
    onClearSelection();
    toast.success(`Archived ${selectedCount} record(s)`);
  };

  const handleExport = () => {
    if (!onExport) return;
    onExport();
    toast.success(`Exporting ${selectedCount} record(s)`);
  };

  const handleCopy = () => {
    if (!onCopy) return;
    onCopy();
    toast.success(`Copied ${selectedCount} record(s)`);
  };

  const handleUpdate = () => {
    if (!onUpdate) return;
    setShowUpdateDialog(true);
  };

  /* =========================
     Auto reset dialogs
  ========================= */

  useEffect(() => {
    if (selectedCount === 0) {
      setConfirmDelete(false);
      setConfirmArchive(false);
      setShowUpdateDialog(false);
    }
  }, [selectedCount]);

  /* =========================
     Render
  ========================= */

  if (selectedCount === 0) return null;

  return (
    <>
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex flex-col md:flex-row justify-between gap-4">
          {/* Info */}
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 flex items-center justify-center rounded-full bg-blue-100 text-blue-600 font-semibold">
              {selectedCount}
            </div>
            <div>
              <p className="font-medium text-blue-900">
                {selectedCount} record{selectedCount !== 1 && "s"} selected
              </p>
              <p className="text-sm text-blue-700">
                Choose an action to apply to all selected items
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={onClearSelection}
              className="px-3 py-2 border border-blue-300 text-blue-700 rounded-lg hover:bg-blue-100 flex items-center gap-2 text-sm"
            >
              <X className="h-4 w-4" />
              Clear
            </button>

            {!isDisabled("export") && onExport && (
              <ActionButton onClick={handleExport} icon={Download} label="Export" />
            )}

            {!isDisabled("copy") && onCopy && (
              <ActionButton onClick={handleCopy} icon={Copy} label="Copy" />
            )}

            {!isDisabled("archive") && onArchive && (
              <ActionButton
                onClick={handleArchive}
                icon={Archive}
                label={confirmArchive ? "Confirm Archive" : "Archive"}
                color="yellow"
              />
            )}

            {!isDisabled("update") && onUpdate && (
              <ActionButton
                onClick={handleUpdate}
                icon={Edit}
                label="Update"
                color="green"
              />
            )}

            {!isDisabled("delete") && (
              <ActionButton
                onClick={handleDelete}
                icon={Trash2}
                label={confirmDelete ? "Confirm Delete" : "Delete"}
                color="red"
              />
            )}
          </div>
        </div>

        {/* Delete Warning */}
        {confirmDelete && (
          <ConfirmBox
            color="red"
            icon={<AlertCircle className="h-5 w-5" />}
            title="Confirm Delete"
            description={`This will permanently delete ${selectedCount} record(s). This action cannot be undone.`}
            onConfirm={handleDelete}
            onCancel={() => setConfirmDelete(false)}
            confirmLabel={`Delete ${selectedCount}`}
          />
        )}

        {/* Archive Warning */}
        {confirmArchive && (
          <ConfirmBox
            color="yellow"
            icon={<Archive className="h-5 w-5" />}
            title="Confirm Archive"
            description={`Archive ${selectedCount} record(s)? They can be restored later.`}
            onConfirm={handleArchive}
            onCancel={() => setConfirmArchive(false)}
            confirmLabel={`Archive ${selectedCount}`}
          />
        )}

        {/* Update Dialog (placeholder UX) */}
        {showUpdateDialog && (
          <ConfirmBox
            color="green"
            icon={<Edit className="h-5 w-5" />}
            title="Bulk Update"
            description={`Bulk update ${selectedCount} selected record(s).`}
            onConfirm={() => {
              onUpdate?.();
              setShowUpdateDialog(false);
              toast.success(`Updated ${selectedCount} record(s)`);
            }}
            onCancel={() => setShowUpdateDialog(false)}
            confirmLabel="Update All"
          />
        )}
      </div>

      {/* Keyboard hints */}
      <div className="text-xs text-gray-500 mt-2 flex items-center gap-4">
        <span>💡 Tips:</span>
        <kbd className="px-2 py-1 bg-gray-100 rounded border">Ctrl + A</kbd>
        <span>Select all</span>
        <kbd className="px-2 py-1 bg-gray-100 rounded border">Esc</kbd>
        <span>Clear</span>
      </div>
    </>
  );
}

/* =========================
   Reusable Components
========================= */

function ActionButton({
  onClick,
  icon: Icon,
  label,
  color = "gray",
}: {
  onClick: () => void;
  icon: any;
  label: string;
  color?: "gray" | "red" | "yellow" | "green";
}) {
  const colorMap = {
    gray: "bg-white border-gray-300 text-gray-700 hover:bg-gray-50",
    red: "bg-red-50 border-red-300 text-red-700 hover:bg-red-100",
    yellow: "bg-yellow-50 border-yellow-300 text-yellow-700 hover:bg-yellow-100",
    green: "bg-green-50 border-green-300 text-green-700 hover:bg-green-100",
  };

  return (
    <button
      onClick={onClick}
      className={`px-3 py-2 border rounded-lg flex items-center gap-2 text-sm ${colorMap[color]}`}
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
}

function ConfirmBox({
  title,
  description,
  onConfirm,
  onCancel,
  confirmLabel,
  icon,
  color = "gray",
}: {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  icon: React.ReactNode;
  color?: "gray" | "red" | "yellow" | "green";
}) {
  const colorMap = {
    gray: "border-gray-200 bg-gray-50 text-gray-700",
    red: "border-red-200 bg-red-50 text-red-700",
    yellow: "border-yellow-200 bg-yellow-50 text-yellow-700",
    green: "border-green-200 bg-green-50 text-green-700",
  };

  return (
    <div className={`mt-4 p-3 border rounded-lg ${colorMap[color]}`}>
      <div className="flex gap-3">
        {icon}
        <div className="flex-1">
          <p className="font-medium">{title}</p>
          <p className="text-sm mt-1">{description}</p>
          <div className="flex gap-2 mt-3">
            <button
              onClick={onConfirm}
              className="px-3 py-1.5 bg-black text-white rounded-lg text-sm"
            >
              {confirmLabel}
            </button>
            <button
              onClick={onCancel}
              className="px-3 py-1.5 border rounded-lg text-sm"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* =========================
   Keyboard Shortcuts (Optional)
========================= */

export function BulkActionsKeyboardShortcuts({
  onSelectAll,
  onClearSelection,
}: {
  onSelectAll?: () => void;
  onClearSelection?: () => void;
}) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === "a") {
        e.preventDefault();
        onSelectAll?.();
      }

      if (e.key === "Escape") {
        onClearSelection?.();
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onSelectAll, onClearSelection]);

  return null;
}
