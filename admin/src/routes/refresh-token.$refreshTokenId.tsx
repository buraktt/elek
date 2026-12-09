import { ProtectedRoute } from "@/components/ProtectedRoute";
import { BackButton } from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorCard } from "@/components/ui/error-card";
import Heading from "@/components/ui/heading";
import { SuccessCard } from "@/components/ui/success-card";
import { useAuth } from "@/contexts/AuthContext";
import { deleteRefreshToken, fetchRefreshToken } from "@/lib/api/refresh-tokens";
import { PERMISSION } from "@/lib/permissions";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader, Trash } from "lucide-react";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/refresh-token/$refreshTokenId")({
  component: RefreshTokenPage,
});

function RefreshTokenContent({ refreshTokenId }: { refreshTokenId: string }) {
  const navigate = useNavigate();
  const { can } = useAuth();
  const [rt, setRt] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchRefreshToken(refreshTokenId);
        setRt(data);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Yenileme jetonu yüklenemedi";
        setError(msg);
        console.error("Error fetching refresh token:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [refreshTokenId]);

  const handleDelete = async () => {
    if (!confirm("Bu yenileme jetonu silinsin mi? Bu işlem ilgili oturumu kapatacaktır.")) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteRefreshToken(refreshTokenId);
      setSuccess("Yenileme jetonu silindi");
      setTimeout(() => navigate({ to: "/refresh-tokens" }), 1000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Yenileme jetonu silinemedi";
      setError(msg);
      console.error("Error deleting refresh token:", err);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <BackButton to="/refresh-tokens" label="Yenileme Jetonlarına Geri Dön" />

        <div className="flex items-center justify-center py-12">
          <div className="flex items-center gap-3">
            <Loader className="w-5 h-5 animate-spin text-accent-ink" />
            <span className="text-ink-faint">Yenileme jetonu yükleniyor...</span>
          </div>
        </div>
      </div>
    );
  }

  if (error && !rt) {
    return (
      <div className="space-y-6">
        <BackButton to="/refresh-tokens" label="Yenileme Jetonlarına Geri Dön" />
        <ErrorCard error={error} />
      </div>
    );
  }

  if (!rt) {
    return (
      <div className="space-y-6">
        <BackButton to="/refresh-tokens" label="Yenileme Jetonlarına Geri Dön" />
        <ErrorCard error="Yenileme jetonu bulunamadı" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackButton to="/refresh-tokens" label="Yenileme Jetonlarına Geri Dön" />
      </div>

      <div>
        <Heading>Yenileme Jetonu</Heading>
        <p className="text-ink-soft mt-2">Yenileme Jetonu Kimliği: {refreshTokenId}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Yenileme Jetonu Ayrıntıları</CardTitle>
          <CardDescription>Bu yenileme jetonunu görüntüleyin ve yönetin</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="border-t border-line pt-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-ink-soft font-medium">Kullanıcı Kimliği</p>
                <p className="text-ink mt-1">{rt.user}</p>
              </div>

              <div>
                <p className="text-ink-soft font-medium">Kullanıcı Aracısı</p>
                <p className="text-ink mt-1">{rt.userAgent}</p>
              </div>

              <div>
                <p className="text-ink-soft font-medium">Oluşturulma Tarihi</p>
                <p className="text-ink mt-1">{new Date(rt.createdAt).toLocaleString("tr-TR")}</p>
              </div>
            </div>
          </div>

          {success && <SuccessCard success={success} />}
          {error && <ErrorCard error={error} />}

          <div className="border-t border-line pt-6 flex gap-3">
            <Button onClick={() => navigate({ to: "/refresh-tokens" })} variant="outline">
              İptal
            </Button>
            {can(PERMISSION.refreshTokensDelete) && (
              <Button
                onClick={handleDelete}
                variant="destructive"
                className="flex items-center gap-2"
                disabled={deleting}
              >
                <Trash className="w-4 h-4" />
                {deleting ? "Siliniyor..." : "Yenileme Jetonunu Sil"}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function RefreshTokenPage() {
  const { refreshTokenId } = Route.useParams() as { refreshTokenId: string };

  return (
    <ProtectedRoute permission={PERMISSION.refreshTokensRead}>
      <div className="min-h-screen bg-canvas text-ink p-4 sm:p-6">
        <RefreshTokenContent refreshTokenId={refreshTokenId} />
      </div>
    </ProtectedRoute>
  );
}
