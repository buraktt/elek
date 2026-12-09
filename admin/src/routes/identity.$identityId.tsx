import { Textarea } from "@/components/ui/textarea";
import { Heading } from "@/components/ui/heading";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { BackButton } from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorCard } from "@/components/ui/error-card";
import { Input } from "@/components/ui/input";
import { SuccessCard } from "@/components/ui/success-card";
import { useAuth } from "@/contexts/AuthContext";
import { fetchIdentity, updateIdentity } from "@/lib/api/identities";
import { PERMISSION } from "@/lib/permissions";
import { Identity } from "@/lib/types";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader, Save } from "lucide-react";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/identity/$identityId")({
  component: IdentityEditPage,
});

function IdentityEditContent({ identityId }: { identityId: string }) {
  const navigate = useNavigate();
  const { can } = useAuth();
  // Without the write permission the page stays readable and the form is frozen.
  const canWrite = can(PERMISSION.identitiesWrite);
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Form state
  const [provider, setProvider] = useState("");
  const [identityValue, setIdentityValue] = useState("");
  const [userId, setUserId] = useState("");
  const [data, setData] = useState("");

  useEffect(() => {
    const loadIdentity = async () => {
      try {
        setLoading(true);
        const identityData = await fetchIdentity(identityId);
        setIdentity(identityData);

        // Initialize form state
        setProvider(identityData.provider);
        setIdentityValue(identityData.identity);
        setUserId(identityData.user);
        setData(JSON.stringify(identityData.data || {}, null, 2));
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Kimlik yüklenemedi";
        setError(errorMessage);
        console.error("Error loading identity:", err);
      } finally {
        setLoading(false);
      }
    };

    loadIdentity();
  }, [identityId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!identity) return;

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      let parsedData;
      try {
        parsedData = data ? JSON.parse(data) : undefined;
      } catch {
        throw new Error("Veri alanındaki JSON geçersiz");
      }

      const updateData = {
        provider,
        identity: identityValue,
        user: userId,
        data: parsedData,
      };

      await updateIdentity(identityId, updateData);
      setSuccess("Kimlik başarıyla güncellendi");

      // Update local state
      setIdentity({
        ...identity,
        ...updateData,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Kimlik güncellenemedi";
      setError(errorMessage);
      console.error("Error updating identity:", err);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <BackButton to="/identities" label="Kimliklere Geri Dön" />

        <div className="flex items-center justify-center py-12">
          <div className="flex items-center gap-3">
            <Loader className="w-5 h-5 animate-spin text-accent-ink" />
            <span className="text-ink-faint">Kimlik yükleniyor...</span>
          </div>
        </div>
      </div>
    );
  }

  if (error && !identity) {
    return (
      <div className="space-y-6">
        <BackButton to="/identities" label="Kimliklere Geri Dön" />

        <ErrorCard error={error} />
      </div>
    );
  }

  if (!identity) {
    return (
      <div className="space-y-6">
        <BackButton to="/identities" label="Kimliklere Geri Dön" />

        <ErrorCard error="Kimlik bulunamadı" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackButton to="/identities" label="Kimliklere Geri Dön" />
      </div>

      {/* Title */}
      <div>
        <Heading>Kimliği Düzenle</Heading>
        <p className="text-ink-soft mt-2">Kimlik ID: {identityId}</p>
      </div>

      {/* Edit Form */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col">
              <CardTitle>Kimlik Bilgileri</CardTitle>
              <CardDescription>
                Kimlik ayrıntılarını ve kimlik doğrulama sağlayıcısı bilgilerini düzenleyin.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {success && <SuccessCard success={success} />}
          {error && <ErrorCard error={error} />}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label htmlFor="provider" className="block text-sm font-medium text-ink mb-2">
                  Sağlayıcı
                </label>
                <Input
                  id="provider"
                  type="text"
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  disabled={!canWrite}
                  placeholder="ör. email, google, facebook"
                  required
                />
              </div>

              <div>
                <label htmlFor="identity" className="block text-sm font-medium text-ink mb-2">
                  Kimlik
                </label>
                <Input
                  id="identity"
                  type="text"
                  value={identityValue}
                  onChange={(e) => setIdentityValue(e.target.value)}
                  disabled={!canWrite}
                  placeholder="ör. user@example.com"
                  required
                />
              </div>

              <div>
                <label htmlFor="userId" className="block text-sm font-medium text-ink mb-2">
                  Kullanıcı ID
                </label>
                <Input
                  id="userId"
                  type="text"
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  disabled={!canWrite}
                  placeholder="Kullanıcı ID"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="data" className="block text-sm font-medium text-ink mb-2">
                Ek Veri (JSON)
              </label>
              <Textarea
                id="data"
                value={data}
                onChange={(e) => setData(e.target.value)}
                disabled={!canWrite}
                placeholder='{"key": "value"}'
                rows={6}
                className="font-mono"
              />
              <p className="text-xs text-ink-soft mt-1">
                Bu kimlikle ilişkili isteğe bağlı JSON verisi
              </p>
            </div>

            {canWrite && (
              <div className="border-t border-line pt-6 flex gap-3">
                <Button type="submit" disabled={saving}>
                  {saving ? (
                    <>
                      <Loader className="h-4 w-4 mr-2 animate-spin" />
                      Kaydediliyor...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4 mr-2" />
                      Değişiklikleri Kaydet
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate({ to: "/identities" })}
                >
                  İptal
                </Button>
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Timestamps */}
      <Card>
        <CardHeader>
          <CardTitle>Meta Veriler</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-ink mb-1">Oluşturulma Tarihi</label>
              <p className="text-ink">{new Date(identity.createdAt).toLocaleString("tr-TR")}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-ink mb-1">Güncellenme Tarihi</label>
              <p className="text-ink">{new Date(identity.updatedAt).toLocaleString("tr-TR")}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function IdentityEditPage() {
  const { identityId } = Route.useParams();
  return (
    <ProtectedRoute permission={PERMISSION.identitiesRead}>
      <div className="min-h-screen bg-canvas text-ink p-4 sm:p-6">
        <IdentityEditContent identityId={identityId} />
      </div>
    </ProtectedRoute>
  );
}
