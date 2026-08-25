"use client";

import { ReactNode } from "react";

interface StatsCardProps {
  title: string;
  value: number | string;
  icon: ReactNode;
}

export default function StatsCard({ title, value, icon }: StatsCardProps) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-border bg-white p-4 shadow-[0_10px_30px_-24px_rgba(15,23,42,0.35)]">
      <div className="rounded-xl bg-amber-50 p-3 text-amber-700">{icon}</div>
      <div>
        <p className="text-sm text-stone-500">{title}</p>
        <p className="text-2xl font-bold text-ink">{value}</p>
      </div>
    </div>
  );
}
