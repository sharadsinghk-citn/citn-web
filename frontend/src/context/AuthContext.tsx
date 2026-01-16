"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { jwtDecode } from "jwt-decode";
import { useRouter } from "next/navigation";

type User = {
  UserId: number;
  UserName: string;
  role: "admin" | "teacher" | "student";
  StudentId?: number;
  EmployeeId?: number;
};

type DecodedToken = User & {
  exp: number; // expiry timestamp (seconds)
};

type AuthContextType = {
  user: User | null;
  token: string | null;
  login: (token: string) => void;
  logout: () => void;
  loading: boolean;
};

const AuthContext = createContext<AuthContextType>(null!);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  // 🔐 Logout helper
  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem("token");
    router.replace("/login");
  };

  // 🔄 Load token on refresh
  useEffect(() => {
    const savedToken = localStorage.getItem("token");

    if (!savedToken) {
      setLoading(false);
      return;
    }

    try {
      const decoded = jwtDecode<DecodedToken>(savedToken);

      // ⛔ Token expired
      if (decoded.exp * 1000 < Date.now()) {
        logout();
      } else {
        setUser(decoded);
        setToken(savedToken);
      }
    } catch {
      logout();
    }

    setLoading(false);
  }, []);

  // ⏱ Auto logout when token expires
  useEffect(() => {
    if (!token) return;

    const decoded = jwtDecode<DecodedToken>(token);
    const expiryTime = decoded.exp * 1000 - Date.now();

    const timeout = setTimeout(() => {
      logout();
    }, expiryTime);

    return () => clearTimeout(timeout);
  }, [token]);

  const login = (jwtToken: string) => {
    const decoded = jwtDecode<DecodedToken>(jwtToken);
    setUser(decoded);
    setToken(jwtToken);
    localStorage.setItem("token", jwtToken);
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
