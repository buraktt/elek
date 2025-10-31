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
import { createCategory } from "@/lib/api/categories";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle,
  Loader,
  Save,
} from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/category-create")({
  component: CategoryCreatePage,
});

function CategoryCreateContent() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    _id: "",
    label: "",
    isActive: true,
  });

  const handleSave = async () => {
    if (!formData._id?.trim()) {
      setError("Category ID is required");
      return;
    }
    if (!/^[a-zA-Z]+$/.test(formData._id)) {
      setError("Category ID must contain only letters");
      return;
    }
    if (!formData.label?.trim()) {
      setError("Category label is required");
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      await createCategory(formData);
      setSuccess("Category created successfully");
      // Redirect to categories list after a short delay
      setTimeout(() => {
        navigate({ to: "/categories" });
      }, 1500);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to create category";
      setError(errorMessage);
      console.error("Error creating category:", err);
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
      </div>

      {/* Title */}
      <div>
        <h1 className="text-3xl font-bold text-slate-50">Create Category</h1>
        <p className="text-gray-400 mt-2">Add a new category to the system</p>
      </div>

      {/* Create Form */}
      <Card>
        <CardHeader>
          <CardTitle>Category Details</CardTitle>
          <CardDescription>
            Enter the category information below
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Editable Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* ID */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                ID *
              </label>
              <Input
                type="text"
                name="_id"
                value={formData._id}
                onChange={handleInputChange}
                placeholder="Enter category ID (letters only)"
                className="bg-white dark:bg-slate-900"
              />
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Must contain only letters (a-z, A-Z)
              </p>
            </div>

            {/* Label */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Label *
              </label>
              <Input
                type="text"
                name="label"
                value={formData.label}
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
                  checked={formData.isActive}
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
                  Creating...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  Create Category
                </>
              )}
            </Button>
            <Button
              onClick={() => navigate({ to: "/categories" })}
              variant="outline"
              className="flex items-center gap-2"
            >
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function CategoryCreatePage() {
  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-slate-950 text-slate-50 p-6">
        <CategoryCreateContent />
      </div>
    </ProtectedRoute>
  );
}
