import { ProtectedRoute } from "@/components/ProtectedRoute";
import { BackButton } from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorCard } from "@/components/ui/error-card";
import Heading from "@/components/ui/heading";
import { Input } from "@/components/ui/input";
import { SuccessCard } from "@/components/ui/success-card";
import { useAuth } from "@/contexts/AuthContext";
import { deleteCategory, fetchCategory, updateCategory } from "@/lib/api/categories";
import { PERMISSION } from "@/lib/permissions";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader, Save, Trash } from "lucide-react";
import { useEffect, useState } from "react";

interface Category {
  _id: string;
  label: string;
  questions: number;
  votes: number;
  skips: number;
  createdBy: string;
  createdAt: string;
  isActive: boolean;
  updatedAt: string;
}

export const Route = createFileRoute("/category/$categoryId")({
  component: CategoryEditPage,
});

function CategoryEditContent({ categoryId }: { categoryId: string }) {
  const { can } = useAuth();
  // Without the write permission the page stays readable and the form is frozen.
  const canWrite = can(PERMISSION.categoriesWrite);
  const navigate = useNavigate();
  const [category, setCategory] = useState<Category | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<Partial<Category>>({});

  // Fetch category on mount
  useEffect(() => {
    const fetchCategoryData = async () => {
      setLoading(true);
      setError(null);
      try {
        const categoryData = await fetchCategory(categoryId);
        setCategory(categoryData);
        setFormData({
          label: categoryData.label,
          isActive: categoryData.isActive,
        });
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Failed to load category";
        setError(errorMessage);
        console.error("Error fetching category:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchCategoryData();
  }, [categoryId]);

  const handleSave = async () => {
    if (!formData.label?.trim()) {
      setError("Category label is required");
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const updatedCategory = await updateCategory(categoryId, formData);
      setCategory(updatedCategory);
      setSuccess("Category updated successfully");
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to update category";
      setError(errorMessage);
      console.error("Error updating category:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!category) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete the category "${category.label}"? This action cannot be undone.`,
    );

    if (!confirmed) return;

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      await deleteCategory(categoryId);
      navigate({ to: "/categories" });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to delete category";
      setError(errorMessage);
      console.error("Error deleting category:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const newValue = type === "checkbox" ? (e.target as HTMLInputElement).checked : value;
    setFormData((prev) => ({ ...prev, [name]: newValue }));
  };

  const handleStatusChange = (value: boolean) => {
    setFormData((prev) => ({ ...prev, isActive: value }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex items-center gap-3">
          <Loader className="w-6 h-6 animate-spin text-accent-ink" />
          <span className="text-ink-faint">Loading category...</span>
        </div>
      </div>
    );
  }

  if (!category) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-ink mb-2">Category Not Found</h2>
          <p className="text-ink-soft">The category you're looking for doesn't exist.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <BackButton to="/categories" label="Back to Categories" />

        {canWrite && (
          <Button
            onClick={handleDelete}
            disabled={saving}
            variant="destructive"
            size="sm"
            className="flex items-center gap-2"
          >
            {saving ? (
              <>
                <Loader className="w-4 h-4 animate-spin" />
                Deleting...
              </>
            ) : (
              <>
                <Trash className="w-4 h-4" />
                Delete
              </>
            )}
          </Button>
        )}
      </div>

      {/* Title */}
      <div>
        <Heading>Edit Category</Heading>
        <p className="text-ink-soft mt-2">Category ID: {category._id}</p>
      </div>

      {/* Edit Form */}
      <Card>
        <CardHeader>
          <CardTitle>Category Details</CardTitle>
          <CardDescription>Modify the category information below</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Timestamps */}
          <div className="border-t border-line pt-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-ink-soft font-medium">Created At</p>
                <p className="text-ink mt-1">{new Date(category.createdAt).toLocaleString()}</p>
              </div>
              <div>
                <p className="text-ink-soft font-medium">Last Updated</p>
                <p className="text-ink mt-1">{new Date(category.updatedAt).toLocaleString()}</p>
              </div>
            </div>
          </div>

          {/* Form Divider */}
          <div className="border-t border-line pt-6">
            <h3 className="text-sm font-semibold text-ink mb-4">Read-Only Statistics</h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-3 rounded-lg bg-surface-muted">
                <p className="text-xs text-ink-soft font-medium">Questions</p>
                <p className="text-lg font-bold text-ink">{category.questions}</p>
              </div>

              <div className="p-3 rounded-lg bg-surface-muted">
                <p className="text-xs text-ink-soft font-medium">Votes</p>
                <p className="text-lg font-bold text-ink">{category.votes}</p>
              </div>

              <div className="p-3 rounded-lg bg-surface-muted">
                <p className="text-xs text-ink-soft font-medium">Skips</p>
                <p className="text-lg font-bold text-ink">{category.skips}</p>
              </div>
            </div>
          </div>

          {/* Editable Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Label */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-ink-soft">Label *</label>
              <Input
                type="text"
                name="label"
                value={formData.label || ""}
                onChange={handleInputChange}
                placeholder="Enter category label"
                disabled={!canWrite}
                className="bg-surface"
              />
            </div>

            {/* Status */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-ink-soft">Active Status</label>
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="isActive"
                  checked={formData.isActive ?? true}
                  onChange={(e) => handleStatusChange(e.target.checked)}
                  disabled={!canWrite}
                  className="w-4 h-4 text-accent-ink bg-surface-muted border-line rounded"
                />
                <label htmlFor="isActive" className="text-sm text-ink">
                  Active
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
              <Button onClick={handleSave} disabled={saving} className="flex items-center gap-2">
                {saving ? (
                  <>
                    <Loader className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Save Changes
                  </>
                )}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function CategoryEditPage() {
  return (
    <ProtectedRoute permission={PERMISSION.categoriesRead}>
      <div className="min-h-screen bg-canvas text-ink p-6">
        <CategoryEditContent categoryId={Route.useParams().categoryId} />
      </div>
    </ProtectedRoute>
  );
}
