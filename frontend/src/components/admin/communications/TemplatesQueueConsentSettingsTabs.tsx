"use client";

import { useState, useEffect } from "react";
import {
  Plus,
  Save,
  Trash2,
  RefreshCw,
  CheckCircle2,
  RotateCcw,
  ShieldAlert,
  UserCheck,
  Search,
} from "lucide-react";
import { commFetch, formatDateTime, statusBadgeClass } from "./api";

/* =========================================================================
   1. MESSAGE TEMPLATES LIBRARY TAB
========================================================================= */
export function TemplatesLibraryTab({
  templates,
  onReload,
}: {
  templates: any[];
  onReload: () => void;
}) {
  const [editing, setEditing] = useState<any>({
    id: null,
    templateName: "",
    templateCategory: "General Announcement",
    channel: "BOTH",
    messageContent:
      "Dear {{studentName}},\n\nUpdate from {{instituteName}} regarding {{courseName}}.\n\nHelpdesk: {{adminContact}}",
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      if (editing.id) {
        await commFetch(`templates/${editing.id}`, {
          method: "PUT",
          body: JSON.stringify(editing),
        });
      } else {
        await commFetch("templates", {
          method: "POST",
          body: JSON.stringify(editing),
        });
      }
      setMsg("Template saved successfully.");
      onReload();
    } catch (err: any) {
      setMsg(err?.message || "Failed to save template");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Delete or deactivate this template?")) return;
    try {
      await commFetch(`templates/${id}`, { method: "DELETE" });
      onReload();
    } catch (err: any) {
      alert(err?.message || "Cannot delete template");
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm lg:col-span-7">
        <div className="flex items-center justify-between border-b border-stone-100 pb-3">
          <h2 className="text-base font-semibold text-stone-900">
            CITN Template Library ({templates.length})
          </h2>
          <button
            onClick={() =>
              setEditing({
                id: null,
                templateName: "",
                templateCategory: "General Announcement",
                channel: "BOTH",
                messageContent: "",
              })
            }
            className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
          >
            <Plus size={13} /> New Template
          </button>
        </div>

        <div className="mt-4 max-h-[580px] space-y-2.5 overflow-y-auto pr-1">
          {templates.map((t) => (
            <div
              key={t.Id}
              className="rounded-xl border border-stone-200 bg-stone-50/50 p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-stone-900">
                    {t.TemplateName}
                  </p>
                  <p className="font-mono text-[11px] text-amber-800">
                    {t.TemplateCode || `TPL_${t.Id}`} • {t.TemplateCategory} •{" "}
                    {t.Channel}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() =>
                      setEditing({
                        id: t.Id,
                        templateName: t.TemplateName,
                        templateCategory: t.TemplateCategory,
                        channel: t.Channel,
                        messageContent: t.MessageContent,
                      })
                    }
                    className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100"
                  >
                    Edit
                  </button>
                  {!t.IsSystem && (
                    <button
                      onClick={() => handleDelete(t.Id)}
                      className="rounded-lg border border-red-200 bg-white p-1 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
              <pre className="mt-2 whitespace-pre-wrap rounded-lg border border-stone-100 bg-white p-2.5 font-sans text-xs text-stone-600">
                {t.MessageContent}
              </pre>
            </div>
          ))}
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm lg:col-span-5"
      >
        <h2 className="text-base font-semibold text-stone-900">
          {editing.id ? "Edit Template" : "Create New Template"}
        </h2>

        <div>
          <label className="block text-xs font-semibold text-stone-700">
            Template Name
          </label>
          <input
            required
            type="text"
            value={editing.templateName}
            onChange={(e) =>
              setEditing({ ...editing, templateName: e.target.value })
            }
            className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Channel
            </label>
            <select
              value={editing.channel}
              onChange={(e) => setEditing({ ...editing, channel: e.target.value })}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-2 py-2 text-xs"
            >
              <option value="BOTH">BOTH</option>
              <option value="WHATSAPP">WHATSAPP</option>
              <option value="SMS">SMS</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Category
            </label>
            <select
              value={editing.templateCategory}
              onChange={(e) =>
                setEditing({ ...editing, templateCategory: e.target.value })
              }
              className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-2 py-2 text-xs"
            >
              <option value="Registration Confirmation">Registration Confirmation</option>
              <option value="Fee Reminder">Fee Reminder</option>
              <option value="Payment Acknowledgement">Payment Acknowledgement</option>
              <option value="Test Announcement">Test Announcement</option>
              <option value="Festival Wishes">Festival Wishes</option>
              <option value="Holiday Notice">Holiday Notice</option>
              <option value="General Announcement">General Announcement</option>
              <option value="Custom Message">Custom Message</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700">
            Message Body (Supports &#123;&#123;studentName&#125;&#125;, &#123;&#123;registrationNumber&#125;&#125;, &#123;&#123;pendingAmount&#125;&#125;, etc.)
          </label>
          <textarea
            required
            rows={7}
            value={editing.messageContent}
            onChange={(e) =>
              setEditing({ ...editing, messageContent: e.target.value })
            }
            className="mt-1 w-full rounded-xl border border-stone-200 p-3 text-sm"
          />
        </div>

        {msg && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
            {msg}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-stone-900 py-2.5 text-sm font-semibold text-white hover:bg-stone-800"
        >
          <Save size={15} />
          {saving ? "Saving..." : "Save Template"}
        </button>
      </form>
    </div>
  );
}

/* =========================================================================
   2. SMART QUEUE & DELIVERY LOGS TAB (WITH AMBIGUOUS RECONCILIATION)
========================================================================= */
export function QueueAndLogsTab() {
  const [statusFilter, setStatusFilter] = useState("");
  const [channelFilter, setChannelFilter] = useState("");
  const [queueItems, setQueueItems] = useState<any[]>([]);
  const [selectedLogs, setSelectedLogs] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    try {
      const qParams = new URLSearchParams();
      if (statusFilter) qParams.set("status", statusFilter);
      if (channelFilter) qParams.set("channel", channelFilter);
      qParams.set("pageSize", "100");

      const qRes = await commFetch(`queue?${qParams.toString()}`);
      setQueueItems(qRes.jobs || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, channelFilter]);

  const handleReconcileAmbiguous = async (
    jobId: number,
    resolution: "MARK_SENT" | "REQUEUE"
  ) => {
    try {
      await commFetch(`queue/${jobId}/reconcile`, {
        method: "POST",
        body: JSON.stringify({
          confirmedDelivered: resolution === "MARK_SENT",
        }),
      });
      await loadAll();
    } catch (err: any) {
      alert(err?.message || "Reconciliation failed");
    }
  };

  const inspectLogs = async (jobId: number) => {
    try {
      const logs = await commFetch(`queue/${jobId}/logs`);
      setSelectedLogs(Array.isArray(logs) ? logs : []);
    } catch {
      setSelectedLogs([]);
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
        <div>
          <h2 className="text-base font-semibold text-stone-900">
            Smart Notification Queue &amp; Attempt Audit ({queueItems.length})
          </h2>
          <p className="text-xs text-stone-500">
            Inspect per-job status, worker locks, fallback links, and resolve AMBIGUOUS timeouts safely
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs"
          >
            <option value="">All Statuses</option>
            <option value="PENDING">PENDING</option>
            <option value="PROCESSING">PROCESSING</option>
            <option value="ACCEPTED">ACCEPTED</option>
            <option value="DELIVERED">DELIVERED</option>
            <option value="AMBIGUOUS">AMBIGUOUS (Needs Check)</option>
            <option value="FAILED">FAILED</option>
            <option value="FALLBACK_TRIGGERED">FALLBACK_TRIGGERED</option>
            <option value="SKIPPED_RECONCILED">SKIPPED_RECONCILED</option>
          </select>
          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs"
          >
            <option value="">All Channels</option>
            <option value="WHATSAPP">WHATSAPP</option>
            <option value="SMS">SMS</option>
          </select>
          <button
            onClick={loadAll}
            className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
      </div>

      {selectedLogs && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-xs">
          <div className="flex items-center justify-between">
            <p className="font-semibold text-amber-950">
              Provider Attempt Logs ({selectedLogs.length})
            </p>
            <button
              onClick={() => setSelectedLogs(null)}
              className="text-stone-500 hover:text-stone-900"
            >
              Close
            </button>
          </div>
          {selectedLogs.length === 0 ? (
            <p className="mt-2 text-stone-500">No provider HTTP attempts recorded yet.</p>
          ) : (
            <div className="mt-2 space-y-1.5">
              {selectedLogs.map((l: any) => (
                <div
                  key={l.Id}
                  className="rounded-lg border border-amber-200 bg-white px-3 py-2"
                >
                  Attempt #{l.AttemptNumber} • {l.Provider} • Outcome:{" "}
                  <strong>{l.Outcome}</strong> • Latency: {l.LatencyMs ?? "—"}ms •{" "}
                  {l.ErrorMessage || l.ProviderMessageId || "OK"}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-stone-100 uppercase text-stone-400">
              <th className="pb-2">Job #</th>
              <th className="pb-2">Recipient</th>
              <th className="pb-2">Channel</th>
              <th className="pb-2">Status</th>
              <th className="pb-2">Message Preview</th>
              <th className="pb-2">Action / Detail</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {queueItems.map((q) => (
              <tr key={q.Id}>
                <td className="py-2.5 font-mono">#{q.Id}</td>
                <td className="py-2.5">
                  <div className="font-semibold text-stone-900">
                    {q.RecipientName}
                  </div>
                  <div className="font-mono text-[11px] text-stone-500">
                    {q.RecipientPhone} • {q.RecipientType}
                  </div>
                </td>
                <td className="py-2.5 font-semibold">{q.Channel}</td>
                <td className="py-2.5">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusBadgeClass(
                      q.Status
                    )}`}
                  >
                    {q.Status}
                  </span>
                </td>
                <td className="max-w-xs truncate py-2.5 text-stone-600">
                  {q.MessageBody}
                </td>
                <td className="py-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      onClick={() => inspectLogs(q.Id)}
                      className="rounded border border-stone-200 px-2 py-0.5 text-[10px] text-stone-700 hover:bg-stone-50"
                    >
                      Logs
                    </button>
                    {q.Status === "AMBIGUOUS" && (
                      <>
                        <button
                          onClick={() => handleReconcileAmbiguous(q.Id, "MARK_SENT")}
                          className="rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white"
                        >
                          Confirm Sent
                        </button>
                        <button
                          onClick={() => handleReconcileAmbiguous(q.Id, "REQUEUE")}
                          className="rounded bg-amber-600 px-2 py-0.5 text-[10px] font-semibold text-white"
                        >
                          Re-Queue
                        </button>
                      </>
                    )}
                    {q.LastErrorMessage && q.Status !== "AMBIGUOUS" && (
                      <span className="text-[11px] text-red-600">
                        {q.LastErrorMessage}
                      </span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {queueItems.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-stone-400">
                  No queue jobs match the selected filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* =========================================================================
   3. CONSENT & OPT-OUT PREFERENCES TAB
========================================================================= */
export function ConsentPreferencesTab() {
  const [searchQuery, setSearchQuery] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
  const [prefs, setPrefs] = useState<any>({
    STUDENT: {
      SMSConsent: true,
      WhatsAppConsent: true,
      TransactionalConsent: true,
      PromotionalConsent: true,
      FeeReminderConsent: true,
      OptOutStatus: false,
      OptOutReason: "",
    },
    PARENT: {
      SMSConsent: true,
      WhatsAppConsent: true,
      TransactionalConsent: true,
      PromotionalConsent: true,
      FeeReminderConsent: true,
      OptOutStatus: false,
      OptOutReason: "",
    },
  });
  const [savingRole, setSavingRole] = useState<string | null>(null);

  const searchStudents = async () => {
    if (!searchQuery.trim()) return;
    const res = await commFetch(
      `recipients/search?search=${encodeURIComponent(searchQuery.trim())}`
    );
    setResults(res.students || []);
  };

  const selectStudent = async (st: any) => {
    setSelectedStudent(st);
    setResults([]);
    const history = await commFetch(`history/student/${st.StudentId}`);
    const nextPrefs: any = { ...prefs };
    for (const p of history.preferences || []) {
      nextPrefs[p.RecipientType] = { ...nextPrefs[p.RecipientType], ...p };
    }
    setPrefs(nextPrefs);
  };

  const saveRolePreference = async (role: "STUDENT" | "PARENT") => {
    if (!selectedStudent) return;
    const phone =
      role === "STUDENT"
        ? selectedStudent.ContactNo
        : selectedStudent.FathersMobileNo || selectedStudent.MothersMobileNo;

    if (!phone) {
      alert(`No ${role.toLowerCase()} phone number recorded on student profile.`);
      return;
    }

    setSavingRole(role);
    try {
      const p = prefs[role];
      await commFetch("preferences", {
        method: "POST",
        body: JSON.stringify({
          studentId: selectedStudent.StudentId,
          recipientType: role,
          phoneNumber: phone,
          smsConsent: Boolean(p.SMSConsent),
          whatsAppConsent: Boolean(p.WhatsAppConsent),
          transactionalConsent: Boolean(p.TransactionalConsent),
          promotionalConsent: Boolean(p.PromotionalConsent),
          feeReminderConsent: Boolean(p.FeeReminderConsent),
          optOutStatus: Boolean(p.OptOutStatus),
          optOutReason: p.OptOutReason || "",
        }),
      });
    } catch (err: any) {
      alert(err?.message || "Failed to save consent preferences");
    } finally {
      setSavingRole(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <h2 className="flex items-center gap-2 text-base font-semibold text-stone-900">
          <UserCheck size={18} className="text-amber-700" />
          Student &amp; Guardian Channel Consent / Do-Not-Disturb Manager
        </h2>
        <p className="mt-0.5 text-xs text-stone-500">
          Opt-out settings are enforced across Bulk Messaging, Monthly Fee Reminders, Festival Campaigns, and Automatic Fallbacks.
        </p>

        <div className="mt-4 flex gap-2">
          <div className="relative flex-1">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-2.5 text-stone-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && searchStudents()}
              placeholder="Search student by name, CITN reg no, or phone..."
              className="w-full rounded-xl border border-stone-200 py-2 pl-9 pr-3 text-sm"
            />
          </div>
          <button
            onClick={searchStudents}
            className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white"
          >
            Find Student
          </button>
        </div>

        {results.length > 0 && (
          <div className="mt-3 divide-y divide-stone-100 rounded-xl border border-stone-200">
            {results.map((r) => (
              <button
                key={r.StudentId}
                onClick={() => selectStudent(r)}
                className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs hover:bg-stone-50"
              >
                <span className="font-semibold text-stone-900">
                  {r.StudentFirstName} {r.StudentLastName || ""} ({r.RegistrationNumber})
                </span>
                <span className="text-stone-500">
                  Student: {r.ContactNo || "—"} | Parent: {r.FathersMobileNo || "—"}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {selectedStudent && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {(["STUDENT", "PARENT"] as const).map((role) => {
            const p = prefs[role];
            const updateField = (key: string, val: any) =>
              setPrefs({
                ...prefs,
                [role]: { ...p, [key]: val },
              });

            return (
              <div
                key={role}
                className="space-y-3 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-stone-900">
                      {role} Consent — {selectedStudent.StudentFirstName}
                    </h3>
                    <p className="text-xs text-stone-500">
                      Phone:{" "}
                      {role === "STUDENT"
                        ? selectedStudent.ContactNo || "Missing"
                        : selectedStudent.FathersMobileNo ||
                          selectedStudent.MothersMobileNo ||
                          "Missing"}
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
                    <input
                      type="checkbox"
                      checked={Boolean(p.OptOutStatus)}
                      onChange={(e) =>
                        updateField("OptOutStatus", e.target.checked)
                      }
                    />
                    Global DND / Opt-Out All
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  {[
                    ["WhatsAppConsent", "Allow WhatsApp Channel"],
                    ["SMSConsent", "Allow SMS Channel"],
                    ["TransactionalConsent", "Registration & Academic"],
                    ["FeeReminderConsent", "Monthly Fee Reminders"],
                    ["PromotionalConsent", "Festivals & Promotional"],
                  ].map(([field, label]) => (
                    <label
                      key={field}
                      className="flex cursor-pointer items-center gap-2 rounded-xl border border-stone-100 bg-stone-50/70 p-2.5"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(p[field])}
                        onChange={(e) => updateField(field, e.target.checked)}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700">
                    Opt-Out / Audit Note
                  </label>
                  <input
                    type="text"
                    value={p.OptOutReason || ""}
                    onChange={(e) => updateField("OptOutReason", e.target.value)}
                    placeholder="Optional reason requested by student/parent"
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                  />
                </div>

                <button
                  onClick={() => saveRolePreference(role)}
                  disabled={savingRole === role}
                  className="w-full rounded-xl bg-stone-900 py-2 text-xs font-semibold text-white hover:bg-stone-800"
                >
                  {savingRole === role
                    ? "Saving Consent..."
                    : `Save ${role} Preferences`}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* =========================================================================
   4. GATEWAY, RATE-LIMIT & FALLBACK SETTINGS TAB
========================================================================= */
export function GatewaySettingsTab({ onSaved }: { onSaved: () => void }) {
  const [settings, setSettings] = useState<any | null>(null);
  const [envSummary, setEnvSummary] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    commFetch("settings")
      .then((res) => {
        setSettings(res.settings || {});
        setEnvSummary(res.gatewayEnvSummary || {});
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setSavedBanner(false);
    try {
      const res = await commFetch("settings", {
        method: "PUT",
        body: JSON.stringify(settings),
      });
      setSettings(res.settings);
      setSavedBanner(true);
      onSaved();
    } catch (err: any) {
      alert(err?.message || "Failed to update settings");
    } finally {
      setSaving(false);
    }
  };

  if (!settings) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-400">
        Loading system gateway &amp; pacing settings...
      </div>
    );
  }

  const updateSection = (section: string, key: string, val: any) => {
    setSettings((prev: any) => ({
      ...prev,
      [section]: {
        ...(prev?.[section] || {}),
        [key]: val,
      },
    }));
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-stone-900">
              OpenWA Self-Hosted WhatsApp Rate Controller
            </h3>
            <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-medium text-stone-600">
              {envSummary?.openwaConfigured ? "Env Configured" : "Set OPENWA_BASE_URL"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-semibold text-stone-700">Batch Size</label>
              <input
                type="number"
                value={settings.whatsappRateLimit?.batchSize ?? 5}
                onChange={(e) =>
                  updateSection("whatsappRateLimit", "batchSize", Number(e.target.value))
                }
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold text-stone-700">Inter-Message Delay (sec)</label>
              <input
                type="number"
                value={settings.whatsappRateLimit?.interMessageDelaySec ?? 15}
                onChange={(e) =>
                  updateSection(
                    "whatsappRateLimit",
                    "interMessageDelaySec",
                    Number(e.target.value)
                  )
                }
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold text-stone-700">Batch Cooldown (sec)</label>
              <input
                type="number"
                value={settings.whatsappRateLimit?.batchBreakSec ?? 60}
                onChange={(e) =>
                  updateSection(
                    "whatsappRateLimit",
                    "batchBreakSec",
                    Number(e.target.value)
                  )
                }
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold text-stone-700">Max Campaign Size</label>
              <input
                type="number"
                value={settings.whatsappRateLimit?.maxCampaignSize ?? 1000}
                onChange={(e) =>
                  updateSection(
                    "whatsappRateLimit",
                    "maxCampaignSize",
                    Number(e.target.value)
                  )
                }
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
              />
            </div>
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-stone-900">
              TextBee Android SIM SMS Rate Controller
            </h3>
            <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-medium text-stone-600">
              {envSummary?.textbeeConfigured ? "Env Configured" : "Set TEXTBEE_API_KEY"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-semibold text-stone-700">Batch Size</label>
              <input
                type="number"
                value={settings.smsRateLimit?.batchSize ?? 20}
                onChange={(e) =>
                  updateSection("smsRateLimit", "batchSize", Number(e.target.value))
                }
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold text-stone-700">Inter-Message Delay (sec)</label>
              <input
                type="number"
                value={settings.smsRateLimit?.interMessageDelaySec ?? 3}
                onChange={(e) =>
                  updateSection(
                    "smsRateLimit",
                    "interMessageDelaySec",
                    Number(e.target.value)
                  )
                }
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold text-stone-700">Batch Cooldown (sec)</label>
              <input
                type="number"
                value={settings.smsRateLimit?.batchBreakSec ?? 15}
                onChange={(e) =>
                  updateSection(
                    "smsRateLimit",
                    "batchBreakSec",
                    Number(e.target.value)
                  )
                }
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold text-stone-700">Max Campaign Size</label>
              <input
                type="number"
                value={settings.smsRateLimit?.maxCampaignSize ?? 2500}
                onChange={(e) =>
                  updateSection(
                    "smsRateLimit",
                    "maxCampaignSize",
                    Number(e.target.value)
                  )
                }
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <h3 className="flex items-center gap-2 text-base font-semibold text-stone-900">
          <ShieldAlert size={16} className="text-amber-700" />
          Registration Triggers, Fee Reminder Protection &amp; Automatic Fallback Rules
        </h3>

        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["registrationAutomation", "enabled", "Auto-Send on New Registration"],
            ["registrationAutomation", "sendStudentWhatsApp", "Registration: Student WhatsApp"],
            ["registrationAutomation", "sendStudentSMS", "Registration: Student SMS"],
            ["registrationAutomation", "sendParentWhatsApp", "Registration: Parent WhatsApp"],
            ["registrationAutomation", "sendParentSMS", "Registration: Parent SMS"],
            ["fallbackMatrix", "enableSmsFallbackOnWhatsAppFailure", "Fallback: WhatsApp → SMS"],
            ["fallbackMatrix", "enableWhatsAppFallbackOnSmsFailure", "Fallback: SMS → WhatsApp"],
            ["feeAutomation", "requireAdminApproval", "Require Admin Approval for Fee Runs"],
          ].map(([sec, key, label]) => (
            <label
              key={`${sec}.${key}`}
              className="flex cursor-pointer items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 p-3 font-medium text-stone-800"
            >
              <input
                type="checkbox"
                checked={Boolean(settings?.[sec]?.[key])}
                onChange={(e) => updateSection(sec, key, e.target.checked)}
              />
              {label}
            </label>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 pt-2 text-xs sm:grid-cols-4">
          <div>
            <label className="font-semibold text-stone-700">
              New Admission Grace Days
            </label>
            <input
              type="number"
              value={settings.feeAutomation?.newEnrollmentGraceDays ?? 15}
              onChange={(e) =>
                updateSection(
                  "feeAutomation",
                  "newEnrollmentGraceDays",
                  Number(e.target.value)
                )
              }
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold text-stone-700">
              Inactivity Review Days
            </label>
            <input
              type="number"
              value={settings.feeAutomation?.inactivityReviewDays ?? 60}
              onChange={(e) =>
                updateSection(
                  "feeAutomation",
                  "inactivityReviewDays",
                  Number(e.target.value)
                )
              }
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold text-stone-700">
              Institute Sender Name
            </label>
            <input
              type="text"
              value={settings.general?.instituteName ?? ""}
              onChange={(e) =>
                updateSection("general", "instituteName", e.target.value)
              }
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold text-stone-700">
              Institute Helpdesk Phone
            </label>
            <input
              type="text"
              value={settings.general?.adminContact ?? ""}
              onChange={(e) =>
                updateSection("general", "adminContact", e.target.value)
              }
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
            />
          </div>
        </div>

        {savedBanner && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
            <CheckCircle2 size={15} /> Settings updated &amp; recorded in CommunicationAuditLogs.
          </div>
        )}

        <div className="flex justify-end border-t border-stone-100 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-stone-800"
          >
            <RotateCcw size={14} className={saving ? "animate-spin" : "hidden"} />
            <Save size={15} className={saving ? "hidden" : ""} />
            {saving ? "Saving Configuration..." : "Save Communication Settings"}
          </button>
        </div>
      </div>
    </form>
  );
}
