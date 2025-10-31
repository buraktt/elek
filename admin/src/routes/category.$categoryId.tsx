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
import { fetchCategory, updateCategory } from "@/lib/api/categories";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle,
  FolderOpen,
  Loader,
  Save,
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

  const handleInputChange = (
    field: keyof Category,
    value: string | boolean
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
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
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate({ to: "/categories" })}
          className="text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Categories
        </Button>
        <div className="flex items-center gap-3">
          <FolderOpen className="w-8 h-8 text-cyan-600" />
          <div>
            <h1 className="text-3xl font-bold text-slate-50">Edit Category</h1>
            <p className="text-gray-400">ID: {category._id}</p>
          </div>
        </div>
      </div>

      {/* Success Message */}
      {success && (
        <Card className="border-green-200 dark:border-green-800">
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
          <CardTitle>Category Details</CardTitle>
          <CardDescription>
            Modify the category information below
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Label */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Label *
            </label>
            <Input
              type="text"
              value={formData.label || ""}
              onChange={(e) => handleInputChange("label", e.target.value)}
              placeholder="Enter category label"
              className="w-full"
            />
          </div>

          {/* Status */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Status
            </label>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="isActive"
                  checked={formData.isActive === true}
                  onChange={() => handleInputChange("isActive", true)}
                  className="text-cyan-600 focus:ring-cyan-500"
                />
                <span className="text-sm text-gray-700 dark:text-gray-300">
                  Active
                </span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="isActive"
                  checked={formData.isActive === false}
                  onChange={() => handleInputChange("isActive", false)}
                  className="text-cyan-600 focus:ring-cyan-500"
                />
                <span className="text-sm text-gray-700 dark:text-gray-300">
                  Inactive
                </span>
              </label>
            </div>
          </div>

          {/* Statistics (Read-only) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-gray-200 dark:border-gray-700">
            <div>
              <label className="block text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">
                Questions
              </label>
              <div className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                {category.questions}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">
                Votes
              </label>
              <div className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                {category.votes}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">
                Skips
              </label>
              <div className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                {category.skips}
              </div>
            </div>
          </div>

          {/* Metadata */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-gray-200 dark:border-gray-700">
            <div>
              <label className="block text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">
                Created At
              </label>
              <div className="text-sm text-gray-600 dark:text-gray-400">
                {new Date(category.createdAt).toLocaleString()}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">
                Updated At
              </label>
              <div className="text-sm text-gray-600 dark:text-gray-400">
                {new Date(category.updatedAt).toLocaleString()}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button
          onClick={handleSave}
          disabled={saving}
          className="bg-cyan-600 hover:bg-cyan-700 text-white"
        >
          {saving ? (
            <>
              <Loader className="w-4 h-4 mr-2 animate-spin" />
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
