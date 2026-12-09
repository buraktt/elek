"use client";

import { fetchCurrentUser } from "@/lib/api/account";
import { hasPermission } from "@/lib/permissions";
import { AuthUser } from "@/lib/types";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  isInitializing: boolean;
  error: string | null;
  /** True when the signed-in admin holds `permission`; false without a session. */
  can: (permission: string) => boolean;
  /** Reload the signed-in admin (name, roles, permissions) from the API. */
  refreshUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function readStoredUser(): AuthUser | null {
  try {
    const stored = localStorage.getItem("current_user");
    return stored ? (JSON.parse(stored) as AuthUser) : null;
  } catch {
    localStorage.removeItem("current_user");
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Hydrate from the last known user, then refresh roles and permissions from
  // the API: a stored user can be stale after a role or permission change.
  useEffect(() => {
    let active = true;
    const stored = readStoredUser();

    const hydrate = async () => {
      try {
        const current = await fetchCurrentUser();
        if (!active) return;
        setUser(current);
        localStorage.setItem("current_user", JSON.stringify(current));
      } catch {
        if (!active) return;
        // A 401 already cleared the stored user (fetchWithAuth); another failure
        // keeps the last known user so an offline reload still renders.
        if (stored) {
          setUser(stored);
        }
      } finally {
        if (active) {
          setIsInitializing(false);
        }
      }
    };

    if (stored) {
      setUser(stored);
    }
    hydrate();

    return () => {
      active = false;
    };
  }, []);

  // Listen for session expiry events
  useEffect(() => {
    const handleSessionExpired = () => {
      setUser(null);
    };

    window.addEventListener("auth:session-expired", handleSessionExpired);
    return () => window.removeEventListener("auth:session-expired", handleSessionExpired);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Giriş başarısız");
      }

      const data = await response.json();
      setUser(data.user);

      // Store user data in localStorage for auth checking
      if (typeof window !== "undefined") {
        localStorage.setItem("current_user", JSON.stringify(data.user));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Giriş başarısız";
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      await fetch("/api/logout", {
        method: "POST",
      });

      setUser(null);
      if (typeof window !== "undefined") {
        localStorage.removeItem("current_user");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Çıkış başarısız";
      setError(message);
      console.error("Logout error:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const can = useCallback((permission: string) => hasPermission(user, permission), [user]);

  const refreshUser = useCallback(async () => {
    try {
      const current = await fetchCurrentUser();
      setUser(current);
      localStorage.setItem("current_user", JSON.stringify(current));
    } catch {
      // A 401 clears the session through fetchWithAuth; any other failure keeps
      // the current user so a transient error does not sign the admin out.
    }
  }, []);

  const value: AuthContextType = {
    user,
    isLoading,
    isInitializing,
    error,
    can,
    refreshUser,
    login,
    logout,
    clearError,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
