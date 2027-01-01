"use client";

import { useState } from "react";
import {
  Activity,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RefreshCw,
  Send,
  Users,
  IndianRupee,
  Clock,
  Server,
  Smartphone,
  MessageCircle,
  Database,
  Cpu,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import StatsCard from "@/components/admin/StatsCard";
import OpenWaGatewayPanel from "./OpenWaGatewayPanel";
import {
  commFetch,
  CommTabKey,
  formatDateTime,
  statusBadgeClass,
} from "./api";

interface OverviewHealthTabProps {
  overview: any;
  loading: boolean;
  onRefresh: () => void;
  onNavigateTab: (tab: CommTabKey) => void;
  onInspectCampaign: (campaignId: number) => void;
}

const COMPONENT_META: Record<
  string,
  { label: string; description: string; icon: any }
> = {
  SQL_SERVER: {
    label: "SQL Server 2025",
    description: "Database pool, schema & transactional queue",
    icon: Database,
  },
  OPENWA: {
    label: "OpenWA WhatsApp Gateway",
    description: "Self-hosted wa-automate-nodejs session",
    icon: MessageCircle,
  },
  TEXTBEE: {
    label: "TextBee SMS Gateway",
    description: "Self-hosted Android SIM SMS bridge",
    icon: Smartphone,
  },
  WORKER: {
    label: "Notification Queue Worker",
    description: "Standalone persistent Node.js background process",
    icon: Cpu,
  },
  INTERNAL_API: {
    label: "Internal Communication API",
    description: "Express BFF & scheduling readiness",
    icon: Clock,
  },
};

export default function OverviewHealthTab({
  overview,
  loading,
  onRefresh,
  onNavigateTab,
  onInspectCampaign,
}: OverviewHealthTabProps) {
  const [probing, setProbing] = useState(false);

  const handleForceHealthCheck = async () => {
    setProbing(true);
    try {
      await commFetch("health/check", { method: "POST" });
      await onRefresh();
    } catch {
      await onRefresh();
    } finally {
      setProbing(false);
    }
  };

  const stats = overview?.stats || {};
  const health = overview?.health || { overallHealthy: false, components: {} };
  const recentCampaigns = overview?.recentCampaigns || [];

  const deliveredTotal = Number(stats.sentAccepted || 0);
  const pendingTotal = Number(stats.pending || 0) + Number(stats.retrying || 0);
  const failedTotal = Number(stats.failed || 0);
  const ambiguousTotal = Number(stats.ambiguous || 0);
  const overallLabel = health.overallHealthy
    ? "CONNECTED"
    : health.components?.SQL_SERVER?.status === "CONNECTED"
    ? "DEGRADED"
    : "DISCONNECTED";

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          title="Sent & Accepted"
          value={deliveredTotal}
          icon={CheckCircle2}
          color="green"
          subtitle={`WA: ${stats.whatsappSent || 0} • SMS: ${stats.smsSent || 0}`}
        />
        <StatsCard
          title="Active Smart Queue"
          value={pendingTotal}
          icon={Clock}
          color="orange"
          subtitle={`${stats.activeCampaigns || 0} active campaign(s)`}
        />
        <StatsCard
          title="Failed / Ambiguous"
          value={failedTotal + ambiguousTotal}
          icon={AlertTriangle}
          color="red"
          subtitle={`${ambiguousTotal} awaiting verification`}
        />
        <StatsCard
          title="Platform Health"
          value={overallLabel}
          icon={ShieldCheck}
          color={
            overallLabel === "CONNECTED"
              ? "green"
              : overallLabel === "DEGRADED"
              ? "orange"
              : "red"
          }
          subtitle="Live 5-component telemetry"
        />
      </div>

      {/* Quick Launch Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <button
          onClick={() => onNavigateTab("individual")}
          className="group flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 text-left shadow-sm transition hover:border-amber-300 hover:shadow"
        >
          <div className="flex items-center justify-between">
            <span className="rounded-xl bg-amber-50 p-2.5 text-amber-800">
              <Send size={18} />
            </span>
            <ArrowRight
              size={16}
              className="text-stone-400 transition group-hover:translate-x-0.5 group-hover:text-amber-700"
            />
          </div>
          <div className="mt-3">
            <p className="font-semibold text-stone-900">Individual Message</p>
            <p className="mt-0.5 text-xs text-stone-500">
              Message a student, parent, or custom mobile number
            </p>
          </div>
        </button>

        <button
          onClick={() => onNavigateTab("bulk")}
          className="group flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 text-left shadow-sm transition hover:border-amber-300 hover:shadow"
        >
          <div className="flex items-center justify-between">
            <span className="rounded-xl bg-blue-50 p-2.5 text-blue-700">
              <Users size={18} />
            </span>
            <ArrowRight
              size={16}
              className="text-stone-400 transition group-hover:translate-x-0.5 group-hover:text-blue-700"
            />
          </div>
          <div className="mt-3">
            <p className="font-semibold text-stone-900">Bulk Messaging Center</p>
            <p className="mt-0.5 text-xs text-stone-500">
              9-step audience filter, preview &amp; preflight wizard
            </p>
          </div>
        </button>

        <button
          onClick={() => onNavigateTab("fee-reminders")}
          className="group flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 text-left shadow-sm transition hover:border-emerald-300 hover:shadow"
        >
          <div className="flex items-center justify-between">
            <span className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700">
              <IndianRupee size={18} />
            </span>
            <ArrowRight
              size={16}
              className="text-stone-400 transition group-hover:translate-x-0.5 group-hover:text-emerald-700"
            />
          </div>
          <div className="mt-3">
            <p className="font-semibold text-stone-900">Smart Fee Reminders</p>
            <p className="mt-0.5 text-xs text-stone-500">
              Strict ledger audit, review queue &amp; admin approval
            </p>
          </div>
        </button>

        <button
          onClick={() => onNavigateTab("festivals")}
          className="group flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 text-left shadow-sm transition hover:border-purple-300 hover:shadow"
        >
          <div className="flex items-center justify-between">
            <span className="rounded-xl bg-purple-50 p-2.5 text-purple-700">
              <Activity size={18} />
            </span>
            <ArrowRight
              size={16}
              className="text-stone-400 transition group-hover:translate-x-0.5 group-hover:text-purple-700"
            />
          </div>
          <div className="mt-3">
            <p className="font-semibold text-stone-900">Festivals &amp; Academic</p>
            <p className="mt-0.5 text-xs text-stone-500">
              Exam dates, holidays, batches &amp; festival greetings
            </p>
          </div>
        </button>
      </div>

      {/* OpenWA session management (server-side proxy; API key never reaches the browser) */}
      <OpenWaGatewayPanel />

      {/* Connection Health Manager */}
      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-stone-100 pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-stone-900">
              <Server size={18} className="text-amber-700" />
              Connection Health Manager &amp; Circuit Breakers
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              Live preflight verification of SQL Server 2025, OpenWA WhatsApp, TextBee Android SMS, Worker &amp; API
            </p>
          </div>
          <button
            onClick={handleForceHealthCheck}
            disabled={probing || loading}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-50"
          >
            <RefreshCw size={14} className={probing ? "animate-spin" : ""} />
            {probing ? "Probing Gateways..." : "Run Live Health Probe"}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Object.entries(COMPONENT_META).map(([key, meta]) => {
            const comp = health.components?.[key] || {
              status: "UNKNOWN",
              circuitState: "CLOSED",
            };
            const Icon = meta.icon;
            const isOnline = comp.status === "CONNECTED";
            const isDegraded = comp.status === "DEGRADED";

            return (
              <div
                key={key}
                className="flex flex-col justify-between rounded-xl border border-stone-200 bg-stone-50/50 p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`rounded-lg p-2 ${
                          isOnline
                            ? "bg-emerald-100 text-emerald-700"
                            : isDegraded
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        <Icon size={16} />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-stone-900">
                          {meta.label}
                        </p>
                        <p className="text-[11px] text-stone-500">
                          {meta.description}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadgeClass(
                        comp.status
                      )}`}
                    >
                      {isOnline ? (
                        <CheckCircle2 size={11} />
                      ) : isDegraded ? (
                        <AlertTriangle size={11} />
                      ) : (
                        <XCircle size={11} />
                      )}
                      {comp.status || "UNKNOWN"}
                    </span>
                  </div>

                  <div className="mt-3 space-y-1 text-xs text-stone-600">
                    <div className="flex justify-between">
                      <span className="text-stone-400">Circuit Breaker:</span>
                      <span
                        className={`font-medium ${
                          comp.circuitState === "OPEN"
                            ? "text-red-600"
                            : comp.circuitState === "HALF_OPEN"
                            ? "text-amber-700"
                            : "text-emerald-700"
                        }`}
                      >
                        {comp.circuitState || "CLOSED"}
                      </span>
                    </div>
                    {comp.responseTimeMs != null && (
                      <div className="flex justify-between">
                        <span className="text-stone-400">Latency:</span>
                        <span className="font-mono">{comp.responseTimeMs} ms</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-stone-400">Checked:</span>
                      <span>{formatDateTime(comp.lastCheckAt)}</span>
                    </div>
                    {comp.errorMessage && (
                      <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50/80 px-2.5 py-1.5 text-[11px] text-amber-900">
                        {comp.errorMessage}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Campaigns Summary */}
      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between border-b border-stone-100 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-stone-900">
              Recent Communication Campaigns
            </h2>
            <p className="text-xs text-stone-500">
              Latest bulk, fee reminder, festival, and individual dispatches
            </p>
          </div>
          <button
            onClick={() => onNavigateTab("campaigns")}
            className="text-xs font-semibold text-amber-800 hover:underline"
          >
            Open Live Monitor →
          </button>
        </div>

        {recentCampaigns.length === 0 ? (
          <div className="py-10 text-center text-sm text-stone-500">
            No communication campaigns dispatched yet. Start with Individual Message or Bulk Messaging above.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-stone-100 text-xs uppercase tracking-wider text-stone-400">
                  <th className="pb-2.5 font-semibold">Campaign</th>
                  <th className="pb-2.5 font-semibold">Type</th>
                  <th className="pb-2.5 font-semibold">Status</th>
                  <th className="pb-2.5 font-semibold">Jobs</th>
                  <th className="pb-2.5 font-semibold">Created</th>
                  <th className="pb-2.5 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {recentCampaigns.map((c: any) => (
                  <tr key={c.Id} className="hover:bg-stone-50/70">
                    <td className="py-3 font-medium text-stone-900">
                      <div>{c.CampaignName}</div>
                      <div className="text-[11px] text-stone-400">
                        {c.ChannelMode} • {c.PurposeCategory}
                      </div>
                    </td>
                    <td className="py-3 text-xs text-stone-600">
                      {c.CampaignType}
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadgeClass(
                          c.Status
                        )}`}
                      >
                        {c.Status}
                      </span>
                    </td>
                    <td className="py-3 text-xs text-stone-600">
                      {c.TotalJobs || 0} job(s)
                    </td>
                    <td className="py-3 text-xs text-stone-500">
                      {formatDateTime(c.CreatedAt)}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        onClick={() => onInspectCampaign(c.Id)}
                        className="rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100"
                      >
                        Monitor
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
