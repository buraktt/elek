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
        setError(err instanceof Error ? err.message : "İzin kataloğu yüklenemedi");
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
      setError("Ad zorunludur");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      setError("Geçerli bir e-posta adresi girin");
      return;
    }
    if (formData.password.length < 8) {
      setError("Parola en az 8 karakter olmalıdır");
      return;
    }
    if (formData.roles.length === 0) {
      setError("En az bir rol seçin");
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
      setError(err instanceof Error ? err.message : "Yönetici kullanıcı oluşturulamadı");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <BackButton to="/admin-users" label="Yönetici Kullanıcılara Geri Dön" />

      <div>
        <Heading>Yönetici Kullanıcı Oluştur</Heading>
        <p className="text-ink-soft mt-2">
          Bir yönetim paneli hesabı. Roller neler yapabileceğini belirler; ek izinler hesap
          oluşturulduktan sonra eklenebilir.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Hesap Bilgileri</CardTitle>
          <CardDescription>
            Parola daha sonra başka bir yönetici tarafından değiştirilebilir
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && <ErrorCard error={error} />}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-ink-soft">Ad *</label>
                <Input
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="Ayşe Yılmaz"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-ink-soft">E-posta *</label>
                <Input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  placeholder="jane@example.com"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-ink-soft">Parola *</label>
                <Input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  placeholder="En az 8 karakter"
                />
              </div>
            </div>

            <div className="space-y-3">
              <label className="block text-sm font-medium text-ink-soft">Roller *</label>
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
                    Oluşturuluyor...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Yönetici Kullanıcı Oluştur
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate({ to: "/admin-users" })}
              >
                İptal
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
      <div className="min-h-screen bg-canvas text-ink p-4 sm:p-6">
        <AdminUserCreateContent />
      </div>
    </ProtectedRoute>
  );
}
