import { ProtectedRoute } from "@/components/ProtectedRoute";
import { BackButton } from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorCard } from "@/components/ui/error-card";
import Heading from "@/components/ui/heading";
import { Input } from "@/components/ui/input";
import { SuccessCard } from "@/components/ui/success-card";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Key, Loader, XCircle } from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/change-password")({
  component: ChangePasswordPage,
});

function ChangePasswordContent() {
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError("Tüm alanlar zorunludur");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Yeni parola ve onayı eşleşmiyor");
      return;
    }

    setLoading(true);
    try {
      const res = await fetchWithAuth("/api/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Parola değiştirilemedi");
      }

      setSuccess("Parola başarıyla değiştirildi");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      setTimeout(() => {
        setSuccess(null);
      }, 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Parola değiştirilemedi");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackButton to="/" label="Geri" />
      </div>

      <div>
        <Heading>Parolayı Değiştir</Heading>
        <p className="text-ink-soft mt-2">Hesap parolanızı güncelleyin</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Parolayı Değiştir</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {success && <SuccessCard success={success} />}
            {error && <ErrorCard error={error} />}

            <div className="space-y-2">
              <label className="block text-sm font-medium text-ink-soft">Mevcut Parola</label>
              <Input
                type="password"
                name="currentPassword"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Mevcut parolayı girin"
                className="bg-surface"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-ink-soft">Yeni Parola</label>
              <Input
                type="password"
                name="newPassword"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Yeni parolayı girin"
                className="bg-surface"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-ink-soft">
                Yeni Parolayı Onayla
              </label>
              <Input
                type="password"
                name="confirmPassword"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Yeni parolayı onaylayın"
                className="bg-surface"
              />
            </div>

            <div className="flex gap-3 pt-6">
              <Button type="submit" disabled={loading} className="flex items-center gap-2">
                {loading ? (
                  <>
                    <Loader className="w-4 h-4 animate-spin" />
                    Değiştiriliyor...
                  </>
                ) : (
                  <>
                    <Key className="w-4 h-4" />
                    Parolayı Değiştir
                  </>
                )}
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => navigate({ to: "/" } as any)}
                className="flex items-center gap-2"
              >
                <XCircle className="w-4 h-4" />
                İptal
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function ChangePasswordPage() {
  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-canvas text-ink p-4 sm:p-6">
        <ChangePasswordContent />
      </div>
    </ProtectedRoute>
  );
}
