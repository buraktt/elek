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
import { fetchFollowing, updateFollowing } from "@/lib/api/followings";
import { PERMISSION } from "@/lib/permissions";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader, Save } from "lucide-react";
import { useEffect, useState } from "react";

interface Following {
  _id: string;
  user: string;
  type: "question" | "user";
  parent: string;
  createdAt: string;
}

export const Route = createFileRoute("/following/$followingId")({
  component: FollowingEditPage,
});

function FollowingEditContent({ followingId }: { followingId: string }) {
  const { can } = useAuth();
  // Without the write permission the page stays readable and the form is frozen.
  const canWrite = can(PERMISSION.followingsWrite);
  const navigate = useNavigate();
  const [following, setFollowing] = useState<Following | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<Partial<Following>>({});

  // Fetch following on mount
  useEffect(() => {
    const fetchFollowingData = async () => {
      setLoading(true);
      setError(null);
      try {
        const followingData = await fetchFollowing(followingId);
        setFollowing(followingData);
        setFormData({
          user: followingData.user,
          type: followingData.type,
          parent: followingData.parent,
        });
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Takip yüklenemedi";
        setError(errorMessage);
        console.error("Error fetching following:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchFollowingData();
  }, [followingId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.user?.trim()) {
      setError("Kullanıcı gereklidir");
      return;
    }
    if (!formData.type) {
      setError("Tür gereklidir");
      return;
    }
    if (!formData.parent?.trim()) {
      setError("Üst öğe gereklidir");
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const updatedFollowing = await updateFollowing(followingId, formData);
      setFollowing(updatedFollowing);
      setSuccess("Takip başarıyla güncellendi");
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Takip güncellenemedi";
      setError(errorMessage);
      console.error("Error updating following:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleInputChange = (field: keyof Following, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex items-center gap-3">
          <Loader className="w-6 h-6 animate-spin text-accent-ink" />
          <span className="text-ink-faint">Takip yükleniyor...</span>
        </div>
      </div>
    );
  }

  if (error && !following) {
    return (
      <div className="min-h-screen bg-canvas text-ink p-4 sm:p-6">
        <ErrorCard error={error} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackButton to="/followings" label="Takiplere Geri Dön" />
      </div>

      {/* Title */}
      <div>
        <Heading>Takibi Düzenle</Heading>
        <p className="text-ink-soft mt-2">Takip ID: {followingId}</p>
      </div>

      {/* Success/Error Messages */}
      {success && <SuccessCard success={success} />}
      {error && <ErrorCard error={error} />}

      {/* Following Form */}
      <Card>
        <CardHeader>
          <CardTitle>Takip Ayrıntıları</CardTitle>
          <CardDescription>Takip ilişkisini düzenleyin</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Timestamps */}
            <div className="border-t border-line pt-6">
              <h3 className="text-sm font-semibold text-ink mb-4">Zaman Damgaları</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-ink-soft font-medium">Oluşturulma Tarihi</p>
                  <p className="text-ink mt-1">
                    {following ? new Date(following.createdAt).toLocaleString("tr-TR") : ""}
                  </p>
                </div>
              </div>
            </div>

            {/* Editable Fields */}
            <div className="grid grid-cols-1 gap-6">
              {/* User */}
              <div>
                <label className="block text-sm font-medium text-ink mb-2">Kullanıcı</label>
                <Input
                  value={formData.user || ""}
                  onChange={(e) => handleInputChange("user", e.target.value)}
                  placeholder="Kullanıcı ID girin..."
                  disabled={!canWrite}
                />
              </div>

              {/* Type */}
              <div>
                <label className="block text-sm font-medium text-ink mb-2">Tür</label>
                <Select
                  value={formData.type || ""}
                  onChange={(e) => handleInputChange("type", e.target.value)}
                  disabled={!canWrite}
                >
                  <option value="">Tür seçin...</option>
                  <option value="question">Soru</option>
                  <option value="user">Kullanıcı</option>
                </Select>
              </div>

              {/* Parent */}
              <div>
                <label className="block text-sm font-medium text-ink mb-2">Üst Öğe</label>
                <Input
                  value={formData.parent || ""}
                  onChange={(e) => handleInputChange("parent", e.target.value)}
                  placeholder="Üst öğe ID girin..."
                  disabled={!canWrite}
                />
              </div>
            </div>

            {/* Form Actions; hidden without the write permission */}
            {canWrite && (
              <div className="border-t border-line pt-6 flex gap-3">
                <Button type="submit" disabled={saving} className="flex items-center gap-2">
                  {saving ? (
                    <Loader className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  {saving ? "Kaydediliyor..." : "Değişiklikleri Kaydet"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate({ to: "/followings" })}
                >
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

function FollowingEditPage() {
  const { followingId } = Route.useParams();
  return (
    <ProtectedRoute permission={PERMISSION.followingsRead}>
      <div className="min-h-screen bg-canvas text-ink p-4 sm:p-6">
        <FollowingEditContent followingId={followingId} />
      </div>
    </ProtectedRoute>
  );
}
