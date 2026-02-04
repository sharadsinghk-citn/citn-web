"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { motion } from "framer-motion";
import Image from "next/image";
import { Eye, EyeOff, Lock, User, AlertCircle, Download, X } from "lucide-react";

export default function LoginPage() {

  // ---------------- STATES ----------------
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // App popup
  const [showAppPopup, setShowAppPopup] = useState(false);

  const { login } = useAuth();
  const router = useRouter();


  // ---------------- MOBILE + DOMAIN + ROUTE DETECTION ----------------
  useEffect(() => {

    if (typeof window === "undefined") return;

    const isMobile =
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    const host = window.location.hostname.toLowerCase();
    const path = window.location.pathname.toLowerCase();

    // Domains
    const isAppDomain = host === "app.citn.in";
    const isMainDomain =
      host === "citn.in" || host === "www.citn.in";

    // Routes
    const isLoginPage =
      path === "/login" || path.startsWith("/login/");

    /*
      Show popup ONLY when:
      - Mobile
      - Main domain
      - Login page
      - NOT app subdomain
    */
    if (isMobile && isMainDomain && isLoginPage && !isAppDomain) {
      setShowAppPopup(true);
    } else {
      setShowAppPopup(false);
    }

  }, []);


  // ---------------- LOGIN ----------------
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

 // Save token in web context
login(data.token);

// 🚀 Detect App Mode
const isApp =
  window.localStorage.getItem("citn_app_mode") === "true" ||
  window.location.search.includes("app=true");

if (isApp) {

  // ✅ HTTPS Deep Link (Reliable)
  const url =
    `https://app.citn.in/applogin?token=${data.token}&role=${data.role}`;

  window.location.replace(url);

  return;
}


// 🌐 Normal Web Routing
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


  // ---------------- CLOSE POPUP ----------------
  const closePopup = () => {
    setShowAppPopup(false);
  };


  return (
    <div className="min-h-screen w-full flex items-center justify-center mt-9 bg-gradient-to-br from-neutral-50 via-white to-amber-50 px-4">

      {/* ================= APP DOWNLOAD POPUP ================= */}
      {showAppPopup && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center px-4">

          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-2xl w-full max-w-sm p-6 text-center shadow-xl relative"
          >

            <button
              onClick={closePopup}
              className="absolute top-3 right-3 text-neutral-400"
            >
              <X size={20} />
            </button>

            <Image
              src="/logo2.png"
              alt="CITN"
              width={60}
              height={60}
              className="mx-auto mb-3"
            />

            <h2 className="text-lg font-semibold mb-2">
              Download CITN App
            </h2>

            <p className="text-sm text-neutral-600 mb-5">
              Get faster access, notifications and better experience.
            </p>

            <a
              href="https://citn.in/CITN-Ins.apk"
              className="flex items-center justify-center gap-2 bg-gradient-to-r from-amber-500 to-orange-500 text-white py-3 rounded-xl font-semibold mb-3"
            >
              <Download size={18} />
              Download App
            </a>

            <button
              onClick={closePopup}
              className="text-sm text-neutral-500 hover:underline"
            >
              Continue on Web
            </button>

          </motion.div>

        </div>
      )}
      {/* ======================================================= */}


      {/* ================= LOGIN CARD ================= */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-neutral-200 overflow-hidden"
      >

        {/* Header */}
        <div className="px-8 pt-8 pb-6 bg-gradient-to-r from-amber-500 to-orange-500 text-center">

          <center>
            <Image
              src="/logo2.png"
              alt="CITN Logo"
              className="mb-3"
              width={60}
              height={60}
            />
          </center>

          <h1 className="text-xl font-semibold text-white">
            CITN Portal
          </h1>

          <p className="text-xs text-amber-100 mt-1">
            Secure Access System
          </p>
        </div>


        {/* Form */}
        <form onSubmit={handleLogin} className="px-8 py-6 space-y-5">

          {/* Username */}
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">
              Username
            </label>

            <div className="relative">

              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />

              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={loading}
                className="w-full pl-11 pr-4 py-3 rounded-xl border border-neutral-300 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                placeholder="Enter username"
              />
            </div>
          </div>


          {/* Password */}
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">
              Password
            </label>

            <div className="relative">

              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />

              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                className="w-full pl-11 pr-11 py-3 rounded-xl border border-neutral-300 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                placeholder="Enter password"
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>

            </div>
          </div>


          {/* Error */}
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200">
              <AlertCircle className="w-5 h-5 text-red-500 mt-0.5" />
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}


          {/* Info */}
          <div className="flex items-center justify-between text-sm">

            <span className="text-neutral-500">
              Protected by encryption
            </span>

            <button
              type="button"
              onClick={() => router.push("/forgot-password")}
              className="font-medium text-amber-600 hover:underline"
            >
              Forgot password?
            </button>

          </div>


          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl font-semibold text-white bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>

        </form>


        {/* Footer */}
        <div className="px-8 pt-3 pb-6 text-center text-xs text-neutral-500 border-t">
          © {new Date().getFullYear()} CITN. All rights reserved.
        </div>

      </motion.div>
    </div>
  );
}
