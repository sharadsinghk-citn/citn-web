import { LucideIcon } from "lucide-react";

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
const colorClasses = {
  blue: "bg-blue-50 text-blue-700",
  green: "bg-green-50 text-green-700",
  orange: "bg-orange-50 text-orange-700",
  purple: "bg-purple-50 text-purple-700",
  red: "bg-red-50 text-red-700",
  yellow: "bg-yellow-50 text-yellow-700",   // 👈 ADD THIS
};


const trendClasses = {
  blue: "text-blue-600",
  green: "text-green-600",
  orange: "text-orange-600",
  purple: "text-purple-600",
  red: "text-red-600",
  yellow: "text-yellow-600",   // 👈 ADD THIS
};


  // 👇 Loading skeleton
  if (loading) {
    return (
      <div className="bg-white rounded-xl border p-5 animate-pulse">
        <div className="flex items-center justify-between">
          <div className="space-y-2 w-full">
            <div className="h-4 bg-gray-200 rounded w-1/3"></div>
            <div className="h-8 bg-gray-200 rounded w-1/2"></div>
            <div className="h-3 bg-gray-200 rounded w-2/3"></div>
          </div>
          <div className="h-10 w-10 bg-gray-200 rounded-lg"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border p-5 hover:shadow-sm transition-shadow">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500 font-medium">{title}</p>

          <p className={`${small ? "text-xl" : "text-2xl"} font-bold mt-2`}>
            {value}
          </p>

          {subtitle && (
            <p className="text-xs text-gray-400 mt-1">{subtitle}</p>
          )}

          {trend && (
            <div className="flex items-center gap-1 mt-2">
              <span
                className={`text-xs font-medium ${
                  trend.isPositive
                    ? trendClasses[color]
                    : "text-red-600"
                }`}
              >
                {trend.isPositive ? "↑" : "↓"} {Math.abs(trend.value)}%
              </span>
              <span className="text-xs text-gray-500">
                from last month
              </span>
            </div>
          )}
        </div>

        <div
          className={`p-3 rounded-lg ${colorClasses[color]}`}
        >
          <Icon size={small ? 20 : 24} />
        </div>
      </div>
    </div>
  );
}
