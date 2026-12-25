"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Link from "next/link";
import Image from "next/image";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  MapPin,
  Monitor,
  Sparkles,
  UserRound,
} from "lucide-react";
import { isDecorationsActive } from "@/components/christmas/christmas-config";

export default function LoginPage() {
  const xmas = isDecorationsActive();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { login } = useAuth();
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError("");
    setLoading(true);

    if (!username.trim() || !password.trim()) {
      setError("Username and password are required.");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.message || "Invalid credentials.");
        setLoading(false);
        return;
      }
      login(data.token);
      switch (data.role) {
        case "admin":
          router.replace("/admin/dashboard");
          break;
        case "teacher":
          router.replace("/teacher/dashboard");
          break;
        case "student":
          router.replace("/student/dashboard");
          break;
        default:
          router.replace("/");
      }
    } catch {
      setError("Unable to reach server. Please try again later.");
      setLoading(false);
    }
  };

  return (
    <main className="mesh-grid relative min-h-screen overflow-hidden px-4 pb-16 pt-28 sm:px-6">
      <div
        className={`pointer-events-none absolute -left-16 top-24 h-56 w-56 blur-3xl ${
          xmas ? "bg-[#C8102E]/15" : "bg-orange-400/20"
        }`}
      />
      <div
        className={`pointer-events-none absolute bottom-10 right-0 h-64 w-64 blur-3xl ${
          xmas ? "bg-[#8F1025]/10" : "bg-orange-500/10"
        }`}
      />

      <div className="relative mx-auto grid min-h-[calc(100vh-9rem)] w-full max-w-5xl overflow-hidden border border-neutral-200 bg-white shadow-[10px_10px_0_0_#171717] lg:grid-cols-[1.05fr_0.95fr]">
        <aside className="relative hidden overflow-hidden bg-neutral-950 text-white lg:flex lg:flex-col lg:justify-between">
          <div className="absolute inset-0 opacity-30 [background-image:linear-gradient(to_right,rgba(255,255,255,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:36px_36px]" />
          <div
            className={`absolute -right-10 -top-10 h-40 w-40 ${
              xmas ? "bg-[#C8102E]" : "bg-orange-500"
            }`}
          />
          <div
            className={`absolute bottom-16 left-10 h-16 w-16 border-2 ${
              xmas ? "border-[#E6B75A]" : "border-orange-400"
            }`}
          />
          <div
            className={`absolute bottom-8 right-8 h-3 w-24 ${
              xmas ? "bg-[#C8102E]" : "bg-orange-500"
            }`}
          />

          <div className="relative z-10 p-10">
            <div
              className={`inline-flex items-center gap-2 border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] ${
                xmas ? "text-[#E6B75A]" : "text-orange-300"
              }`}
            >
              <Sparkles size={13} />
              CITN portal
            </div>
            <h1 className="font-display mt-8 max-w-sm text-4xl font-semibold leading-[1.12] tracking-tight">
              Welcome back to the classroom.
            </h1>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/65">
              Continue your computer, Tally and spoken English journey from
              Fatehpur Beri — same desk, same trainers, since 2009.
            </p>
          </div>

          <div className="relative z-10 grid grid-cols-3 border-t border-white/10">
            {[
              { value: "15+", label: "Years" },
              { value: "1000+", label: "Students" },
              { value: "20+", label: "Courses" },
            ].map((stat) => (
              <div key={stat.label} className="border-r border-white/10 px-6 py-6 last:border-r-0">
                <p className="text-2xl font-semibold text-white">{stat.value}</p>
                <p className="mt-1 text-xs uppercase tracking-[0.16em] text-white/50">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </aside>

        <section className="relative flex flex-col justify-center px-6 py-8 sm:px-10 sm:py-12">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Image
              src="/logo2.png"
              alt="CITN logo"
              width={44}
              height={44}
              className="object-contain"
            />
            <div className="leading-tight">
              <p className="text-sm font-semibold text-neutral-950">
                Centre For Information
              </p>
              <p className="text-xs text-neutral-500">Technology And Network</p>
            </div>
          </div>

          <div className="hidden items-center gap-3 lg:flex">
            <span
              className={`inline-flex h-10 w-10 items-center justify-center text-white ${
                xmas ? "bg-[#C8102E]" : "bg-orange-500"
              }`}
            >
              <Monitor size={18} />
            </span>
            <div className="leading-tight">
              <p className="text-sm font-semibold text-neutral-950">Sign in</p>
              <p className="flex items-center gap-1 text-xs text-neutral-500">
                <MapPin size={11} />
                Asola Fatehpur Beri
              </p>
            </div>
          </div>

          <h2 className="font-display mt-6 text-3xl font-semibold tracking-tight text-neutral-950">
            Enter your portal
          </h2>

          <form onSubmit={handleLogin} className="mt-8 space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-neutral-700">
                Username
              </label>
              <div className="relative">
                <UserRound
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
                />
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={loading}
                  autoComplete="username"
                  className={`w-full border border-neutral-200 bg-white px-4 py-3 pl-10 text-sm outline-none transition ${
                    xmas ? "focus:border-[#C8102E]" : "focus:border-orange-400"
                  }`}
                  placeholder="Enter username"
                />
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-neutral-700">
                Password
              </label>
              <div className="relative">
                <Lock
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
                />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  autoComplete="current-password"
                  className={`w-full border border-neutral-200 bg-white px-4 py-3 pl-10 pr-11 text-sm outline-none transition ${
                    xmas ? "focus:border-[#C8102E]" : "focus:border-orange-400"
                  }`}
                  placeholder="Enter password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400"
                  tabIndex={-1}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                {error}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => router.push("/forgot-password")}
                className={`text-sm hover:underline ${
                  xmas ? "text-[#C8102E]" : "text-orange-700"
                }`}
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full gap-2 disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign in"}
              {!loading && <ArrowRight size={16} />}
            </button>
          </form>

          <p className="mt-8 text-center text-xs text-neutral-400">
            <Link href="/" className="hover:text-neutral-700">
              Back to website
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
