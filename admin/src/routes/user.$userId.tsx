import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  fetchUser,
  fetchUserIdentities,
  Identity,
  updateUser,
} from "@/lib/api/users";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle,
  Loader,
  Save,
  XCircle,
} from "lucide-react";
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
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<Partial<User>>({});
  const [identities, setIdentities] = useState<Identity[]>([]);
  const [identitiesLoading, setIdentitiesLoading] = useState(false);

  // Helper function to generate profile image URL
  const getProfileImageUrl = (
    profileImage: string | undefined,
    isThumbnail: boolean = false
  ) => {
    if (!profileImage) return "";
    let filename = profileImage;
    if (isThumbnail) {
      const lastDotIndex = profileImage.lastIndexOf(".");
      if (lastDotIndex !== -1) {
        const name = profileImage.substring(0, lastDotIndex);
        const ext = profileImage.substring(lastDotIndex);
        filename = `${name}_t${ext}`;
      }
    }
    return `${import.meta.env.VITE_S3_PUBLIC_URL || ""}/${filename}`;
  };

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
        const errorMessage =
          err instanceof Error ? err.message : "Failed to load user";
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

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    const newValue =
      type === "checkbox" ? (e.target as HTMLInputElement).checked : value;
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
        birthdate: formData.birthdate
          ? new Date(formData.birthdate).toISOString()
          : undefined,
        isActive: formData.isActive,
        isProfileImageSafe: formData.isProfileImageSafe,
      };

      const updatedUser = await updateUser(userId, dataToUpdate);
      setUser(updatedUser);
      setSuccess("User updated successfully!");

      setTimeout(() => {
        setSuccess(null);
      }, 3000);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to update user";
      setError(errorMessage);
      console.error("Error updating user:", err);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate({ to: "/users" })}
            className="flex items-center gap-2 text-cyan-600 hover:text-cyan-500 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Users
          </button>
        </div>

        <div className="flex items-center justify-center py-12">
          <div className="flex items-center gap-3">
            <Loader className="w-5 h-5 animate-spin text-cyan-600" />
            <span className="text-gray-400">Loading user...</span>
          </div>
        </div>
      </div>
    );
  }

  if (error && !user) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate({ to: "/users" })}
            className="flex items-center gap-2 text-cyan-600 hover:text-cyan-500 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Users
          </button>
        </div>

        <Card className="border-red-200 dark:border-red-800">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <p>{error}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate({ to: "/users" })}
            className="flex items-center gap-2 text-cyan-600 hover:text-cyan-500 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Users
          </button>
        </div>

        <Card className="border-red-200 dark:border-red-800">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <p>User not found</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate({ to: "/users" })}
            className="flex items-center gap-2 text-cyan-600 hover:text-cyan-500 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Users
          </button>
        </div>
      </div>

      {/* Title */}
      <div>
        <h1 className="text-3xl font-bold text-slate-50">Edit User</h1>
        <p className="text-gray-400 mt-2">User ID: {userId}</p>
      </div>

      {/* Edit Form */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-start">
            <div className="flex flex-col">
              <CardTitle>User Information</CardTitle>
              <CardDescription>
                Edit basic user information. Some fields are read-only.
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
                  alt="Profile"
                  className="w-12 h-12 rounded-full object-cover hover:opacity-80 transition-opacity"
                />
              </a>
            )}
          </div>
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
                    {new Date(user.createdAt).toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-gray-600 dark:text-gray-400 font-medium">
                    Last Updated
                  </p>
                  <p className="text-gray-900 dark:text-gray-100 mt-1">
                    {new Date(user.updatedAt).toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
            {/* Form Divider */}
            <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
                Read-Only Statistics
              </h3>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-3 rounded-lg bg-gray-50 dark:bg-slate-900">
                  <p className="text-xs text-gray-600 dark:text-gray-400 font-medium">
                    Votes
                  </p>
                  <p className="text-lg font-bold text-gray-900 dark:text-gray-100">
                    {user.votes}
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-gray-50 dark:bg-slate-900">
                  <p className="text-xs text-gray-600 dark:text-gray-400 font-medium">
                    Skips
                  </p>
                  <p className="text-lg font-bold text-gray-900 dark:text-gray-100">
                    {user.skips}
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-gray-50 dark:bg-slate-900">
                  <p className="text-xs text-gray-600 dark:text-gray-400 font-medium">
                    Likes
                  </p>
                  <p className="text-lg font-bold text-gray-900 dark:text-gray-100">
                    {user.likes}
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-gray-50 dark:bg-slate-900">
                  <p className="text-xs text-gray-600 dark:text-gray-400 font-medium">
                    Dislikes
                  </p>
                  <p className="text-lg font-bold text-gray-900 dark:text-gray-100">
                    {user.dislikes}
                  </p>
                </div>
              </div>
            </div>

            {/* Editable Fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Name */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Name
                </label>
                <Input
                  type="text"
                  name="name"
                  value={formData.name || ""}
                  onChange={handleInputChange}
                  placeholder="Enter user name"
                  className="bg-white dark:bg-slate-900"
                />
              </div>

              {/* Birthdate */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Birthdate
                </label>
                <Input
                  type="date"
                  name="birthdate"
                  value={formData.birthdate || ""}
                  onChange={handleInputChange}
                  className="bg-white dark:bg-slate-900"
                />
              </div>

              {/* isActive Status */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Active Status
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="isActive"
                    name="isActive"
                    checked={formData.isActive ?? true}
                    onChange={handleInputChange}
                    className="w-4 h-4 text-cyan-600 bg-gray-100 border-gray-300 rounded focus:ring-cyan-600 dark:focus:ring-cyan-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                  />
                  <label
                    htmlFor="isActive"
                    className="text-sm text-gray-700 dark:text-gray-300"
                  >
                    Active
                  </label>
                </div>
              </div>

              {/* Profile Image Safe */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Profile Image Safety
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="isProfileImageSafe"
                    name="isProfileImageSafe"
                    checked={formData.isProfileImageSafe ?? true}
                    onChange={handleInputChange}
                    className="w-4 h-4 text-cyan-600 bg-gray-100 border-gray-300 rounded focus:ring-cyan-600 dark:focus:ring-cyan-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                  />
                  <label
                    htmlFor="isProfileImageSafe"
                    className="text-sm text-gray-700 dark:text-gray-300"
                  >
                    Safe
                  </label>
                </div>
              </div>
            </div>

            {/* Success Message */}
            {success && (
              <Card className="border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3 text-green-600 dark:text-green-400">
                    <CheckCircle className="w-5 h-5 flex-shrink-0" />
                    <p>{success}</p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Error Message */}
            {error && (
              <Card className="border-red-200 dark:border-red-800">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
                    <AlertCircle className="w-5 h-5 flex-shrink-0" />
                    <p>{error}</p>
                  </div>
                </CardContent>
              </Card>
            )}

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
                onClick={() => navigate({ to: "/users" })}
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

      {/* Identities Section */}
      <Card>
        <CardHeader>
          <CardTitle>User Identities</CardTitle>
          <CardDescription>
            Authentication identities linked to this user account.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {identitiesLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="flex items-center gap-3">
                <Loader className="w-5 h-5 animate-spin text-cyan-600" />
                <span className="text-gray-400">Loading identities...</span>
              </div>
            </div>
          ) : identities.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-400">
                No identities found for this user.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {identities.map((identity) => (
                <div
                  key={identity._id}
                  className="border border-gray-200 dark:border-gray-700 rounded-lg p-4"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          Provider:
                        </span>
                        <span className="px-2 py-1 bg-cyan-100 dark:bg-cyan-900 text-cyan-800 dark:text-cyan-200 rounded text-xs font-medium">
                          {identity.provider}
                        </span>
                      </div>
                      <div className="mb-2">
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          Identity:
                        </span>
                        <span className="ml-2 text-gray-900 dark:text-gray-100">
                          {identity.identity}
                        </span>
                      </div>
                      {identity.data && (
                        <div className="mb-2">
                          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                            Additional Data:
                          </span>
                          <pre className="mt-1 text-xs text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-slate-900 p-2 rounded overflow-x-auto">
                            {JSON.stringify(identity.data, null, 2)}
                          </pre>
                        </div>
                      )}
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        Created: {new Date(identity.createdAt).toLocaleString()}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function UserEditPage() {
  const { userId } = Route.useParams();

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-slate-950 text-slate-50 p-6">
        <UserEditContent userId={userId} />
      </div>
    </ProtectedRoute>
  );
}
