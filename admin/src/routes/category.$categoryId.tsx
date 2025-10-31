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
  deleteCategory,
  fetchCategory,
  updateCategory,
} from "@/lib/api/categories";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle,
  Loader,
  Save,
  Trash,
} from "lucide-react";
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
        const errorMessage =
          err instanceof Error ? err.message : "Failed to load category";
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
      const errorMessage =
        err instanceof Error ? err.message : "Failed to update category";
      setError(errorMessage);
      console.error("Error updating category:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!category) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete the category "${category.label}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      await deleteCategory(categoryId);
      navigate({ to: "/categories" });
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to delete category";
      setError(errorMessage);
      console.error("Error deleting category:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    const newValue =
      type === "checkbox" ? (e.target as HTMLInputElement).checked : value;
    setFormData((prev) => ({ ...prev, [name]: newValue }));
  };

  const handleStatusChange = (value: boolean) => {
    setFormData((prev) => ({ ...prev, isActive: value }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex items-center gap-3">
          <Loader className="w-6 h-6 animate-spin text-cyan-600" />
          <span className="text-gray-400">Loading category...</span>
        </div>
      </div>
    );
  }

  if (!category) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-2">
            Category Not Found
          </h2>
          <p className="text-gray-600 dark:text-gray-400">
            The category you're looking for doesn't exist.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate({ to: "/categories" })}
            className="flex items-center gap-2 text-cyan-600 hover:text-cyan-500 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Categories
          </button>
        </div>

        <Button
          onClick={handleDelete}
          disabled={saving}
          variant="destructive"
          size="sm"
          className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white border-red-600"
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
      </div>

      {/* Title */}
      <div>
        <h1 className="text-3xl font-bold text-slate-50">Edit Category</h1>
        <p className="text-gray-400 mt-2">Category ID: {category._id}</p>
      </div>

      {/* Edit Form */}
      <Card>
        <CardHeader>
          <CardTitle>Category Details</CardTitle>
          <CardDescription>
            Modify the category information below
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Timestamps */}
          <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-600 dark:text-gray-400 font-medium">
                  Created At
                </p>
                <p className="text-gray-900 dark:text-gray-100 mt-1">
                  {new Date(category.createdAt).toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-gray-600 dark:text-gray-400 font-medium">
                  Last Updated
                </p>
                <p className="text-gray-900 dark:text-gray-100 mt-1">
                  {new Date(category.updatedAt).toLocaleString()}
                </p>
              </div>
            </div>
          </div>

          {/* Form Divider */}
          <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
              Read-Only Statistics
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-3 rounded-lg bg-gray-50 dark:bg-slate-900">
                <p className="text-xs text-gray-600 dark:text-gray-400 font-medium">
                  Questions
                </p>
                <p className="text-lg font-bold text-gray-900 dark:text-gray-100">
                  {category.questions}
                </p>
              </div>

              <div className="p-3 rounded-lg bg-gray-50 dark:bg-slate-900">
                <p className="text-xs text-gray-600 dark:text-gray-400 font-medium">
                  Votes
                </p>
                <p className="text-lg font-bold text-gray-900 dark:text-gray-100">
                  {category.votes}
                </p>
              </div>

              <div className="p-3 rounded-lg bg-gray-50 dark:bg-slate-900">
                <p className="text-xs text-gray-600 dark:text-gray-400 font-medium">
                  Skips
                </p>
                <p className="text-lg font-bold text-gray-900 dark:text-gray-100">
                  {category.skips}
                </p>
              </div>
            </div>
          </div>

          {/* Editable Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Label */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Label *
              </label>
              <Input
                type="text"
                name="label"
                value={formData.label || ""}
                onChange={handleInputChange}
                placeholder="Enter category label"
                className="bg-white dark:bg-slate-900"
              />
            </div>

            {/* Status */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Active Status
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="isActive"
                  checked={formData.isActive ?? true}
                  onChange={(e) => handleStatusChange(e.target.checked)}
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
              onClick={handleSave}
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
                  <Save className="w-4 h-4 mr-2" />
                  Save Changes
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function CategoryEditPage() {
  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-slate-950 text-slate-50 p-6">
        <CategoryEditContent categoryId={Route.useParams().categoryId} />
      </div>
    </ProtectedRoute>
  );
}
