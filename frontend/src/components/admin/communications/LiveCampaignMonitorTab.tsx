"use client";

import { useState, useEffect } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Ban,
  Download,
  RefreshCw,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { commFetch, formatDateTime, getAuthHeaders, statusBadgeClass } from "./api";

interface LiveCampaignMonitorTabProps {
  selectedCampaignId: number | null;
  onSelectCampaign: (campaignId: number) => void;
}

export default function LiveCampaignMonitorTab({
  selectedCampaignId,
  onSelectCampaign,
}: LiveCampaignMonitorTabProps) {
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [liveDetails, setLiveDetails] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [controlling, setControlling] = useState(false);

  const loadCampaigns = async () => {
    try {
      const res = await commFetch("campaigns?pageSize=50");
      const list = res.campaigns || [];
      setCampaigns(list);
      if (!selectedCampaignId && list.length > 0) {
        onSelectCampaign(list[0].Id);
      }
    } catch {
      // ignore transient error
    } finally {
      setLoading(false);
    }
  };

  const loadSelectedDetails = async (id: number) => {
    try {
      const res = await commFetch(`campaigns/${id}`);
      setLiveDetails(res);
    } catch {
      setLiveDetails(null);
    }
  };

  useEffect(() => {
    loadCampaigns();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedCampaignId) return;
    loadSelectedDetails(selectedCampaignId);

    const interval = setInterval(() => {
      loadCampaigns();
      loadSelectedDetails(selectedCampaignId);
    }, 4500);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCampaignId]);

  const handleControl = async (
    action: "START" | "APPROVE" | "PAUSE" | "RESUME" | "CANCEL" | "RETRY_FAILED"
  ) => {
    if (!selectedCampaignId) return;
    if (
      action === "CANCEL" &&
      !window.confirm("Cancel all remaining queued jobs for this campaign?")
    ) {
      return;
    }

    setControlling(true);
    try {
      await commFetch(`campaigns/${selectedCampaignId}/control`, {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      await loadCampaigns();
      await loadSelectedDetails(selectedCampaignId);
    } catch (err: any) {
      alert(err?.message || `Action ${action} failed`);
    } finally {
      setControlling(false);
    }
  };

  const handleExportCsv = async () => {
    if (!selectedCampaignId) return;
    try {
      const res = await fetch(
        `/api/admin/communication/campaigns/${selectedCampaignId}/export`,
        {
          headers: getAuthHeaders(),
        }
      );
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `citn_campaign_${selectedCampaignId}_report.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert("CSV export failed");
    }
  };

  const activeCampaign = liveDetails?.campaign;
  const timing = liveDetails?.timing;
  const counts = liveDetails?.metrics || {};
  const jobs = liveDetails?.jobs || [];

  const totalJobs = Number(counts.totalJobs || activeCampaign?.TotalJobs || 0);
  const sentJobs = Number(counts.sentAccepted || 0);
  const failedJobs = Number(counts.failed || 0) + Number(counts.ambiguous || 0);
  const skippedJobs = Number(counts.cancelled || 0) + Number(counts.reconciledSkipped || 0);
  const completedJobs = sentJobs + failedJobs + skippedJobs;
  const pct =
    counts.progressPercent ??
    (totalJobs > 0 ? Math.min(100, Math.round((completedJobs / totalJobs) * 100)) : 0);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm lg:col-span-4">
        <div className="flex items-center justify-between border-b border-stone-100 pb-3">
          <h2 className="text-sm font-semibold text-stone-900">
            All Campaigns ({campaigns.length})
          </h2>
          <button
            onClick={loadCampaigns}
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
          >
            <RefreshCw size={14} />
          </button>
        </div>

        <div className="mt-3 max-h-[620px] space-y-2 overflow-y-auto pr-1">
          {loading ? (
            <p className="py-8 text-center text-xs text-stone-400">
              Loading campaigns...
            </p>
          ) : campaigns.length === 0 ? (
            <p className="py-8 text-center text-xs text-stone-400">
              No campaigns created yet.
            </p>
          ) : (
            campaigns.map((c) => {
              const selected = c.Id === selectedCampaignId;
              return (
                <button
                  key={c.Id}
                  onClick={() => onSelectCampaign(c.Id)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    selected
                      ? "border-amber-600 bg-amber-50/60"
                      : "border-stone-100 bg-stone-50/40 hover:bg-stone-50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="line-clamp-1 text-xs font-semibold text-stone-900">
                      {c.CampaignName}
                    </p>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusBadgeClass(
                        c.Status
                      )}`}
                    >
                      {c.Status}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-stone-500">
                    <span>#{c.Id} • {c.CampaignType}</span>
                    <span>
                      {c.SentCount || 0}/{c.TotalJobs || 0} sent
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="space-y-6 lg:col-span-8">
        {!activeCampaign ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center text-sm text-stone-400 shadow-sm">
            Select a campaign on the left to inspect real-time delivery telemetry and controls.
          </div>
        ) : (
          <div className="space-y-5 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-stone-900">
                    {activeCampaign.CampaignName}
                  </h2>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(
                      activeCampaign.Status
                    )}`}
                  >
                    {activeCampaign.Status}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-stone-500">
                  Campaign #{activeCampaign.Id} • {activeCampaign.CampaignType} • Mode:{" "}
                  {activeCampaign.ChannelMode} • Created{" "}
                  {formatDateTime(activeCampaign.CreatedAt)}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {["DRAFT", "READY", "SCHEDULED"].includes(activeCampaign.Status) && (
                  <button
                    disabled={controlling}
                    onClick={() => handleControl("START")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <Play size={13} /> Start / Approve
                  </button>
                )}

                {["RUNNING", "QUEUED", "DEGRADED"].includes(activeCampaign.Status) && (
                  <button
                    disabled={controlling}
                    onClick={() => handleControl("PAUSE")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                  >
                    <Pause size={13} /> Pause
                  </button>
                )}

                {activeCampaign.Status === "PAUSED" && (
                  <button
                    disabled={controlling}
                    onClick={() => handleControl("RESUME")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <Play size={13} /> Resume
                  </button>
                )}

                {failedJobs > 0 && (
                  <button
                    disabled={controlling}
                    onClick={() => handleControl("RETRY_FAILED")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    <RotateCcw size={13} /> Retry Failed
                  </button>
                )}

                {!["COMPLETED", "CANCELLED"].includes(activeCampaign.Status) && (
                  <button
                    disabled={controlling}
                    onClick={() => handleControl("CANCEL")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <Ban size={13} /> Cancel Remaining
                  </button>
                )}

                <button
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                >
                  <Download size={13} /> Export CSV
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-stone-100 bg-stone-50 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-stone-700">
                <span>
                  Progress: {completedJobs} / {totalJobs} jobs ({pct}%)
                </span>
                <span className="inline-flex items-center gap-1 text-amber-800">
                  <Clock size={13} />
                  Remaining ETA:{" "}
                  {timing?.formattedRemainingDuration || "Complete"}
                </span>
              </div>
              <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-stone-200">
                <div
                  className="h-full bg-emerald-600 transition-all duration-500"
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 text-center text-xs sm:grid-cols-5">
                <div className="rounded-lg border border-stone-200 bg-white p-2">
                  <p className="text-stone-400">Sent/Accepted</p>
                  <p className="font-bold text-emerald-700">{sentJobs}</p>
                </div>
                <div className="rounded-lg border border-stone-200 bg-white p-2">
                  <p className="text-stone-400">Pending</p>
                  <p className="font-bold text-amber-700">
                    {Number(counts.pending || 0) + Number(counts.retrying || 0)}
                  </p>
                </div>
                <div className="rounded-lg border border-stone-200 bg-white p-2">
                  <p className="text-stone-400">Failed</p>
                  <p className="font-bold text-red-600">{failedJobs}</p>
                </div>
                <div className="rounded-lg border border-stone-200 bg-white p-2">
                  <p className="text-stone-400">Skipped/Cancelled</p>
                  <p className="font-bold text-stone-600">{skippedJobs}</p>
                </div>
                <div className="rounded-lg border border-stone-200 bg-white p-2">
                  <p className="text-stone-400">Fallbacks</p>
                  <p className="font-bold text-blue-700">
                    {counts.fallbackTriggered || 0}
                  </p>
                </div>
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
                Recipient Job Queue ({jobs.length} rows)
              </h3>
              <div className="max-h-96 overflow-y-auto rounded-xl border border-stone-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-stone-50 text-stone-500">
                    <tr>
                      <th className="px-3 py-2">Recipient</th>
                      <th className="px-3 py-2">Channel</th>
                      <th className="px-3 py-2">Phone</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Attempts</th>
                      <th className="px-3 py-2">Detail / Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {jobs.map((j: any) => (
                      <tr key={j.Id} className="hover:bg-stone-50/70">
                        <td className="px-3 py-2 font-medium text-stone-900">
                          <div>{j.RecipientName}</div>
                          <div className="text-[10px] text-stone-400">
                            {j.RecipientType}
                            {j.IsFallback ? " • Fallback" : ""}
                          </div>
                        </td>
                        <td className="px-3 py-2 font-semibold">{j.Channel}</td>
                        <td className="px-3 py-2 font-mono text-[11px]">
                          {j.RecipientPhone}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusBadgeClass(
                              j.Status
                            )}`}
                          >
                            {(j.Status === "ACCEPTED" || j.Status === "DELIVERED") && (
                              <CheckCircle2 size={10} />
                            )}
                            {j.Status}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          {j.RetryCount}/{j.MaxRetries}
                        </td>
                        <td className="px-3 py-2 text-[11px] text-stone-500">
                          {j.LastErrorMessage
                            ? j.LastErrorMessage
                            : formatDateTime(j.SentAt || j.CreatedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
