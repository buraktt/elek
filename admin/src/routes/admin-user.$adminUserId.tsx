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
  return value ? new Date(value).toLocaleString("tr-TR") : "—";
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
        setError(err instanceof Error ? err.message : "Yönetici kullanıcı yüklenemedi");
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
      setSuccess("Yönetici kullanıcı güncellendi");
      if (isSelf) {
        await refreshUser();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Yönetici kullanıcı güncellenemedi");
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordReset = async () => {
    setError(null);
    setSuccess(null);
    if (newPassword.length < 8) {
      setError("Parola en az 8 karakter olmalıdır");
      return;
    }
    setResetting(true);
    try {
      await resetAdminUserPassword(adminUserId, newPassword);
      setNewPassword("");
      setSuccess("Parola sıfırlandı. Hesabın tüm oturumları kapatıldı.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Parola sıfırlanamadı");
    } finally {
      setResetting(false);
    }
  };

  const handleDelete = async () => {
    if (!account) return;
    if (
      !window.confirm(`"${account.email}" yönetici hesabı silinsin mi? Bu işlem geri alınamaz.`)
    ) {
      return;
    }
    setDeleting(true);
    setError(null);
    try {
      await deleteAdminUser(adminUserId);
      navigate({ to: "/admin-users" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Yönetici kullanıcı silinemedi");
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <BackButton to="/admin-users" label="Yönetici Kullanıcılara Geri Dön" />
        <div className="flex items-center justify-center py-12">
          <div className="flex items-center gap-3">
            <Loader className="w-5 h-5 animate-spin text-accent-ink" />
            <span className="text-ink-faint">Yönetici kullanıcı yükleniyor...</span>
          </div>
        </div>
      </div>
    );
  }

  if (account === null) {
    return (
      <div className="space-y-6">
        <BackButton to="/admin-users" label="Yönetici Kullanıcılara Geri Dön" />
        <ErrorCard error={error ?? "Yönetici kullanıcı bulunamadı"} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <BackButton to="/admin-users" label="Yönetici Kullanıcılara Geri Dön" />

      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Heading>{account.name || account.email}</Heading>
          {isSelf && <Badge variant="accent">siz</Badge>}
          {account.isActive ? <Badge variant="success">Aktif</Badge> : <Badge>Pasif</Badge>}
        </div>
        <p className="text-ink-soft mt-2">
          {account.email} ·{" "}
          {account.roles.map((role) => roleLabel(catalog, role)).join(", ") || "rol yok"}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Hesap</CardTitle>
          <CardDescription>
            Oluşturulma: {formatTimestamp(account.createdAt)} · Güncellenme:{" "}
            {formatTimestamp(account.updatedAt)}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {success && <SuccessCard success={success} />}
            {error && <ErrorCard error={error} />}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-ink-soft">Ad</label>
                <Input
                  name="name"
                  value={formData.name}
                  disabled={!canWrite}
                  onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-ink-soft">E-posta</label>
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
                Geçerli izinler:{" "}
                <strong className="text-ink">{permissionSummary(effectivePermissions)}</strong>
              </span>
              <span className="text-ink-faint">
                {grantedByRoles.length} rollerden · {formData.grants.length} verilen
              </span>
            </div>

            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-3">
                <label className="block text-sm font-medium text-ink-soft">Roller</label>
                {isSelf && (
                  <span className="text-xs text-ink-faint">
                    Rollerinizi başka bir yönetici değiştirmelidir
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
                <label className="block text-sm font-medium text-ink-soft">Ek izinler</label>
                <span className="text-xs text-ink-faint">
                  Rollere ek olarak verilir
                  {isSelf ? "; bunları başka bir yönetici değiştirmelidir" : ""}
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
              Aktif
              {isSelf && (
                <span className="text-xs text-ink-faint">Kendinizi pasifleştiremezsiniz</span>
              )}
            </label>

            {canWrite && (
              <div className="flex gap-3 border-t border-line pt-6">
                <Button type="submit" disabled={saving} className="flex items-center gap-2">
                  {saving ? (
                    <>
                      <Loader className="w-4 h-4 animate-spin" />
                      Kaydediliyor...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      Değişiklikleri Kaydet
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
            )}
          </form>
        </CardContent>
      </Card>

      {!isSelf && canWrite && (
        <Card>
          <CardHeader>
            <CardTitle>Parolayı Sıfırla</CardTitle>
            <CardDescription>
              Yeni bir parola belirler ve hesabın tüm oturumlarını kapatır. Yönetici kendi
              parolasını hesap sayfasından değiştirir.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {error && !saving && <ErrorCard error={error} />}
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-56 flex-1 space-y-2">
                <label className="block text-sm font-medium text-ink-soft">Yeni parola</label>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="En az 8 karakter"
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
                Parolayı Sıfırla
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {!isSelf && canWrite && (
        <Card>
          <CardHeader>
            <CardTitle>Hesabı Sil</CardTitle>
            <CardDescription>
              Hesabı ve oturumlarını kaldırır. Kullanıcı yönetimi yetkisine sahip son yönetici
              silinemez.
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
              Yönetici Kullanıcıyı Sil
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
      <div className="min-h-screen bg-canvas text-ink p-4 sm:p-6">
        <AdminUserEditContent adminUserId={adminUserId} />
      </div>
    </ProtectedRoute>
  );
}
