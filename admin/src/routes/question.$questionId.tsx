import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { BackButton } from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorCard } from "@/components/ui/error-card";
import Heading from "@/components/ui/heading";
import { Input } from "@/components/ui/input";
import { SuccessCard } from "@/components/ui/success-card";
import { CategoryListItem, fetchCategoriesList } from "@/lib/api/categories";
import { useAuth } from "@/contexts/AuthContext";
import { Choice, fetchQuestion, updateQuestion } from "@/lib/api/questions";
import { PERMISSION } from "@/lib/permissions";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader, Save, XCircle } from "lucide-react";
import { useEffect, useState } from "react";

interface Question {
  _id: string;
  text: string;
  choices: Choice[];
  category: string;
  isActive: boolean;
  votes: number;
  skips: number;
  likes: number;
  dislikes: number;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
}

export const Route = createFileRoute("/question/$questionId")({
  component: QuestionEditPage,
});

function QuestionEditContent({ questionId }: { questionId: string }) {
  const { can } = useAuth();
  // Without the write permission the page stays readable and the form is frozen.
  const canWrite = can(PERMISSION.questionsWrite);
  const navigate = useNavigate();
  const [question, setQuestion] = useState<Question | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<Partial<Question>>({});
  const [categories, setCategories] = useState<CategoryListItem[]>([]);

  // Fetch question and categories on mount
  useEffect(() => {
    const fetchQuestionData = async () => {
      setLoading(true);
      setError(null);
      try {
        const questionData = await fetchQuestion(questionId);
        setQuestion(questionData);
        setFormData({
          text: questionData.text,
          choices: questionData.choices,
          category: questionData.category,
          isActive: questionData.isActive,
        });
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Soru yüklenemedi";
        setError(errorMessage);
        console.error("Error fetching question:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchQuestionData();
  }, [questionId]);

  // Fetch categories on mount
  useEffect(() => {
    const fetchCategoriesData = async () => {
      try {
        const categoriesResponse = await fetchCategoriesList(1, 1000, {
          isActive: "all",
        });
        setCategories(categoriesResponse.categories);
      } catch (err) {
        console.error("Error fetching categories:", err);
        // Don't set error state for categories, just log it
      }
    };

    fetchCategoriesData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.text?.trim()) {
      setError("Soru metni zorunludur");
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const updatedQuestion = await updateQuestion(questionId, formData);
      setQuestion(updatedQuestion);
      setSuccess("Soru başarıyla güncellendi");
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Soru güncellenemedi";
      setError(errorMessage);
      console.error("Error updating question:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleInputChange = (field: keyof Question, value: string | boolean | Choice[]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const addChoice = () => {
    const newChoice: Choice = {
      _id: `temp_${Date.now()}`,
      text: "",
      votes: 0,
    };
    setFormData((prev) => ({
      ...prev,
      choices: [...(prev.choices || []), newChoice],
    }));
  };

  const updateChoice = (index: number, field: keyof Choice, value: string | number) => {
    setFormData((prev) => ({
      ...prev,
      choices: prev.choices?.map((choice, i) =>
        i === index ? { ...choice, [field]: value } : choice,
      ),
    }));
  };

  const removeChoice = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      choices: prev.choices?.filter((_, i) => i !== index),
    }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex items-center gap-3">
          <Loader className="w-6 h-6 animate-spin text-accent-ink" />
          <span className="text-ink-faint">Soru yükleniyor...</span>
        </div>
      </div>
    );
  }

  if (error && !question) {
    return (
      <div className="min-h-screen bg-canvas text-ink p-4 sm:p-6">
        <ErrorCard error={error} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackButton to="/questions" label="Sorulara Geri Dön" />
      </div>

      {/* Title */}
      <div>
        <Heading>Soruyu Düzenle</Heading>
        <p className="text-ink-soft mt-2">Soru ID: {questionId}</p>
      </div>

      {/* Question Form */}
      <Card>
        <CardHeader>
          <CardTitle>Soru Detayları</CardTitle>
          <CardDescription>Soru metnini, kategoriyi ve durumu düzenleyin</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Timestamps */}
            <div className="border-t border-line pt-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-ink-soft font-medium">Oluşturulma Zamanı</p>
                  <p className="text-ink mt-1">
                    {question ? new Date(question.createdAt).toLocaleString("tr-TR") : ""}
                  </p>
                </div>
                <div>
                  <p className="text-ink-soft font-medium">Son Güncelleme</p>
                  <p className="text-ink mt-1">
                    {question ? new Date(question.updatedAt).toLocaleString("tr-TR") : ""}
                  </p>
                </div>
              </div>
            </div>

            {/* Form Divider */}
            <div className="border-t border-line pt-6">
              <h3 className="text-sm font-semibold text-ink mb-4">Salt Okunur İstatistikler</h3>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="p-3 rounded-lg bg-surface-muted">
                  <p className="text-xs text-ink-soft font-medium">Cevaplar</p>
                  <p className="text-lg font-bold text-ink">{question?.votes || 0}</p>
                </div>

                <div className="p-3 rounded-lg bg-surface-muted">
                  <p className="text-xs text-ink-soft font-medium">Ötelemeler</p>
                  <p className="text-lg font-bold text-ink">{question?.skips || 0}</p>
                </div>

                <div className="p-3 rounded-lg bg-surface-muted">
                  <p className="text-xs text-ink-soft font-medium">Beğeniler</p>
                  <p className="text-lg font-bold text-ink">{question?.likes || 0}</p>
                </div>

                <div className="p-3 rounded-lg bg-surface-muted">
                  <p className="text-xs text-ink-soft font-medium">Beğenmeme</p>
                  <p className="text-lg font-bold text-ink">{question?.dislikes || 0}</p>
                </div>
              </div>
            </div>

            {/* Editable Fields */}
            <div className="grid grid-cols-1 gap-6">
              {/* Question Text */}
              <div>
                <label className="block text-sm font-medium text-ink mb-2">Soru Metni</label>
                <Textarea
                  value={formData.text || ""}
                  onChange={(e) => handleInputChange("text", e.target.value)}
                  disabled={!canWrite}
                  rows={3}
                  placeholder="Soru metnini girin..."
                />
              </div>

              {/* Category */}
              <div>
                <label className="block text-sm font-medium text-ink mb-2">Kategori</label>
                <div className="relative">
                  <Select
                    value={formData.category || ""}
                    onChange={(e) => handleInputChange("category", e.target.value)}
                    disabled={!canWrite}
                  >
                    <option value="">Kategori seçin...</option>
                    {categories.map((category) => (
                      <option key={category._id} value={category._id}>
                        {category.label}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              {/* Active Status */}
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="isActive"
                  checked={formData.isActive ?? true}
                  onChange={(e) => handleInputChange("isActive", e.target.checked)}
                  disabled={!canWrite}
                  className="w-4 h-4 text-accent-ink bg-surface-muted border-line rounded"
                />
                <label htmlFor="isActive" className="text-sm font-medium text-ink-soft">
                  Aktif
                </label>
              </div>

              {/* Choices */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <label className="block text-sm font-medium text-ink-soft">Seçenekler</label>
                  {canWrite && (
                    <Button onClick={addChoice} size="sm" variant="outline">
                      Seçenek Ekle
                    </Button>
                  )}
                </div>
                <div className="space-y-3">
                  {formData.choices?.map((choice, index) => (
                    <div
                      key={choice._id}
                      className="flex flex-wrap items-center gap-3 p-3 border border-line rounded-lg"
                    >
                      <div className="min-w-full flex-1 sm:min-w-0">
                        <Input
                          value={choice.text}
                          onChange={(e) => updateChoice(index, "text", e.target.value)}
                          placeholder="Seçenek metni..."
                          disabled={!canWrite}
                        />
                      </div>
                      <div className="w-20">
                        <Input
                          type="number"
                          value={choice.votes}
                          onChange={(e) =>
                            updateChoice(index, "votes", parseInt(e.target.value) || 0)
                          }
                          placeholder="Cevaplar"
                          disabled={!canWrite}
                        />
                      </div>
                      <div className="w-24">
                        <Input
                          value={choice.label || ""}
                          onChange={(e) => updateChoice(index, "label", e.target.value)}
                          placeholder="Etiket"
                          disabled={!canWrite}
                        />
                      </div>
                      {canWrite && (
                        <Button onClick={() => removeChoice(index)} size="sm" variant="destructive">
                          <XCircle className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Success/Error Messages */}
            {success && <SuccessCard success={success} />}

            {error && <ErrorCard error={error} />}

            {/* Form Actions; hidden without the write permission */}
            {canWrite && (
              <div className="border-t border-line pt-6 flex gap-3">
                <Button type="submit" disabled={saving} className="flex items-center gap-2">
                  {saving ? (
                    <>
                      <Loader className="w-4 h-4 animate-spin" />
                      Kaydediliyor...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      Değişiklikleri Kaydet
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  onClick={() => navigate({ to: "/questions" })}
                  variant="outline"
                  className="flex items-center gap-2"
                >
                  <XCircle className="w-4 h-4" />
                  İptal
                </Button>
              </div>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function QuestionEditPage() {
  const { questionId } = Route.useParams();
  return (
    <ProtectedRoute permission={PERMISSION.questionsRead}>
      <div className="min-h-screen bg-canvas text-ink p-4 sm:p-6">
        <QuestionEditContent questionId={questionId} />
      </div>
    </ProtectedRoute>
  );
}
