import { ProtectedRoute } from "@/components/ProtectedRoute";
import { BackButton } from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorCard } from "@/components/ui/error-card";
import Heading from "@/components/ui/heading";
import { Input } from "@/components/ui/input";
import { SuccessCard } from "@/components/ui/success-card";
import { createCategory } from "@/lib/api/categories";
import { PERMISSION } from "@/lib/permissions";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader, Save } from "lucide-react";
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
      const errorMessage = err instanceof Error ? err.message : "Failed to create category";
      setError(errorMessage);
      console.error("Error creating category:", err);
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <BackButton to="/categories" label="Back to Categories" />
      </div>

      {/* Title */}
      <div>
        <Heading>Create Category</Heading>
        <p className="text-ink-soft mt-2">Add a new category to the system</p>
      </div>

      {/* Create Form */}
      <Card>
        <CardHeader>
          <CardTitle>Category Details</CardTitle>
          <CardDescription>Enter the category information below</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Editable Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* ID */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-ink-soft">ID *</label>
              <Input
                type="text"
                name="_id"
                value={formData._id}
                onChange={handleInputChange}
                placeholder="Enter category ID (letters only)"
                className="bg-surface"
              />
              <p className="text-xs text-ink-soft">Must contain only letters (a-z, A-Z)</p>
            </div>

            {/* Label */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-ink-soft">Label *</label>
              <Input
                type="text"
                name="label"
                value={formData.label}
                onChange={handleInputChange}
                placeholder="Enter category label"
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
                  checked={formData.isActive}
                  onChange={(e) => handleStatusChange(e.target.checked)}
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

          {/* Form Actions */}
          <div className="border-t border-line pt-6 flex gap-3">
            <Button onClick={handleSave} disabled={saving} className="flex items-center gap-2">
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
    <ProtectedRoute permission={PERMISSION.categoriesWrite}>
      <div className="min-h-screen bg-canvas text-ink p-6">
        <CategoryCreateContent />
      </div>
    </ProtectedRoute>
  );
}
