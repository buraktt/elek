import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, isInitializing } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isInitializing && !user) {
      navigate({ to: "/login" });
    }
  }, [user, isInitializing, navigate]);

  if (isInitializing || !user) {
    return null;
  }

  return <>{children}</>;
}
