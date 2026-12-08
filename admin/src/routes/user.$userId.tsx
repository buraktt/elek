import { Badge } from "@/components/ui/badge";
import { Heading } from "@/components/ui/heading";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { BackButton } from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorCard } from "@/components/ui/error-card";
import { Input } from "@/components/ui/input";
import { SuccessCard } from "@/components/ui/success-card";
import { useAuth } from "@/contexts/AuthContext";
import { deleteUser, fetchUser, fetchUserIdentities, updateUser } from "@/lib/api/users";
import { PERMISSION } from "@/lib/permissions";
import { Identity } from "@/lib/types";
import { fallbackToFullImage, getProfileImageUrl } from "@/lib/utils";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader, Save, Trash2, XCircle } from "lucide-react";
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
  const { can } = useAuth();
  // Without the write permission the page stays readable and the form is frozen.
  const canWrite = can(PERMISSION.usersWrite);
  const canDelete = can(PERMISSION.usersDelete);
  const [deleting, setDeleting] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<Partial<User>>({});
  const [identities, setIdentities] = useState<Identity[]>([]);
  const [identitiesLoading, setIdentitiesLoading] = useState(false);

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
        const errorMessage = err instanceof Error ? err.message : "Failed to load user";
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

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const newValue = type === "checkbox" ? (e.target as HTMLInputElement).checked : value;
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
        birthdate: formData.birthdate ? new Date(formData.birthdate).toISOString() : undefined,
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
      const errorMessage = err instanceof Error ? err.message : "Failed to update user";
      setError(errorMessage);
      console.error("Error updating user:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (
      !window.confirm(
        `Delete user "${user?.name || userId}" and all of their data (identities, votes, comments, sessions, devices)? This cannot be undone.`,
      )
    ) {
      return;
    }
    setDeleting(true);
    setError(null);
    setSuccess(null);
    try {
      await deleteUser(userId);
      navigate({ to: "/users" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete user");
      console.error("Error deleting user:", err);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <BackButton to="/users" label="Back to Users" />

        <div className="flex items-center justify-center py-12">
          <div className="flex items-center gap-3">
            <Loader className="w-5 h-5 animate-spin text-accent-ink" />
            <span className="text-ink-faint">Loading user...</span>
          </div>
        </div>
      </div>
    );
  }

  if (error && !user) {
    return (
      <div className="space-y-6">
        <BackButton to="/users" label="Back to Users" />

        <ErrorCard error={error} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="space-y-6">
        <BackButton to="/users" label="Back to Users" />

        <ErrorCard error="User not found" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <BackButton to="/users" label="Back to Users" />
      </div>

      {/* Title */}
      <div>
        <Heading>Edit User</Heading>
        <p className="text-ink-soft mt-2">User ID: {userId}</p>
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
                  onError={fallbackToFullImage(user.profileImage)}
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
            <div className="border-t border-line pt-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-ink-soft font-medium">Created At</p>
                  <p className="text-ink mt-1">{new Date(user.createdAt).toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-ink-soft font-medium">Last Updated</p>
                  <p className="text-ink mt-1">{new Date(user.updatedAt).toLocaleString()}</p>
                </div>
              </div>
            </div>
            {/* Form Divider */}
            <div className="border-t border-line pt-6">
              <h3 className="text-sm font-semibold text-ink mb-4">Read-Only Statistics</h3>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-3 rounded-lg bg-surface-muted">
                  <p className="text-xs text-ink-soft font-medium">Votes</p>
                  <p className="text-lg font-bold text-ink">{user.votes}</p>
                </div>

                <div className="p-3 rounded-lg bg-surface-muted">
                  <p className="text-xs text-ink-soft font-medium">Skips</p>
                  <p className="text-lg font-bold text-ink">{user.skips}</p>
                </div>

                <div className="p-3 rounded-lg bg-surface-muted">
                  <p className="text-xs text-ink-soft font-medium">Likes</p>
                  <p className="text-lg font-bold text-ink">{user.likes}</p>
                </div>

                <div className="p-3 rounded-lg bg-surface-muted">
                  <p className="text-xs text-ink-soft font-medium">Dislikes</p>
                  <p className="text-lg font-bold text-ink">{user.dislikes}</p>
                </div>
              </div>
            </div>

            {/* Editable Fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Name */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-ink-soft">Name</label>
                <Input
                  type="text"
                  name="name"
                  value={formData.name || ""}
                  onChange={handleInputChange}
                  placeholder="Enter user name"
                  disabled={!canWrite}
                  className="bg-surface"
                />
              </div>

              {/* Birthdate */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-ink-soft">Birthdate</label>
                <Input
                  type="date"
                  name="birthdate"
                  value={formData.birthdate || ""}
                  onChange={handleInputChange}
                  disabled={!canWrite}
                  className="bg-surface"
                />
              </div>

              {/* isActive Status */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-ink-soft">Active Status</label>
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="isActive"
                    name="isActive"
                    checked={formData.isActive ?? true}
                    onChange={handleInputChange}
                    disabled={!canWrite}
                    className="w-4 h-4 text-accent-ink bg-surface-muted border-line rounded"
                  />
                  <label htmlFor="isActive" className="text-sm text-ink">
                    Active
                  </label>
                </div>
              </div>

              {/* Profile Image Safe */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-ink-soft">
                  Profile Image Safety
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="isProfileImageSafe"
                    name="isProfileImageSafe"
                    checked={formData.isProfileImageSafe ?? true}
                    onChange={handleInputChange}
                    disabled={!canWrite}
                    className="w-4 h-4 text-accent-ink bg-surface-muted border-line rounded"
                  />
                  <label htmlFor="isProfileImageSafe" className="text-sm text-ink">
                    Safe
                  </label>
                </div>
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
            )}
          </form>
        </CardContent>
      </Card>

      {/* Identities Section */}
      <Card>
        <CardHeader>
          <CardTitle>User Identities</CardTitle>
          <CardDescription>Authentication identities linked to this user account.</CardDescription>
        </CardHeader>
        <CardContent>
          {identitiesLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="flex items-center gap-3">
                <Loader className="w-5 h-5 animate-spin text-accent-ink" />
                <span className="text-ink-faint">Loading identities...</span>
              </div>
            </div>
          ) : identities.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-ink-soft">No identities found for this user.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {identities.map((identity) => (
                <div key={identity._id} className="border border-line rounded-lg p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-sm font-medium text-ink-soft">Provider:</span>
                        <Badge variant="accent">{identity.provider}</Badge>
                      </div>
                      <div className="mb-2">
                        <span className="text-sm font-medium text-ink-soft">Identity:</span>
                        <span className="ml-2 text-ink">{identity.identity}</span>
                      </div>
                      {identity.data && (
                        <div className="mb-2">
                          <span className="text-sm font-medium text-ink-soft">
                            Additional Data:
                          </span>
                          <pre className="mt-1 text-xs text-ink-soft bg-surface-muted p-2 rounded overflow-x-auto">
                            {JSON.stringify(identity.data, null, 2)}
                          </pre>
                        </div>
                      )}
                      <div className="text-xs text-ink-soft">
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

      {canDelete && (
        <Card>
          <CardHeader>
            <CardTitle>Delete User</CardTitle>
            <CardDescription>
              Permanently removes the user with their identities, votes, comments, reactions,
              followings, devices and sessions. Uploaded images stay in storage. This cannot be
              undone.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDelete}
              disabled={deleting}
              className="flex items-center gap-2"
            >
              {deleting ? (
                <Loader className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4" />
              )}
              Delete User
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function UserEditPage() {
  const { userId } = Route.useParams();

  return (
    <ProtectedRoute permission={PERMISSION.usersRead}>
      <div className="min-h-screen bg-canvas text-ink p-6">
        <UserEditContent userId={userId} />
      </div>
    </ProtectedRoute>
  );
}
