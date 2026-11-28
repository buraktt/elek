import { useAuth } from "@/contexts/AuthContext";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, isInitializing } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!isInitializing && !user) {
      // Use the browser's location to build the current path (handles both string and parsed search shapes)
      // and don't pre-encode - the router will encode search params for us.
      const currentPath =
        typeof window !== "undefined"
          ? `${window.location.pathname || "/"}${window.location.search || ""}${window.location.hash || ""}`
          : `${location.pathname || "/"}${typeof location.search === "string" ? location.search : ""}${location.hash || ""}`;

      navigate({ to: "/login", search: { redirectTo: currentPath } } as any);
    }
  }, [user, isInitializing, navigate, location]);

  if (isInitializing || !user) {
    return null;
  }

  return <>{children}</>;
}
