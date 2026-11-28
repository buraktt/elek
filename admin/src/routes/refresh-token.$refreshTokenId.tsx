import { ProtectedRoute } from "@/components/ProtectedRoute";
import { BackButton } from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorCard } from "@/components/ui/error-card";
import Heading from "@/components/ui/heading";
import { SuccessCard } from "@/components/ui/success-card";
import { deleteRefreshToken, fetchRefreshToken } from "@/lib/api/refresh-tokens";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader, Trash } from "lucide-react";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/refresh-token/$refreshTokenId")({
  component: RefreshTokenPage,
});

function RefreshTokenContent({ refreshTokenId }: { refreshTokenId: string }) {
  const navigate = useNavigate();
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
        const msg = err instanceof Error ? err.message : "Failed to load refresh token";
        setError(msg);
        console.error("Error fetching refresh token:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [refreshTokenId]);

  const handleDelete = async () => {
    if (!confirm("Delete this refresh token? This will log out the associated session.")) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteRefreshToken(refreshTokenId);
      setSuccess("Refresh token deleted");
      setTimeout(() => navigate({ to: "/refresh-tokens" }), 1000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to delete refresh token";
      setError(msg);
      console.error("Error deleting refresh token:", err);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <BackButton to="/refresh-tokens" label="Back to Refresh Tokens" />

        <div className="flex items-center justify-center py-12">
          <div className="flex items-center gap-3">
            <Loader className="w-5 h-5 animate-spin text-cyan-600" />
            <span className="text-gray-400">Loading refresh token...</span>
          </div>
        </div>
      </div>
    );
  }

  if (error && !rt) {
    return (
      <div className="space-y-6">
        <BackButton to="/refresh-tokens" label="Back to Refresh Tokens" />
        <ErrorCard error={error} />
      </div>
    );
  }

  if (!rt) {
    return (
      <div className="space-y-6">
        <BackButton to="/refresh-tokens" label="Back to Refresh Tokens" />
        <ErrorCard error="Refresh token not found" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <BackButton to="/refresh-tokens" label="Back to Refresh Tokens" />
      </div>

      <div>
        <Heading>Refresh Token</Heading>
        <p className="text-gray-400 mt-2">Refresh Token ID: {refreshTokenId}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Refresh Token Details</CardTitle>
          <CardDescription>View and manage this refresh token</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-600 dark:text-gray-400 font-medium">User ID</p>
                <p className="text-gray-900 dark:text-gray-100 mt-1">{rt.user}</p>
              </div>

              <div>
                <p className="text-gray-600 dark:text-gray-400 font-medium">User Agent</p>
                <p className="text-gray-900 dark:text-gray-100 mt-1">{rt.userAgent}</p>
              </div>

              <div>
                <p className="text-gray-600 dark:text-gray-400 font-medium">Created At</p>
                <p className="text-gray-900 dark:text-gray-100 mt-1">
                  {new Date(rt.createdAt).toLocaleString()}
                </p>
              </div>
            </div>
          </div>

          {success && <SuccessCard success={success} />}
          {error && <ErrorCard error={error} />}

          <div className="border-t border-gray-200 dark:border-gray-700 pt-6 flex gap-3">
            <Button onClick={() => navigate({ to: "/refresh-tokens" })} variant="outline">
              Cancel
            </Button>
            <Button onClick={handleDelete} className="flex items-center gap-2" disabled={deleting}>
              <Trash className="w-4 h-4" />
              {deleting ? "Deleting..." : "Delete Refresh Token"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function RefreshTokenPage() {
  const { refreshTokenId } = Route.useParams() as { refreshTokenId: string };

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-50 p-6">
        <RefreshTokenContent refreshTokenId={refreshTokenId} />
      </div>
    </ProtectedRoute>
  );
}
