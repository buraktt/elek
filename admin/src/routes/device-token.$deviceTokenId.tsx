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
  DeviceToken,
  fetchAvailablePlatforms,
  fetchDeviceToken,
  updateDeviceToken,
} from "@/lib/api/device-tokens";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Loader, Save, XCircle } from "lucide-react";
import { useEffect, useState } from "react";

export const Route = createFileRoute('/device-token/$deviceTokenId')({
  component: DeviceTokenEditPage,
});

function DeviceTokenEditContent({ deviceTokenId }: { deviceTokenId: string }) {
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
        const errorMessage =
          err instanceof Error ? err.message : "Failed to load device token";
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

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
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
      setSuccess("Device token updated successfully!");

      setTimeout(() => {
        setSuccess(null);
      }, 3000);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to update device token";
      setError(errorMessage);
      console.error("Error updating device token:", err);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate({ to: "/device-tokens" })}
            className="flex items-center gap-2 text-cyan-600 hover:text-cyan-500 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Device Tokens
          </button>
        </div>

        <div className="flex items-center justify-center py-12">
          <div className="flex items-center gap-3">
            <Loader className="w-5 h-5 animate-spin text-cyan-600" />
            <span className="text-gray-400">Loading device token...</span>
          </div>
        </div>
      </div>
    );
  }

  if (error && !deviceToken) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate({ to: "/device-tokens" })}
            className="flex items-center gap-2 text-cyan-600 hover:text-cyan-500 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Device Tokens
          </button>
        </div>

        <ErrorCard error={error} />
      </div>
    );
  }

  if (!deviceToken) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate({ to: "/device-tokens" })}
            className="flex items-center gap-2 text-cyan-600 hover:text-cyan-500 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Device Tokens
          </button>
        </div>

        <ErrorCard error="Device token not found" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate({ to: "/device-tokens" })}
            className="flex items-center gap-2 text-cyan-600 hover:text-cyan-500 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Device Tokens
          </button>
        </div>
      </div>

      {/* Title */}
      <div>
        <h1 className="text-3xl font-bold text-slate-50">Edit Device Token</h1>
        <p className="text-gray-400 mt-2">Device Token ID: {deviceTokenId}</p>
      </div>

      {/* Edit Form */}
      <Card>
        <CardHeader>
          <CardTitle>Device Token Information</CardTitle>
          <CardDescription>
            Edit device token details. Some fields are read-only.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Timestamps */}
            <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-gray-600 dark:text-gray-400 font-medium">
                    Created At
                  </p>
                  <p className="text-gray-900 dark:text-gray-100 mt-1">
                    {new Date(deviceToken.createdAt).toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-gray-600 dark:text-gray-400 font-medium">
                    Last Updated
                  </p>
                  <p className="text-gray-900 dark:text-gray-100 mt-1">
                    {new Date(deviceToken.updatedAt).toLocaleString()}
                  </p>
                </div>
              </div>
            </div>

            {/* Read-Only Information */}
            <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
                Read-Only Information
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3 rounded-lg bg-gray-50 dark:bg-slate-900">
                  <p className="text-xs text-gray-600 dark:text-gray-400 font-medium">
                    User ID
                  </p>
                  <p className="text-sm font-bold text-gray-900 dark:text-gray-100">
                    {deviceToken.user}
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-gray-50 dark:bg-slate-900">
                  <p className="text-xs text-gray-600 dark:text-gray-400 font-medium">
                    Device
                  </p>
                  <p className="text-sm font-bold text-gray-900 dark:text-gray-100">
                    {deviceToken.device}
                  </p>
                </div>
              </div>
            </div>

            {/* Editable Fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Platform */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Platform
                </label>
                <select
                  name="platform"
                  value={formData.platform || ""}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-cyan-600 focus:border-cyan-600 bg-white dark:bg-slate-900 text-gray-900 dark:text-gray-100"
                >
                  <option value="">Select a platform</option>
                  {availablePlatforms.map((platform) => (
                    <option key={platform} value={platform}>
                      {platform}
                    </option>
                  ))}
                </select>
              </div>

              {/* Token */}
              <div className="space-y-2 md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Token
                </label>
                <Input
                  type="text"
                  name="token"
                  value={formData.token || ""}
                  onChange={handleInputChange}
                  placeholder="Enter device token"
                  className="bg-white dark:bg-slate-900"
                />
              </div>
            </div>

            {/* Success Message */}
            {success && <SuccessCard success={success} />}

            {/* Error Message */}
            {error && <ErrorCard error={error} />}

            {/* Form Actions */}
            <div className="border-t border-gray-200 dark:border-gray-700 pt-6 flex gap-3">
              <Button
                type="submit"
                disabled={saving}
                className="bg-cyan-600 hover:bg-cyan-700 text-white flex items-center gap-2"
              >
                {saving ? (
                  <>
                    <Loader className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Changes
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
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function DeviceTokenEditPage() {
  const { deviceTokenId } = Route.useParams();

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-slate-950 text-slate-50 p-6">
        <DeviceTokenEditContent deviceTokenId={deviceTokenId} />
      </div>
    </ProtectedRoute>
  );
}
