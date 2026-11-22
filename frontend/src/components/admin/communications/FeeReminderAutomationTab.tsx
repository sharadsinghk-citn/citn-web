"use client";

import { useState, useEffect } from "react";
import {
  IndianRupee,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Send,
  RefreshCw,
  CheckSquare,
} from "lucide-react";
import { commFetch, formatCurrency, formatDateTime, statusBadgeClass } from "./api";

interface FeeReminderAutomationTabProps {
  onCampaignCreated: (campaignId: number) => void;
}

export default function FeeReminderAutomationTab({
  onCampaignCreated,
}: FeeReminderAutomationTabProps) {
  const [analysis, setAnalysis] = useState<any | null>(null);
  const [runs, setRuns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState<"eligible" | "review" | "excluded" | "history">(
    "eligible"
  );

  const [excludedStudentIds, setExcludedStudentIds] = useState<number[]>([]);
  const [approvedReviewIds, setApprovedReviewIds] = useState<number[]>([]);

  const [recipientMode, setRecipientMode] = useState<"STUDENT" | "PARENT" | "BOTH">(
    "BOTH"
  );
  const [channelMode, setChannelMode] = useState<"BOTH" | "WHATSAPP" | "SMS">("BOTH");
  const [approveImmediately, setApproveImmediately] = useState(false);

  const [creatingRun, setCreatingRun] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [analysisRes, runsRes] = await Promise.all([
        commFetch("fee-reminders/analyze", {
          method: "POST",
          body: JSON.stringify({
            excludedStudentIds,
            approvedReviewStudentIds: approvedReviewIds,
          }),
        }),
        commFetch("fee-reminders/runs"),
      ]);
      setAnalysis(analysisRes);
      setRuns(Array.isArray(runsRes) ? runsRes : runsRes.runs || []);
    } catch (e: any) {
      setFeedback({
        type: "error",
        text: e?.message || "Failed to load fee reminder audit",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleExclude = (studentId: number) => {
    setExcludedStudentIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    );
  };

  const toggleApproveReview = (studentId: number) => {
    setApprovedReviewIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    );
  };

  const handleCreateRun = async () => {
    setCreatingRun(true);
    setFeedback(null);
    try {
      const res = await commFetch("fee-reminders/runs", {
        method: "POST",
        body: JSON.stringify({
          recipientMode,
          channelMode,
          excludedStudentIds,
          approvedReviewStudentIds: approvedReviewIds,
          approveAndExecuteNow: approveImmediately,
          skipLiveGatewayGate: true,
        }),
      });
      setFeedback({
        type: "success",
        text: approveImmediately
          ? `Fee reminder run #${res.runId} approved and queued (${res.queuedJobs || 0} jobs).`
          : `Fee reminder run #${res.runId} staged in PENDING_APPROVAL state for safety review.`,
      });
      await loadData();
      if (approveImmediately && res.campaign?.Id) {
        onCampaignCreated(res.campaign.Id);
      }
    } catch (err: any) {
      setFeedback({
        type: "error",
        text: err?.message || "Failed to create fee reminder run",
      });
    } finally {
      setCreatingRun(false);
    }
  };

  const handleApproveCampaign = async (campaignId: number) => {
    try {
      await commFetch(`campaigns/${campaignId}/control`, {
        method: "POST",
        body: JSON.stringify({ action: "APPROVE" }),
      });
      await loadData();
      onCampaignCreated(campaignId);
    } catch (err: any) {
      alert(err?.message || "Approval failed");
    }
  };

  const eligible = analysis?.eligible || [];
  const needsReview = analysis?.needsReview || [];
  const excluded = analysis?.excluded || [];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-amber-950">
              <IndianRupee size={18} />
              Smart Fee Pending Detection &amp; Monthly Reminder Automation
            </h2>
            <p className="mt-1 text-xs text-amber-900/80">
              Strict Ledger Protection: Students without assigned fee schedules, newly admitted within the grace period,
              withdrawn/dropped, completed, or opted-out are automatically excluded or routed to{" "}
              <strong>Needs Admin Review</strong>. Live balance is re-verified immediately before each message sends.
            </p>
          </div>
          <button
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            Re-Audit Fee Ledger
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-stone-500">Total Audited Students</p>
          <p className="mt-1 text-2xl font-bold text-stone-900">
            {analysis?.totalEvaluated || 0}
          </p>
          <p className="text-[11px] text-stone-400">
            Period: {analysis?.billingPeriod || "Current"}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
          <p className="text-xs font-medium text-emerald-800">Verified Eligible</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {Math.max(0, (analysis?.totalEligible || 0) - excludedStudentIds.length) +
              approvedReviewIds.length}
          </p>
          <p className="text-[11px] text-emerald-700/80">
            Total Verified Due: {formatCurrency(analysis?.totalPendingAmount || 0)}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
          <p className="text-xs font-medium text-amber-800">Needs Manual Review</p>
          <p className="mt-1 text-2xl font-bold text-amber-800">
            {analysis?.totalNeedsReview || 0}
          </p>
          <p className="text-[11px] text-amber-700">
            {approvedReviewIds.length} manually included
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4 shadow-sm">
          <p className="text-xs text-stone-500">Auto-Protected / Excluded</p>
          <p className="mt-1 text-2xl font-bold text-stone-700">
            {(analysis?.totalExcluded || 0) + excludedStudentIds.length}
          </p>
          <p className="text-[11px] text-stone-500">
            Paid, grace period, withdrawn, or opted-out
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Recipient Target
            </label>
            <select
              value={recipientMode}
              onChange={(e) => setRecipientMode(e.target.value as any)}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
            >
              <option value="BOTH">Both Student &amp; Parent (Recommended)</option>
              <option value="PARENT">Parent / Guardian Only</option>
              <option value="STUDENT">Student Only</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Channel Selection
            </label>
            <select
              value={channelMode}
              onChange={(e) => setChannelMode(e.target.value as any)}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
            >
              <option value="BOTH">WhatsApp + Concise SMS</option>
              <option value="WHATSAPP">WhatsApp Only</option>
              <option value="SMS">SMS Only</option>
            </select>
          </div>
          <div>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-xs font-medium text-stone-800">
              <input
                type="checkbox"
                checked={approveImmediately}
                onChange={(e) => setApproveImmediately(e.target.checked)}
                className="rounded border-stone-300"
              />
              Approve &amp; Queue Immediately
            </label>
          </div>
          <button
            type="button"
            onClick={handleCreateRun}
            disabled={creatingRun || loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-stone-800 disabled:opacity-50"
          >
            <Send size={15} />
            {creatingRun
              ? "Generating Run..."
              : approveImmediately
              ? "Approve & Queue Reminders"
              : "Stage Run for Approval"}
          </button>
        </div>

        {feedback && (
          <div
            className={`mt-4 rounded-xl border p-3 text-xs ${
              feedback.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap gap-2 border-b border-stone-100 pb-3">
          <button
            onClick={() => setSubTab("eligible")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
              subTab === "eligible"
                ? "bg-stone-900 text-white"
                : "bg-stone-100 text-stone-700"
            }`}
          >
            Verified Eligible ({eligible.length})
          </button>
          <button
            onClick={() => setSubTab("review")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
              subTab === "review"
                ? "bg-amber-700 text-white"
                : "bg-amber-50 text-amber-900"
            }`}
          >
            Needs Admin Review ({needsReview.length})
          </button>
          <button
            onClick={() => setSubTab("excluded")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
              subTab === "excluded"
                ? "bg-stone-900 text-white"
                : "bg-stone-100 text-stone-700"
            }`}
          >
            Protected / Excluded ({excluded.length})
          </button>
          <button
            onClick={() => setSubTab("history")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
              subTab === "history"
                ? "bg-stone-900 text-white"
                : "bg-stone-100 text-stone-700"
            }`}
          >
            Monthly Run History ({runs.length})
          </button>
        </div>

        <div className="mt-4 overflow-x-auto">
          {subTab === "eligible" && (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-stone-100 uppercase text-stone-400">
                  <th className="pb-2">Include</th>
                  <th className="pb-2">Student</th>
                  <th className="pb-2">Course</th>
                  <th className="pb-2">Pending Amount</th>
                  <th className="pb-2">Phones</th>
                  <th className="pb-2">Due Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {eligible.map((item: any) => {
                  const isExcluded = excludedStudentIds.includes(item.studentId);
                  return (
                    <tr key={item.studentId} className={isExcluded ? "opacity-50" : ""}>
                      <td className="py-2.5">
                        <input
                          type="checkbox"
                          checked={!isExcluded}
                          onChange={() => toggleExclude(item.studentId)}
                        />
                      </td>
                      <td className="py-2.5 font-medium text-stone-900">
                        {item.studentName}{" "}
                        <span className="font-mono text-[11px] text-amber-800">
                          ({item.registrationNumber})
                        </span>
                      </td>
                      <td className="py-2.5 text-stone-600">{item.courseName || "—"}</td>
                      <td className="py-2.5 font-bold text-red-600">
                        {formatCurrency(item.pendingAmount)}
                      </td>
                      <td className="py-2.5 text-stone-600">
                        S: {item.studentPhone || "—"} | P: {item.parentPhone || "—"}
                      </td>
                      <td className="py-2.5 text-stone-500">{item.dueDate || "—"}</td>
                    </tr>
                  );
                })}
                {eligible.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-stone-400">
                      No verified fee-pending students require reminders right now.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}

          {subTab === "review" && (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-stone-100 uppercase text-stone-400">
                  <th className="pb-2">Override</th>
                  <th className="pb-2">Student</th>
                  <th className="pb-2">Classification</th>
                  <th className="pb-2">Pending Ledger</th>
                  <th className="pb-2">Review Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {needsReview.map((item: any) => {
                  const approved = approvedReviewIds.includes(item.studentId);
                  const canOverride = Number(item.pendingAmount || 0) > 0;
                  return (
                    <tr key={item.studentId}>
                      <td className="py-2.5">
                        {canOverride ? (
                          <input
                            type="checkbox"
                            checked={approved}
                            onChange={() => toggleApproveReview(item.studentId)}
                          />
                        ) : (
                          <span className="text-[10px] text-stone-400">No Ledger</span>
                        )}
                      </td>
                      <td className="py-2.5 font-medium text-stone-900">
                        {item.studentName} ({item.registrationNumber})
                      </td>
                      <td className="py-2.5">
                        <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                          {item.classification}
                        </span>
                      </td>
                      <td className="py-2.5 font-semibold text-stone-800">
                        {formatCurrency(item.pendingAmount)}
                      </td>
                      <td className="py-2.5 text-amber-800">
                        <span className="inline-flex items-center gap-1">
                          <ShieldAlert size={13} /> {item.reason}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {needsReview.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-stone-400">
                      Review queue is clean — no ambiguous or inactive student records.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}

          {subTab === "excluded" && (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-stone-100 uppercase text-stone-400">
                  <th className="pb-2">Student</th>
                  <th className="pb-2">Classification</th>
                  <th className="pb-2">Safety Exclusion Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {excluded.map((item: any) => (
                  <tr key={item.studentId}>
                    <td className="py-2.5 font-medium text-stone-800">
                      {item.studentName} ({item.registrationNumber})
                    </td>
                    <td className="py-2.5 text-stone-500">{item.classification}</td>
                    <td className="py-2.5 text-stone-600">
                      <span className="inline-flex items-center gap-1">
                        <XCircle size={12} className="text-stone-400" /> {item.reason}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {subTab === "history" && (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-stone-100 uppercase text-stone-400">
                  <th className="pb-2">Run #</th>
                  <th className="pb-2">Billing Period</th>
                  <th className="pb-2">Eligible / Review / Excluded</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2">Created</th>
                  <th className="pb-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {runs.map((r: any) => (
                  <tr key={r.Id}>
                    <td className="py-2.5 font-mono">#{r.Id}</td>
                    <td className="py-2.5 font-semibold">{r.BillingPeriod}</td>
                    <td className="py-2.5">
                      {r.TotalEligible} / {r.TotalNeedsReview} / {r.TotalExcluded}
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusBadgeClass(
                          r.CampaignStatus || r.RunStatus
                        )}`}
                      >
                        {r.CampaignStatus || r.RunStatus}
                      </span>
                    </td>
                    <td className="py-2.5 text-stone-500">
                      {formatDateTime(r.CreatedAt)}
                    </td>
                    <td className="py-2.5 text-right">
                      {r.CampaignId &&
                      (r.CampaignStatus === "READY" || r.RunStatus === "PENDING_APPROVAL") ? (
                        <button
                          onClick={() => handleApproveCampaign(r.CampaignId)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                        >
                          <CheckSquare size={12} /> Approve &amp; Queue
                        </button>
                      ) : r.CampaignId ? (
                        <button
                          onClick={() => onCampaignCreated(r.CampaignId)}
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-[11px] text-stone-700 hover:bg-stone-50"
                        >
                          <CheckCircle2 size={12} /> Monitor
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
