import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorCard } from "@/components/ui/error-card";
import Heading from "@/components/ui/heading";
import { fetchPermissionCatalog, PermissionCatalog } from "@/lib/api/permissions";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Loader } from "lucide-react";
import { Fragment, useEffect, useState } from "react";

export const Route = createFileRoute("/roles")({
  component: RolesPage,
});

function RolesContent() {
  const [catalog, setCatalog] = useState<PermissionCatalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        setCatalog(await fetchPermissionCatalog());
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load the permission catalog");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="flex items-center gap-3">
          <Loader className="w-5 h-5 animate-spin text-accent-ink" />
          <span className="text-ink-faint">Loading roles...</span>
        </div>
      </div>
    );
  }

  if (error || catalog === null) {
    return <ErrorCard error={error ?? "The permission catalog is empty"} />;
  }

  const groups = new Map<string, typeof catalog.permissions>();
  for (const permission of catalog.permissions) {
    groups.set(permission.group, [...(groups.get(permission.group) ?? []), permission]);
  }

  return (
    <div className="space-y-6">
      <div>
        <Heading className="mb-2">Roles &amp; Permissions</Heading>
        <p className="text-ink-soft">
          A role is a bundle of permissions. An admin account holds roles, and an administrator can
          add single permissions on top of them on the account page.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {catalog.roles.map((role) => (
          <Card key={role.key}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {role.label}
                <Badge variant="accent">{role.key}</Badge>
              </CardTitle>
              <CardDescription>{role.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <span className="text-xs text-ink-faint">
                {role.permissions.length} permission{role.permissions.length === 1 ? "" : "s"}
              </span>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Permission Matrix</CardTitle>
          <CardDescription>
            What each role grants. Extra grants appear on the account page.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className="text-left py-3 px-4 font-semibold text-ink">Permission</th>
                  {catalog.roles.map((role) => (
                    <th key={role.key} className="py-3 px-4 text-center font-semibold text-ink">
                      {role.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...groups.entries()].map(([group, permissions]) => (
                  <Fragment key={group}>
                    <tr className="bg-surface-muted">
                      <td
                        colSpan={catalog.roles.length + 1}
                        className="py-2 px-4 text-xs font-semibold uppercase tracking-wide text-ink-faint"
                      >
                        {group}
                      </td>
                    </tr>
                    {permissions.map((permission) => (
                      <tr key={permission.key} className="border-b border-line">
                        <td className="py-3 px-4">
                          <span className="block font-medium text-ink">{permission.label}</span>
                          <span className="text-xs text-ink-faint">
                            {permission.key} — {permission.description}
                          </span>
                        </td>
                        {catalog.roles.map((role) => (
                          <td key={role.key} className="py-3 px-4 text-center">
                            {role.permissions.includes(permission.key) ? (
                              <Check className="mx-auto size-4 text-success" aria-label="granted" />
                            ) : (
                              <span className="text-ink-faint">–</span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function RolesPage() {
  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-canvas text-ink p-6">
        <RolesContent />
      </div>
    </ProtectedRoute>
  );
}
