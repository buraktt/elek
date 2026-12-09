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
      setError("Kategori ID zorunludur");
      return;
    }
    if (!/^[a-zA-Z]+$/.test(formData._id)) {
      setError("Kategori ID yalnızca harflerden oluşmalıdır");
      return;
    }
    if (!formData.label?.trim()) {
      setError("Kategori etiketi zorunludur");
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      await createCategory(formData);
      setSuccess("Kategori başarıyla oluşturuldu");
      // Redirect to categories list after a short delay
      setTimeout(() => {
        navigate({ to: "/categories" });
      }, 1500);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Kategori oluşturulamadı";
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackButton to="/categories" label="Kategorilere Geri Dön" />
      </div>

      {/* Title */}
      <div>
        <Heading>Kategori Oluştur</Heading>
        <p className="text-ink-soft mt-2">Sisteme yeni bir kategori ekleyin</p>
      </div>

      {/* Create Form */}
      <Card>
        <CardHeader>
          <CardTitle>Kategori Detayları</CardTitle>
          <CardDescription>Kategori bilgilerini aşağıya girin</CardDescription>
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
                placeholder="Kategori ID girin (yalnızca harf)"
                className="bg-surface"
              />
              <p className="text-xs text-ink-soft">Yalnızca harf içermelidir (a-z, A-Z)</p>
            </div>

            {/* Label */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-ink-soft">Etiket *</label>
              <Input
                type="text"
                name="label"
                value={formData.label}
                onChange={handleInputChange}
                placeholder="Kategori etiketini girin"
                className="bg-surface"
              />
            </div>

            {/* Status */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-ink-soft">Aktif Durumu</label>
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="isActive"
                  checked={formData.isActive}
                  onChange={(e) => handleStatusChange(e.target.checked)}
                  className="w-4 h-4 text-accent-ink bg-surface-muted border-line rounded"
                />
                <label htmlFor="isActive" className="text-sm text-ink">
                  Aktif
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
                  Oluşturuluyor...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  Kategori Oluştur
                </>
              )}
            </Button>
            <Button
              onClick={() => navigate({ to: "/categories" })}
              variant="outline"
              className="flex items-center gap-2"
            >
              İptal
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
      <div className="min-h-screen bg-canvas text-ink p-4 sm:p-6">
        <CategoryCreateContent />
      </div>
    </ProtectedRoute>
  );
}
