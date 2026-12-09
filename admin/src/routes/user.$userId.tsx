import { Badge } from "@/components/ui/badge";
import { Heading } from "@/components/ui/heading";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { BackButton } from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorCard } from "@/components/ui/error-card";
import { Input } from "@/components/ui/input";
import { SuccessCard } from "@/components/ui/success-card";
import { useAuth } from "@/contexts/AuthContext";
import { deleteUser, fetchUser, fetchUserIdentities, updateUser } from "@/lib/api/users";
import { PERMISSION } from "@/lib/permissions";
import { Identity } from "@/lib/types";
import { fallbackToFullImage, getProfileImageUrl } from "@/lib/utils";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader, Save, Trash2, XCircle } from "lucide-react";
import { useEffect, useState } from "react";

interface User {
  _id: string;
  name: string;
  birthdate?: string;
  isActive: boolean;
  isProfileImageSafe: boolean;
  profileImage?: string;
  votes: number;
  skips: number;
  likes: number;
  dislikes: number;
  categories: string[];
  createdAt: string;
  updatedAt: string;
}

export const Route = createFileRoute("/user/$userId")({
  component: UserEditPage,
});

// Using shared API helpers: fetchUser, updateUser

function UserEditContent({ userId }: { userId: string }) {
  const navigate = useNavigate();
  const { can } = useAuth();
  // Without the write permission the page stays readable and the form is frozen.
  const canWrite = can(PERMISSION.usersWrite);
  const canDelete = can(PERMISSION.usersDelete);
  const [deleting, setDeleting] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<Partial<User>>({});
  const [identities, setIdentities] = useState<Identity[]>([]);
  const [identitiesLoading, setIdentitiesLoading] = useState(false);

  // Fetch user on mount
  useEffect(() => {
    const fetchUserData = async () => {
      setLoading(true);
      setError(null);
      try {
        const userData = await fetchUser(userId);
        setUser(userData);
        setFormData({
          name: userData.name,
          birthdate: userData.birthdate ? userData.birthdate.split("T")[0] : "",
          isActive: userData.isActive,
          isProfileImageSafe: userData.isProfileImageSafe,
        });
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Kullanıcı yüklenemedi";
        setError(errorMessage);
        console.error("Error fetching user:", err);
      } finally {
        setLoading(false);
      }
    };

    const fetchIdentitiesData = async () => {
      setIdentitiesLoading(true);
      try {
        const identitiesData = await fetchUserIdentities(userId);
        setIdentities(identitiesData);
      } catch (err) {
        console.error("Error fetching identities:", err);
        // Don't set error state for identities, just log it
      } finally {
        setIdentitiesLoading(false);
      }
    };

    fetchUserData();
    fetchIdentitiesData();
  }, [userId]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const newValue = type === "checkbox" ? (e.target as HTMLInputElement).checked : value;
    setFormData((prev) => ({ ...prev, [name]: newValue }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      // Prepare the data for submission
      const dataToUpdate = {
        name: formData.name,
        birthdate: formData.birthdate ? new Date(formData.birthdate).toISOString() : undefined,
        isActive: formData.isActive,
        isProfileImageSafe: formData.isProfileImageSafe,
      };

      const updatedUser = await updateUser(userId, dataToUpdate);
      setUser(updatedUser);
      setSuccess("Kullanıcı başarıyla güncellendi!");

      setTimeout(() => {
        setSuccess(null);
      }, 3000);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Kullanıcı güncellenemedi";
      setError(errorMessage);
      console.error("Error updating user:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (
      !window.confirm(
        `"${user?.name || userId}" kullanıcısı ve tüm verileri (kimlikler, cevaplar, yorumlar, oturumlar, cihazlar) silinsin mi? Bu işlem geri alınamaz.`,
      )
    ) {
      return;
    }
    setDeleting(true);
    setError(null);
    setSuccess(null);
    try {
      await deleteUser(userId);
      navigate({ to: "/users" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kullanıcı silinemedi");
      console.error("Error deleting user:", err);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <BackButton to="/users" label="Kullanıcılara Geri Dön" />

        <div className="flex items-center justify-center py-12">
          <div className="flex items-center gap-3">
            <Loader className="w-5 h-5 animate-spin text-accent-ink" />
            <span className="text-ink-faint">Kullanıcı yükleniyor...</span>
          </div>
        </div>
      </div>
    );
  }

  if (error && !user) {
    return (
      <div className="space-y-6">
        <BackButton to="/users" label="Kullanıcılara Geri Dön" />

        <ErrorCard error={error} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="space-y-6">
        <BackButton to="/users" label="Kullanıcılara Geri Dön" />

        <ErrorCard error="Kullanıcı bulunamadı" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackButton to="/users" label="Kullanıcılara Geri Dön" />
      </div>

      {/* Title */}
      <div>
        <Heading>Kullanıcıyı Düzenle</Heading>
        <p className="text-ink-soft mt-2">Kullanıcı ID: {userId}</p>
      </div>

      {/* Edit Form */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col">
              <CardTitle>Kullanıcı Bilgileri</CardTitle>
              <CardDescription>
                Temel kullanıcı bilgilerini düzenleyin. Bazı alanlar salt okunurdur.
              </CardDescription>
            </div>
            {user.profileImage && (
              <a
                href={getProfileImageUrl(user.profileImage)}
                target="_blank"
                rel="noopener noreferrer"
                className="block"
              >
                <img
                  src={getProfileImageUrl(user.profileImage, true)}
                  onError={fallbackToFullImage(user.profileImage)}
                  alt="Profil"
                  className="w-12 h-12 rounded-full object-cover hover:opacity-80 transition-opacity"
                />
              </a>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Timestamps */}
            <div className="border-t border-line pt-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-ink-soft font-medium">Oluşturulma Tarihi</p>
                  <p className="text-ink mt-1">
                    {new Date(user.createdAt).toLocaleString("tr-TR")}
                  </p>
                </div>
                <div>
                  <p className="text-ink-soft font-medium">Son Güncelleme</p>
                  <p className="text-ink mt-1">
                    {new Date(user.updatedAt).toLocaleString("tr-TR")}
                  </p>
                </div>
              </div>
            </div>
            {/* Form Divider */}
            <div className="border-t border-line pt-6">
              <h3 className="text-sm font-semibold text-ink mb-4">Salt Okunur İstatistikler</h3>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-3 rounded-lg bg-surface-muted">
                  <p className="text-xs text-ink-soft font-medium">Cevaplar</p>
                  <p className="text-lg font-bold text-ink">{user.votes}</p>
                </div>

                <div className="p-3 rounded-lg bg-surface-muted">
                  <p className="text-xs text-ink-soft font-medium">Ötelemeler</p>
                  <p className="text-lg font-bold text-ink">{user.skips}</p>
                </div>

                <div className="p-3 rounded-lg bg-surface-muted">
                  <p className="text-xs text-ink-soft font-medium">Beğeniler</p>
                  <p className="text-lg font-bold text-ink">{user.likes}</p>
                </div>

                <div className="p-3 rounded-lg bg-surface-muted">
                  <p className="text-xs text-ink-soft font-medium">Beğenmeme</p>
                  <p className="text-lg font-bold text-ink">{user.dislikes}</p>
                </div>
              </div>
            </div>

            {/* Editable Fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Name */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-ink-soft">Ad</label>
                <Input
                  type="text"
                  name="name"
                  value={formData.name || ""}
                  onChange={handleInputChange}
                  placeholder="Kullanıcı adını girin"
                  disabled={!canWrite}
                  className="bg-surface"
                />
              </div>

              {/* Birthdate */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-ink-soft">Doğum Tarihi</label>
                <Input
                  type="date"
                  name="birthdate"
                  value={formData.birthdate || ""}
                  onChange={handleInputChange}
                  disabled={!canWrite}
                  className="bg-surface"
                />
              </div>

              {/* isActive Status */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-ink-soft">Aktiflik Durumu</label>
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="isActive"
                    name="isActive"
                    checked={formData.isActive ?? true}
                    onChange={handleInputChange}
                    disabled={!canWrite}
                    className="w-4 h-4 text-accent-ink bg-surface-muted border-line rounded"
                  />
                  <label htmlFor="isActive" className="text-sm text-ink">
                    Aktif
                  </label>
                </div>
              </div>

              {/* Profile Image Safe */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-ink-soft">
                  Profil Resmi Güvenliği
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="isProfileImageSafe"
                    name="isProfileImageSafe"
                    checked={formData.isProfileImageSafe ?? true}
                    onChange={handleInputChange}
                    disabled={!canWrite}
                    className="w-4 h-4 text-accent-ink bg-surface-muted border-line rounded"
                  />
                  <label htmlFor="isProfileImageSafe" className="text-sm text-ink">
                    Güvenli
                  </label>
                </div>
              </div>
            </div>

            {/* Success Message */}
            {success && <SuccessCard success={success} />}

            {/* Error Message */}
            {error && <ErrorCard error={error} />}

            {/* Form Actions; hidden without the write permission */}
            {canWrite && (
              <div className="border-t border-line pt-6 flex gap-3">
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
                  onClick={() => navigate({ to: "/users" })}
                  variant="outline"
                  className="flex items-center gap-2"
                >
                  <XCircle className="w-4 h-4" />
                  İptal
                </Button>
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Identities Section */}
      <Card>
        <CardHeader>
          <CardTitle>Kullanıcı Kimlikleri</CardTitle>
          <CardDescription>
            Bu kullanıcı hesabına bağlı kimlik doğrulama kimlikleri.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {identitiesLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="flex items-center gap-3">
                <Loader className="w-5 h-5 animate-spin text-accent-ink" />
                <span className="text-ink-faint">Kimlikler yükleniyor...</span>
              </div>
            </div>
          ) : identities.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-ink-soft">Bu kullanıcı için kimlik bulunamadı.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {identities.map((identity) => (
                <div key={identity._id} className="border border-line rounded-lg p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-ink-soft">Sağlayıcı:</span>
                        <Badge variant="accent">{identity.provider}</Badge>
                      </div>
                      <div className="mb-2">
                        <span className="text-sm font-medium text-ink-soft">Kimlik:</span>
                        <span className="ml-2 text-ink">{identity.identity}</span>
                      </div>
                      {identity.data && (
                        <div className="mb-2">
                          <span className="text-sm font-medium text-ink-soft">Ek Veri:</span>
                          <pre className="mt-1 text-xs text-ink-soft bg-surface-muted p-2 rounded overflow-x-auto">
                            {JSON.stringify(identity.data, null, 2)}
                          </pre>
                        </div>
                      )}
                      <div className="text-xs text-ink-soft">
                        Oluşturulma: {new Date(identity.createdAt).toLocaleString("tr-TR")}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {canDelete && (
        <Card>
          <CardHeader>
            <CardTitle>Kullanıcıyı Sil</CardTitle>
            <CardDescription>
              Kullanıcıyı; kimlikleri, cevapları, yorumları, tepkileri, takipleri, cihazları ve
              oturumlarıyla birlikte kalıcı olarak siler. Yüklenen resimler depolamada kalır. Bu
              işlem geri alınamaz.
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
              Kullanıcıyı Sil
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function UserEditPage() {
  const { userId } = Route.useParams();

  return (
    <ProtectedRoute permission={PERMISSION.usersRead}>
      <div className="min-h-screen bg-canvas text-ink p-4 sm:p-6">
        <UserEditContent userId={userId} />
      </div>
    </ProtectedRoute>
  );
}
