import { PermissionCheckboxes, RoleCheckboxes } from "@/components/admin-user-fields";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { BackButton } from "@/components/ui/back-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorCard } from "@/components/ui/error-card";
import Heading from "@/components/ui/heading";
import { Input } from "@/components/ui/input";
import { SuccessCard } from "@/components/ui/success-card";
import { useAuth } from "@/contexts/AuthContext";
import {
  AdminUserListItem,
  deleteAdminUser,
  fetchAdminUser,
  resetAdminUserPassword,
  updateAdminUser,
} from "@/lib/api/admin-users";
import { fetchPermissionCatalog, PermissionCatalog } from "@/lib/api/permissions";
import { PERMISSION, permissionSummary, roleLabel } from "@/lib/permissions";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { KeyRound, Loader, Save, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/admin-user/$adminUserId")({
  component: AdminUserEditPage,
});

function formatTimestamp(value?: string): string {
  return value ? new Date(value).toLocaleString() : "—";
}

function AdminUserEditContent({ adminUserId }: { adminUserId: string }) {
  const navigate = useNavigate();
  const { user, refreshUser, can } = useAuth();
  const canWrite = can(PERMISSION.adminUsersWrite);

  const [account, setAccount] = useState<AdminUserListItem | null>(null);
  const [catalog, setCatalog] = useState<PermissionCatalog | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    roles: [] as string[],
    grants: [] as string[],
    isActive: true,
  });
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isSelf = user?._id === adminUserId;

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [catalogData, accountData] = await Promise.all([
          fetchPermissionCatalog(),
          fetchAdminUser(adminUserId),
        ]);
        setCatalog(catalogData);
        setAccount(accountData);
        setFormData({
          name: accountData.name,
          email: accountData.email,
          roles: accountData.roles,
          grants: accountData.grants,
          isActive: accountData.isActive,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load the admin user");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [adminUserId]);

  const grantedByRoles =
    catalog?.roles
      .filter((role) => formData.roles.includes(role.key))
      .flatMap((role) => role.permissions) ?? [];

  const effectivePermissions = [...new Set([...grantedByRoles, ...formData.grants])];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const updated = await updateAdminUser(adminUserId, {
        name: formData.name.trim(),
        email: formData.email.trim(),
        roles: formData.roles,
        grants: formData.grants,
        isActive: formData.isActive,
      });
      setAccount(updated);
      setFormData({
        name: updated.name,
        email: updated.email,
        roles: updated.roles,
        grants: updated.grants,
        isActive: updated.isActive,
      });
      setSuccess("Admin user updated");
      if (isSelf) {
        await refreshUser();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update the admin user");
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordReset = async () => {
    setError(null);
    setSuccess(null);
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    setResetting(true);
    try {
      await resetAdminUserPassword(adminUserId, newPassword);
      setNewPassword("");
      setSuccess("Password reset. The account was signed out everywhere.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset the password");
    } finally {
      setResetting(false);
    }
  };

  const handleDelete = async () => {
    if (!account) return;
    if (!window.confirm(`Delete the admin account "${account.email}"? This cannot be undone.`)) {
      return;
    }
    setDeleting(true);
    setError(null);
    try {
      await deleteAdminUser(adminUserId);
      navigate({ to: "/admin-users" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete the admin user");
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <BackButton to="/admin-users" label="Back to Admin Users" />
        <div className="flex items-center justify-center py-12">
          <div className="flex items-center gap-3">
            <Loader className="w-5 h-5 animate-spin text-accent-ink" />
            <span className="text-ink-faint">Loading admin user...</span>
          </div>
        </div>
      </div>
    );
  }

  if (account === null) {
    return (
      <div className="space-y-6">
        <BackButton to="/admin-users" label="Back to Admin Users" />
        <ErrorCard error={error ?? "Admin user not found"} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <BackButton to="/admin-users" label="Back to Admin Users" />

      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Heading>{account.name || account.email}</Heading>
          {isSelf && <Badge variant="accent">you</Badge>}
          {account.isActive ? <Badge variant="success">Active</Badge> : <Badge>Inactive</Badge>}
        </div>
        <p className="text-ink-soft mt-2">
          {account.email} ·{" "}
          {account.roles.map((role) => roleLabel(catalog, role)).join(", ") || "no role"}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
          <CardDescription>
            Created {formatTimestamp(account.createdAt)} · Updated{" "}
            {formatTimestamp(account.updatedAt)}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {success && <SuccessCard success={success} />}
            {error && <ErrorCard error={error} />}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-ink-soft">Name</label>
                <Input
                  name="name"
                  value={formData.name}
                  disabled={!canWrite}
                  onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-ink-soft">Email</label>
                <Input
                  type="email"
                  name="email"
                  value={formData.email}
                  disabled={!canWrite}
                  onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 rounded-lg border border-line bg-surface-muted px-3 py-2.5 text-sm">
              <span className="text-ink-soft">
                Effective permissions:{" "}
                <strong className="text-ink">{permissionSummary(effectivePermissions)}</strong>
              </span>
              <span className="text-ink-faint">
                {grantedByRoles.length} from roles · {formData.grants.length} granted
              </span>
            </div>

            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-3">
                <label className="block text-sm font-medium text-ink-soft">Roles</label>
                {isSelf && (
                  <span className="text-xs text-ink-faint">
                    Another admin has to change your roles
                  </span>
                )}
              </div>
              <RoleCheckboxes
                roles={catalog?.roles ?? []}
                selected={formData.roles}
                onChange={(roles) => setFormData((prev) => ({ ...prev, roles }))}
                disabled={isSelf || !canWrite}
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-3">
                <label className="block text-sm font-medium text-ink-soft">Extra permissions</label>
                <span className="text-xs text-ink-faint">
                  Added on top of the roles{isSelf ? "; another admin has to change them" : ""}
                </span>
              </div>
              <PermissionCheckboxes
                permissions={catalog?.permissions ?? []}
                selected={formData.grants}
                grantedByRoles={grantedByRoles}
                onChange={(grants) => setFormData((prev) => ({ ...prev, grants }))}
                disabled={isSelf || !canWrite}
              />
            </div>

            <label className="flex items-center gap-3 text-sm text-ink">
              <input
                type="checkbox"
                checked={formData.isActive}
                disabled={isSelf || !canWrite}
                onChange={(e) => setFormData((prev) => ({ ...prev, isActive: e.target.checked }))}
                className="size-4 accent-accent"
              />
              Active
              {isSelf && (
                <span className="text-xs text-ink-faint">You cannot deactivate yourself</span>
              )}
            </label>

            {canWrite && (
              <div className="flex gap-3 border-t border-line pt-6">
                <Button type="submit" disabled={saving} className="flex items-center gap-2">
                  {saving ? (
                    <>
                      <Loader className="w-4 h-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      Save Changes
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate({ to: "/admin-users" })}
                >
                  Cancel
                </Button>
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {!isSelf && canWrite && (
        <Card>
          <CardHeader>
            <CardTitle>Reset Password</CardTitle>
            <CardDescription>
              Sets a new password and signs the account out everywhere. The admin changes their own
              password from the account page.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {error && !saving && <ErrorCard error={error} />}
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-56 flex-1 space-y-2">
                <label className="block text-sm font-medium text-ink-soft">New password</label>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={handlePasswordReset}
                disabled={resetting}
                className="flex items-center gap-2"
              >
                {resetting ? (
                  <Loader className="w-4 h-4 animate-spin" />
                ) : (
                  <KeyRound className="w-4 h-4" />
                )}
                Reset Password
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {!isSelf && canWrite && (
        <Card>
          <CardHeader>
            <CardTitle>Delete Account</CardTitle>
            <CardDescription>
              Removes the account and its sessions. The last admin with user management cannot be
              deleted.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDelete}
              disabled={deleting}
              className="flex items-center gap-2"
            >
              {deleting ? (
                <Loader className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4" />
              )}
              Delete Admin User
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function AdminUserEditPage() {
  const { adminUserId } = Route.useParams();

  return (
    <ProtectedRoute permission={PERMISSION.adminUsersRead}>
      <div className="min-h-screen bg-canvas text-ink p-6">
        <AdminUserEditContent adminUserId={adminUserId} />
      </div>
    </ProtectedRoute>
  );
}
