"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DeviceSyncPanel, UsersMappingPanel, AttendancePanel, LogsHistoryPanel } from "@/components/admin/biometric/BiometricPanels";

const TABS = [
  { key: "device", label: "Device & Sync" },
  { key: "users", label: "Users & Mapping" },
  { key: "attendance", label: "Attendance & Report" },
  { key: "logs", label: "Punches & Audit" },
] as const;

function BiometricPage() {
  const router = useRouter();
  const params = useSearchParams();
  const active = (TABS.find((t) => t.key === params.get("tab"))?.key) || "device";

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-semibold">Biometric Attendance</h1>
        <p className="text-sm text-slate-500">eSSL X2008 at the institute. Students are matched only by explicit admin mapping.</p>
      </div>

      <nav className="flex flex-wrap gap-2 border-b">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => router.push(`/admin/biometric?tab=${t.key}`)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${active === t.key ? "border-slate-900 font-medium" : "border-transparent text-slate-500"}`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {active === "device" && <DeviceSyncPanel />}
      {active === "users" && <UsersMappingPanel />}
      {active === "attendance" && <AttendancePanel />}
      {active === "logs" && <LogsHistoryPanel />}
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading…</div>}>
      <BiometricPage />
    </Suspense>
  );
}
