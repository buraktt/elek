import { Select } from "@/components/ui/select";
import { useAuth } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { BackButton } from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorCard } from "@/components/ui/error-card";
import Heading from "@/components/ui/heading";
import { Input } from "@/components/ui/input";
import { SuccessCard } from "@/components/ui/success-card";
import {
  DeviceToken,
  fetchAvailablePlatforms,
  fetchDeviceToken,
  updateDeviceToken,
} from "@/lib/api/device-tokens";
import { PERMISSION } from "@/lib/permissions";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader, Save, XCircle } from "lucide-react";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/device-token/$deviceTokenId")({
  component: DeviceTokenEditPage,
});

function DeviceTokenEditContent({ deviceTokenId }: { deviceTokenId: string }) {
  const { can } = useAuth();
  // Without the write permission the page stays readable and the form is frozen.
  const canWrite = can(PERMISSION.deviceTokensWrite);
  const navigate = useNavigate();
  const [deviceToken, setDeviceToken] = useState<DeviceToken | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<Partial<DeviceToken>>({});
  const [availablePlatforms, setAvailablePlatforms] = useState<string[]>([]);

  // Fetch device token on mount
  useEffect(() => {
    const fetchDeviceTokenData = async () => {
      setLoading(true);
      setError(null);
      try {
        const deviceTokenData = await fetchDeviceToken(deviceTokenId);
        setDeviceToken(deviceTokenData);
        setFormData({
          platform: deviceTokenData.platform,
          token: deviceTokenData.token,
        });
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Cihaz jetonu yüklenemedi";
        setError(errorMessage);
        console.error("Error fetching device token:", err);
      } finally {
        setLoading(false);
      }
    };

    const fetchPlatformsData = async () => {
      try {
        const platforms = await fetchAvailablePlatforms();
        setAvailablePlatforms(platforms);
      } catch (err) {
        console.error("Error fetching platforms:", err);
        // Don't set error state for platforms, just log it
      }
    };

    fetchDeviceTokenData();
    fetchPlatformsData();
  }, [deviceTokenId]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      // Prepare the data for submission
      const dataToUpdate = {
        platform: formData.platform,
        token: formData.token,
      };

      const updatedDeviceToken = await updateDeviceToken(deviceTokenId, dataToUpdate);
      setDeviceToken(updatedDeviceToken);
      setSuccess("Cihaz jetonu başarıyla güncellendi!");

      setTimeout(() => {
        setSuccess(null);
      }, 3000);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Cihaz jetonu güncellenemedi";
      setError(errorMessage);
      console.error("Error updating device token:", err);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <BackButton to="/device-tokens" label="Cihaz Jetonlarına Geri Dön" />

        <div className="flex items-center justify-center py-12">
          <div className="flex items-center gap-3">
            <Loader className="w-5 h-5 animate-spin text-accent-ink" />
            <span className="text-ink-faint">Cihaz jetonu yükleniyor...</span>
          </div>
        </div>
      </div>
    );
  }

  if (error && !deviceToken) {
    return (
      <div className="space-y-6">
        <BackButton to="/device-tokens" label="Cihaz Jetonlarına Geri Dön" />

        <ErrorCard error={error} />
      </div>
    );
  }

  if (!deviceToken) {
    return (
      <div className="space-y-6">
        <BackButton to="/device-tokens" label="Cihaz Jetonlarına Geri Dön" />

        <ErrorCard error="Cihaz jetonu bulunamadı" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackButton to="/device-tokens" label="Cihaz Jetonlarına Geri Dön" />
      </div>

      {/* Title */}
      <div>
        <Heading>Cihaz Jetonunu Düzenle</Heading>
        <p className="text-ink-soft mt-2">Cihaz Jetonu Kimliği: {deviceTokenId}</p>
      </div>

      {/* Edit Form */}
      <Card>
        <CardHeader>
          <CardTitle>Cihaz Jetonu Bilgileri</CardTitle>
          <CardDescription>
            Cihaz jetonu ayrıntılarını düzenleyin. Bazı alanlar salt okunurdur.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Timestamps */}
            <div className="border-t border-line pt-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-ink-soft font-medium">Oluşturulma Tarihi</p>
                  <p className="text-ink mt-1">
                    {new Date(deviceToken.createdAt).toLocaleString("tr-TR")}
                  </p>
                </div>
                <div>
                  <p className="text-ink-soft font-medium">Son Güncelleme</p>
                  <p className="text-ink mt-1">
                    {new Date(deviceToken.updatedAt).toLocaleString("tr-TR")}
                  </p>
                </div>
              </div>
            </div>

            {/* Salt Okunur Bilgiler */}
            <div className="border-t border-line pt-6">
              <h3 className="text-sm font-semibold text-ink mb-4">Salt Okunur Bilgiler</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3 rounded-lg bg-surface-muted">
                  <p className="text-xs text-ink-soft font-medium">Kullanıcı Kimliği</p>
                  <p className="text-sm font-bold text-ink">{deviceToken.user}</p>
                </div>

                <div className="p-3 rounded-lg bg-surface-muted">
                  <p className="text-xs text-ink-soft font-medium">Cihaz</p>
                  <p className="text-sm font-bold text-ink">{deviceToken.device}</p>
                </div>
              </div>
            </div>

            {/* Editable Fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Platform */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-ink-soft">Platform</label>
                <Select
                  name="platform"
                  value={formData.platform || ""}
                  onChange={handleInputChange}
                  disabled={!canWrite}
                >
                  <option value="">Bir platform seçin</option>
                  {availablePlatforms.map((platform) => (
                    <option key={platform} value={platform}>
                      {platform}
                    </option>
                  ))}
                </Select>
              </div>

              {/* Token */}
              <div className="space-y-2 md:col-span-2">
                <label className="block text-sm font-medium text-ink-soft">Jeton</label>
                <Input
                  type="text"
                  name="token"
                  value={formData.token || ""}
                  onChange={handleInputChange}
                  placeholder="Cihaz jetonunu girin"
                  disabled={!canWrite}
                  className="bg-surface"
                />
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
                  onClick={() => navigate({ to: "/device-tokens" })}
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
    </div>
  );
}

function DeviceTokenEditPage() {
  const { deviceTokenId } = Route.useParams();

  return (
    <ProtectedRoute permission={PERMISSION.deviceTokensRead}>
      <div className="min-h-screen bg-canvas text-ink p-4 sm:p-6">
        <DeviceTokenEditContent deviceTokenId={deviceTokenId} />
      </div>
    </ProtectedRoute>
  );
}
