import { RoleCheckboxes } from "@/components/admin-user-fields";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { BackButton } from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorCard } from "@/components/ui/error-card";
import Heading from "@/components/ui/heading";
import { Input } from "@/components/ui/input";
import { createAdminUser } from "@/lib/api/admin-users";
import { fetchPermissionCatalog, PermissionCatalog } from "@/lib/api/permissions";
import { PERMISSION } from "@/lib/permissions";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader, Save } from "lucide-react";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/admin-user-create")({
  component: AdminUserCreatePage,
});

function AdminUserCreateContent() {
  const navigate = useNavigate();
  const [catalog, setCatalog] = useState<PermissionCatalog | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    roles: ["viewer"] as string[],
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadCatalog = async () => {
      try {
        setCatalog(await fetchPermissionCatalog());
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load the permission catalog");
      }
    };
    loadCatalog();
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (formData.name.trim().length === 0) {
      setError("Name is required");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      setError("Enter a valid email address");
      return;
    }
    if (formData.password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    if (formData.roles.length === 0) {
      setError("Choose at least one role");
      return;
    }

    setSaving(true);
    try {
      const created = await createAdminUser({
        name: formData.name.trim(),
        email: formData.email.trim(),
        password: formData.password,
        roles: formData.roles,
        grants: [],
      });
      navigate({ to: "/admin-user/$adminUserId", params: { adminUserId: created._id } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create the admin user");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <BackButton to="/admin-users" label="Back to Admin Users" />

      <div>
        <Heading>Create Admin User</Heading>
        <p className="text-ink-soft mt-2">
          A back-office account. Roles decide what it may do; extra permissions can be added after
          it exists.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Account Details</CardTitle>
          <CardDescription>The password can be changed later by another admin</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && <ErrorCard error={error} />}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-ink-soft">Name *</label>
                <Input
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="Jane Doe"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-ink-soft">Email *</label>
                <Input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  placeholder="jane@example.com"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-ink-soft">Password *</label>
                <Input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  placeholder="At least 8 characters"
                />
              </div>
            </div>

            <div className="space-y-3">
              <label className="block text-sm font-medium text-ink-soft">Roles *</label>
              <RoleCheckboxes
                roles={catalog?.roles ?? []}
                selected={formData.roles}
                onChange={(roles) => setFormData((prev) => ({ ...prev, roles }))}
              />
            </div>

            <div className="flex gap-3 border-t border-line pt-6">
              <Button
                type="submit"
                disabled={saving || catalog === null}
                className="flex items-center gap-2"
              >
                {saving ? (
                  <>
                    <Loader className="w-4 h-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Create Admin User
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
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function AdminUserCreatePage() {
  return (
    <ProtectedRoute permission={PERMISSION.adminUsersWrite}>
      <div className="min-h-screen bg-canvas text-ink p-6">
        <AdminUserCreateContent />
      </div>
    </ProtectedRoute>
  );
}
