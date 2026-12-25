import { LucideIcon } from "lucide-react";
import { isDecorationsActive } from "@/components/christmas/christmas-config";

interface StatsCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  subtitle?: string;
  color?: "blue" | "green" | "orange" | "purple" | "red" | "yellow";
  loading?: boolean;
  small?: boolean;
}

export default function StatsCard({
  title,
  value,
  icon: Icon,
  trend,
  subtitle,
  color = "blue",
  loading = false,
  small = false,
}: StatsCardProps) {
  const xmas = isDecorationsActive();

  const colorClasses = xmas
    ? {
        blue: "bg-rose-50 text-[#C8102E] ring-1 ring-rose-100",
        green: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100",
        orange: "bg-amber-50 text-amber-800 ring-1 ring-amber-100",
        purple: "bg-rose-50 text-[#8F1025] ring-1 ring-rose-100",
        red: "bg-red-50 text-[#C8102E] ring-1 ring-red-100",
        yellow: "bg-amber-50 text-amber-700 ring-1 ring-amber-100",
      }
    : {
        blue: "bg-sky-50 text-sky-700",
        green: "bg-emerald-50 text-emerald-700",
        orange: "bg-orange-50 text-orange-700",
        purple: "bg-violet-50 text-violet-700",
        red: "bg-rose-50 text-rose-700",
        yellow: "bg-amber-50 text-amber-700",
      };

  const trendClasses = xmas
    ? {
        blue: "text-[#C8102E]",
        green: "text-emerald-600",
        orange: "text-amber-700",
        purple: "text-[#8F1025]",
        red: "text-[#C8102E]",
        yellow: "text-amber-700",
      }
    : {
        blue: "text-sky-600",
        green: "text-emerald-600",
        orange: "text-orange-600",
        purple: "text-violet-600",
        red: "text-rose-600",
        yellow: "text-amber-600",
      };

  if (loading) {
    return (
      <div className="animate-pulse rounded-2xl border border-border bg-white p-5">
        <div className="flex items-center justify-between">
          <div className="w-full space-y-2">
            <div className="h-4 w-1/3 rounded bg-stone-200" />
            <div className="h-8 w-1/2 rounded bg-stone-200" />
            <div className="h-3 w-2/3 rounded bg-stone-200" />
          </div>
          <div className="h-10 w-10 rounded-xl bg-stone-200" />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border bg-white p-5 shadow-[0_10px_30px_-24px_rgba(15,23,42,0.35)] transition hover:-translate-y-0.5 hover:shadow-md ${
        xmas
          ? "border-rose-100/90 hover:border-rose-200"
          : "border-border"
      }`}
    >
      {xmas && (
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#8F1025] via-[#C8102E] to-[#E6B75A]" />
      )}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-stone-500">{title}</p>
          <p className={`${small ? "text-xl" : "text-2xl"} mt-2 font-bold text-ink`}>
            {value}
          </p>
          {subtitle && <p className="mt-1 text-xs text-stone-400">{subtitle}</p>}
          {trend && (
            <div className="mt-2 flex items-center gap-1">
              <span
                className={`text-xs font-medium ${
                  trend.isPositive ? trendClasses[color] : "text-rose-600"
                }`}
              >
                {trend.isPositive ? "↑" : "↓"} {Math.abs(trend.value)}%
              </span>
              <span className="text-xs text-stone-400">from last month</span>
            </div>
          )}
        </div>
        <div className={`rounded-xl p-3 ${colorClasses[color]}`}>
          <Icon size={small ? 20 : 24} />
        </div>
      </div>
    </div>
  );
}
