import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { hasPermission } from "@/lib/permissions";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

interface ProtectedRouteProps {
  children: React.ReactNode;
  /**
   * The permission the page needs. Without it the page renders a "no access"
   * card instead of its content; the API refuses the same data with a 403.
   */
  permission?: string;
}

/** Shown instead of the page when the signed-in admin lacks its permission. */
function NoAccess({ permission }: { permission: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>You do not have access</CardTitle>
        <CardDescription>
          This section needs the permission <Badge>{permission}</Badge>. Ask an administrator to
          grant it to your account.
        </CardDescription>
      </CardHeader>
      <CardContent />
    </Card>
  );
}

export function ProtectedRoute({ children, permission }: ProtectedRouteProps) {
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

  if (permission !== undefined && !hasPermission(user, permission)) {
    return <NoAccess permission={permission} />;
  }

  return <>{children}</>;
}
