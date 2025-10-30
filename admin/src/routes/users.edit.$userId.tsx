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

interface Category {
  _id: string;
  isActive: boolean;
  lastQuestionId?: string;
}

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
  categories: Category[];
  createdAt: string;
  updatedAt: string;
}

export const Route = createFileRoute("/users/edit/$userId")({
  component: UserEditPage,
});

async function fetchUser(userId: string): Promise<User> {
  const response = await fetch(`/api/users/edit/${userId}`);
  if (!response.ok) throw new Error("Failed to fetch user");
  return response.json();
}

async function updateUser(
  userId: string,
  userData: Partial<User>
): Promise<User> {
  const response = await fetch(`/api/users/edit/${userId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(userData),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || "Failed to update user");
  }
  return response.json();
}

function UserEditContent({ userId }: { userId: string }) {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<Partial<User>>({});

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

    fetchUserData();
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

      {/* Edit Form */}
      <Card>
        <CardHeader>
          <CardTitle>User Information</CardTitle>
          <CardDescription>
            Edit basic user information. Some fields are read-only.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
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
                  <select
                    name="isActive"
                    value={formData.isActive ? "true" : "false"}
                    onChange={handleInputChange}
                    className="px-3 py-2 rounded-md border border-slate-200 bg-white dark:bg-slate-950 dark:border-slate-800 text-slate-950 dark:text-slate-50"
                  >
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                  </select>
                </div>
              </div>

              {/* Profile Image Safe */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Profile Image Safety
                </label>
                <div className="flex items-center gap-3">
                  <select
                    name="isProfileImageSafe"
                    value={formData.isProfileImageSafe ? "true" : "false"}
                    onChange={handleInputChange}
                    className="px-3 py-2 rounded-md border border-slate-200 bg-white dark:bg-slate-950 dark:border-slate-800 text-slate-950 dark:text-slate-50"
                  >
                    <option value="true">Safe</option>
                    <option value="false">Not Safe</option>
                  </select>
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

            {/* Categories Overview */}
            <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
                Categories ({user.categories.length})
              </h3>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {user.categories.map((category) => (
                  <div
                    key={category._id}
                    className={`p-3 rounded-lg text-sm font-medium transition-colors ${
                      category.isActive
                        ? "bg-cyan-100 dark:bg-cyan-900 text-cyan-900 dark:text-cyan-100"
                        : "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300"
                    }`}
                  >
                    <div className="font-semibold">{category._id}</div>
                    {category.lastQuestionId && (
                      <div className="text-xs opacity-75 mt-1">
                        Q: {category.lastQuestionId}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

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
