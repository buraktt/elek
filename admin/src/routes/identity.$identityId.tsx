import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ErrorCard } from "@/components/ui/error-card";
import { Input } from "@/components/ui/input";
import { SuccessCard } from "@/components/ui/success-card";
import {
  fetchIdentity,
  Identity,
  updateIdentity,
} from "@/lib/api/identities";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Loader, Save } from "lucide-react";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/identity/$identityId")({
  component: IdentityEditPage,
});

function IdentityEditContent({ identityId }: { identityId: string }) {
  const navigate = useNavigate();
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
        const errorMessage =
          err instanceof Error ? err.message : "Failed to load identity";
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
        throw new Error("Invalid JSON in data field");
      }

      const updateData = {
        provider,
        identity: identityValue,
        user: userId,
        data: parsedData,
      };

      await updateIdentity(identityId, updateData);
      setSuccess("Identity updated successfully");

      // Update local state
      setIdentity({
        ...identity,
        ...updateData,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to update identity";
      setError(errorMessage);
      console.error("Error updating identity:", err);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate({ to: "/identities" })}
            className="flex items-center gap-2 text-cyan-600 hover:text-cyan-500 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Identities
          </button>
        </div>

        <div className="flex items-center justify-center py-12">
          <div className="flex items-center gap-3">
            <Loader className="w-5 h-5 animate-spin text-cyan-600" />
            <span className="text-gray-400">Loading identity...</span>
          </div>
        </div>
      </div>
    );
  }

  if (error && !identity) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate({ to: "/identities" })}
            className="flex items-center gap-2 text-cyan-600 hover:text-cyan-500 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Identities
          </button>
        </div>

        <ErrorCard error={error} />
      </div>
    );
  }

  if (!identity) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate({ to: "/identities" })}
            className="flex items-center gap-2 text-cyan-600 hover:text-cyan-500 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Identities
          </button>
        </div>

        <ErrorCard error="Identity not found" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate({ to: "/identities" })}
            className="flex items-center gap-2 text-cyan-600 hover:text-cyan-500 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Identities
          </button>
        </div>
      </div>

      {/* Title */}
      <div>
        <h1 className="text-3xl font-bold text-slate-50">Edit Identity</h1>
        <p className="text-gray-400 mt-2">Identity ID: {identityId}</p>
      </div>

      {/* Edit Form */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-start">
            <div className="flex flex-col">
              <CardTitle>Identity Information</CardTitle>
              <CardDescription>
                Edit identity details and authentication provider information.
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
                <label
                  htmlFor="provider"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                >
                  Provider
                </label>
                <Input
                  id="provider"
                  type="text"
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  placeholder="e.g., email, google, facebook"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="identity"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                >
                  Identity
                </label>
                <Input
                  id="identity"
                  type="text"
                  value={identityValue}
                  onChange={(e) => setIdentityValue(e.target.value)}
                  placeholder="e.g., user@example.com"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="userId"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                >
                  User ID
                </label>
                <Input
                  id="userId"
                  type="text"
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder="User ID"
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="data"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
              >
                Additional Data (JSON)
              </label>
              <textarea
                id="data"
                value={data}
                onChange={(e) => setData(e.target.value)}
                placeholder='{"key": "value"}'
                rows={6}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-cyan-600"
              />
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Optional JSON data associated with this identity
              </p>
            </div>

            <div className="border-t border-gray-200 dark:border-gray-700 pt-6 flex gap-3">
              <Button
                type="submit"
                disabled={saving}
                className="bg-cyan-600 hover:bg-cyan-700 text-white"
              >
                {saving ? (
                  <>
                    <Loader className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    Save Changes
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate({ to: "/identities" })}
              >
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Timestamps */}
      <Card>
        <CardHeader>
          <CardTitle>Metadata</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Created At
              </label>
              <p className="text-gray-900 dark:text-white">
                {new Date(identity.createdAt).toLocaleString()}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Updated At
              </label>
              <p className="text-gray-900 dark:text-white">
                {new Date(identity.updatedAt).toLocaleString()}
              </p>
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
    <ProtectedRoute>
      <div className="min-h-screen bg-slate-950 text-slate-50 p-6">
        <IdentityEditContent identityId={identityId} />
      </div>
    </ProtectedRoute>
  );
}