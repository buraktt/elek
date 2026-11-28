import { ProtectedRoute } from "@/components/ProtectedRoute";
import { BackButton } from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { ErrorCard } from "@/components/ui/error-card";
import Heading from "@/components/ui/heading";
import { Input } from "@/components/ui/input";
import { SuccessCard } from "@/components/ui/success-card";
import { fetchFollowing, updateFollowing } from "@/lib/api/followings";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Heart, Loader, Save } from "lucide-react";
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
        const errorMessage =
          err instanceof Error ? err.message : "Failed to load following";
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
      setError("User is required");
      return;
    }
    if (!formData.type) {
      setError("Type is required");
      return;
    }
    if (!formData.parent?.trim()) {
      setError("Parent is required");
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const updatedFollowing = await updateFollowing(followingId, formData);
      setFollowing(updatedFollowing);
      setSuccess("Following updated successfully");
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to update following";
      setError(errorMessage);
      console.error("Error updating following:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleInputChange = (
    field: keyof Following,
    value: string
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex items-center gap-3">
          <Loader className="w-6 h-6 animate-spin text-cyan-600" />
          <span className="text-gray-400">Loading following...</span>
        </div>
      </div>
    );
  }

  if (error && !following) {
    return (
  <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-50 p-6">
        <ErrorCard error={error} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <BackButton to="/followings" label="Back to Followings" />
      </div>

      {/* Title */}
      <div>
        <div className="flex items-center gap-3">
          <Heart className="w-8 h-8 text-cyan-600" />
            <Heading>Edit Following</Heading>
        </div>
        <p className="text-gray-400 mt-2">Following ID: {followingId}</p>
      </div>

      {/* Success/Error Messages */}
      {success && <SuccessCard success={success} />}
      {error && <ErrorCard error={error} />}

      {/* Following Form */}
      <Card>
        <CardHeader>
          <CardTitle>Following Details</CardTitle>
          <CardDescription>
            Edit the following relationship
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Timestamps */}
            <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
                Timestamps
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-gray-600 dark:text-gray-400 font-medium">
                    Created At
                  </p>
                  <p className="text-gray-900 dark:text-gray-100 mt-1">
                    {following
                      ? new Date(following.createdAt).toLocaleString()
                      : ""}
                  </p>
                </div>
              </div>
            </div>

            {/* Editable Fields */}
            <div className="grid grid-cols-1 gap-6">
              {/* User */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  User
                </label>
                <Input
                  value={formData.user || ""}
                  onChange={(e) => handleInputChange("user", e.target.value)}
                  placeholder="Enter user ID..."
                />
              </div>

              {/* Type */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Type
                </label>
                <select
                  value={formData.type || ""}
                  onChange={(e) => handleInputChange("type", e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-600"
                >
                  <option value="">Select type...</option>
                  <option value="question">Question</option>
                  <option value="user">User</option>
                </select>
              </div>

              {/* Parent */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Parent
                </label>
                <Input
                  value={formData.parent || ""}
                  onChange={(e) => handleInputChange("parent", e.target.value)}
                  placeholder="Enter parent ID..."
                />
              </div>
            </div>

            {/* Form Actions */}
            <div className="border-t border-gray-200 dark:border-gray-700 pt-6 flex gap-3">
              <Button
                type="submit"
                disabled={saving}
                className="bg-cyan-600 hover:bg-cyan-700 text-white flex items-center gap-2"
              >
                {saving ? (
                  <Loader className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                {saving ? "Saving..." : "Save Changes"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate({ to: "/followings" })}
              >
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function FollowingEditPage() {
  const { followingId } = Route.useParams();
  return (
    <ProtectedRoute>
  <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-50 p-6">
        <FollowingEditContent followingId={followingId} />
      </div>
    </ProtectedRoute>
  );
}