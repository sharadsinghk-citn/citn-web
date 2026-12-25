"use client";

import { ReactNode } from "react";
import { isDecorationsActive } from "@/components/christmas/christmas-config";

interface StatsCardProps {
  title: string;
  value: number | string;
  icon: ReactNode;
}

export default function StatsCard({ title, value, icon }: StatsCardProps) {
  const xmas = isDecorationsActive();

  return (
    <div
      className={`relative overflow-hidden flex items-center gap-4 rounded-2xl border bg-white p-4 shadow-[0_10px_30px_-24px_rgba(15,23,42,0.35)] transition hover:-translate-y-0.5 hover:shadow-md ${
        xmas
          ? "border-rose-100/90 hover:border-rose-200"
          : "border-border"
      }`}
    >
      {xmas && (
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#8F1025] via-[#C8102E] to-[#E6B75A]" />
      )}
      <div
        className={`rounded-xl p-3 ${
          xmas
            ? "bg-rose-50 text-[#C8102E] ring-1 ring-rose-100"
            : "bg-amber-50 text-amber-700"
        }`}
      >
        {icon}
      </div>
      <div>
        <p className="text-sm text-stone-500">{title}</p>
        <p className="text-2xl font-bold text-ink">{value}</p>
      </div>
    </div>
  );
}
