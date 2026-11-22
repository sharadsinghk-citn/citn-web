"use client";

import { Suspense, useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Activity,
  Send,
  Users,
  IndianRupee,
  Sparkles,
  Radio,
  FileText,
  ListChecks,
  UserCheck,
  Settings,
  RefreshCw,
} from "lucide-react";
import { commFetch, CommTabKey, statusBadgeClass } from "@/components/admin/communications/api";
import OverviewHealthTab from "@/components/admin/communications/OverviewHealthTab";
import IndividualMessagingTab from "@/components/admin/communications/IndividualMessagingTab";
import BulkMessagingWizardTab from "@/components/admin/communications/BulkMessagingWizardTab";
import FeeReminderAutomationTab from "@/components/admin/communications/FeeReminderAutomationTab";
import FestivalEventCampaignTab from "@/components/admin/communications/FestivalEventCampaignTab";
import LiveCampaignMonitorTab from "@/components/admin/communications/LiveCampaignMonitorTab";
import {
  TemplatesLibraryTab,
  QueueAndLogsTab,
  ConsentPreferencesTab,
  GatewaySettingsTab,
} from "@/components/admin/communications/TemplatesQueueConsentSettingsTabs";

const TABS: { key: CommTabKey; label: string; icon: any }[] = [
  { key: "overview", label: "Overview & Health", icon: Activity },
  { key: "individual", label: "Individual Message", icon: Send },
  { key: "bulk", label: "Bulk Messaging", icon: Users },
  { key: "fee-reminders", label: "Fee Reminders", icon: IndianRupee },
  { key: "festivals", label: "Festivals & Academic", icon: Sparkles },
  { key: "campaigns", label: "Live Campaigns", icon: Radio },
  { key: "templates", label: "Templates", icon: FileText },
  { key: "queue", label: "Queue & Logs", icon: ListChecks },
  { key: "preferences", label: "Consent & DND", icon: UserCheck },
  { key: "settings", label: "Gateway Settings", icon: Settings },
];

function CommunicationsCenterContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const urlTab = (searchParams.get("tab") as CommTabKey) || "overview";

  const [activeTab, setActiveTab] = useState<CommTabKey>(urlTab);
  const [overview, setOverview] = useState<any | null>(null);
  const [templates, setTemplates] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCampaignId, setSelectedCampaignId] = useState<number | null>(null);

  useEffect(() => {
    const t = (searchParams.get("tab") as CommTabKey) || "overview";
    if (TABS.some((item) => item.key === t)) {
      setActiveTab(t);
    }
  }, [searchParams]);

  const navigateTab = (tab: CommTabKey) => {
    setActiveTab(tab);
    if (tab === "overview") {
      router.replace("/admin/communications");
    } else {
      router.replace(`/admin/communications?tab=${tab}`);
    }
  };

  const loadBootstrap = async () => {
    setLoading(true);
    try {
      const [ovRes, tplRes, metaRes] = await Promise.all([
        commFetch("overview"),
        commFetch("templates"),
        commFetch("metadata"),
      ]);
      setOverview(ovRes);
      setTemplates(Array.isArray(tplRes) ? tplRes : tplRes.templates || []);
      setCourses(metaRes.courses || []);
    } catch {
      // handled gracefully inside panels
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBootstrap();
  }, []);

  const handleInspectCampaign = (campaignId: number) => {
    setSelectedCampaignId(campaignId);
    navigateTab("campaigns");
  };

  const overallStatus = overview?.health?.overallHealthy
    ? "CONNECTED"
    : overview?.health?.components?.SQL_SERVER?.status === "CONNECTED"
    ? "DEGRADED"
    : "CHECKING";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-stone-900">
              CITN Communication &amp; Automation Center
            </h1>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(
                overallStatus
              )}`}
            >
              System: {overallStatus}
            </span>
          </div>
          <p className="mt-1 text-sm text-stone-500">
            Unified WhatsApp (OpenWA) &amp; Android SIM SMS (TextBee) dispatch, smart fee reminders, preflight checks &amp; SQL Server queue telemetry
          </p>
        </div>
        <button
          onClick={loadBootstrap}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 sm:self-auto"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Sync Telemetry
        </button>
      </div>

      {/* Horizontal Navigation Pills */}
      <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-stone-200 bg-white p-2 shadow-sm">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => navigateTab(t.key)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? "bg-stone-900 text-white shadow-sm"
                  : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
              }`}
            >
              <Icon size={14} />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Active Module View */}
      {activeTab === "overview" && (
        <OverviewHealthTab
          overview={overview}
          loading={loading}
          onRefresh={loadBootstrap}
          onNavigateTab={navigateTab}
          onInspectCampaign={handleInspectCampaign}
        />
      )}

      {activeTab === "individual" && (
        <IndividualMessagingTab
          templates={templates}
          onQueued={handleInspectCampaign}
        />
      )}

      {activeTab === "bulk" && (
        <BulkMessagingWizardTab
          templates={templates}
          courses={courses}
          onCampaignCreated={handleInspectCampaign}
        />
      )}

      {activeTab === "fee-reminders" && (
        <FeeReminderAutomationTab onCampaignCreated={handleInspectCampaign} />
      )}

      {activeTab === "festivals" && (
        <FestivalEventCampaignTab
          templates={templates}
          courses={courses}
          onCampaignCreated={handleInspectCampaign}
        />
      )}

      {activeTab === "campaigns" && (
        <LiveCampaignMonitorTab
          selectedCampaignId={selectedCampaignId}
          onSelectCampaign={setSelectedCampaignId}
        />
      )}

      {activeTab === "templates" && (
        <TemplatesLibraryTab templates={templates} onReload={loadBootstrap} />
      )}

      {activeTab === "queue" && <QueueAndLogsTab />}

      {activeTab === "preferences" && <ConsentPreferencesTab />}

      {activeTab === "settings" && (
        <GatewaySettingsTab onSaved={loadBootstrap} />
      )}
    </div>
  );
}

export default function AdminCommunicationsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center text-sm text-stone-400">
          Loading CITN Communication Center...
        </div>
      }
    >
      <CommunicationsCenterContent />
    </Suspense>
  );
}
