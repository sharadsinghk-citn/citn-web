"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { motion } from "framer-motion";
import Image from "next/image";
import { Eye, EyeOff, Lock, User, AlertCircle } from "lucide-react";


export default function LoginPage() {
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
  credentials: "include", // 🔥 REQUIRED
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
    <div className="min-h-screen w-full flex items-center justify-center mt-9 bg-gradient-to-br from-neutral-50 via-white to-amber-50 px-4">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-neutral-200 overflow-hidden"
      >
        {/* Header */}
        <div className="px-8 pt-8 pb-6 bg-gradient-to-r from-amber-500 to-orange-500 text-center">
         <center>
         <Image src="/logo2.png" alt="CITN Logo" className=" mb-3" width={60} height={60}

         ></Image>
            </center>
          <h1 className="text-xl font-semibold text-white">CITN Portal</h1>
          <p className="text-xs text-amber-100 mt-1">Secure Access System</p>
        </div>

        {/* Form */}
        <form onSubmit={handleLogin} className="px-8 py-6 space-y-5">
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

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200">
              <AlertCircle className="w-5 h-5 text-red-500 mt-0.5" />
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          <div className="flex items-center justify-between text-sm">
            <span className="text-neutral-500">Protected by encryption</span>
            <button
              type="button"
              onClick={() => router.push("/forgot-password")}
              className="font-medium text-amber-600 hover:underline"
            >
              Forgot password?
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl font-semibold text-white bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="px-8 pt-3 pb-6 text-center text-xs text-neutral-500 border-t">
          © {new Date().getFullYear()} CITN. All rights reserved.
        </div>
      </motion.div>
    </div>
  );
}
