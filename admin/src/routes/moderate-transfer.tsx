import { ProtectedRoute } from "@/components/ProtectedRoute";
import { PERMISSION } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorCard } from "@/components/ui/error-card";
import Heading from "@/components/ui/heading";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { CategoryListItem } from "@/lib/api/categories";
import {
  fetchAvailableCategories,
  fetchSimilarQuestions,
  fetchUnmoderatedQuestion,
  fetchUnmoderatedQuestionsCount,
  SimilarQuestion,
  updateQuestionModeration,
} from "@/lib/api/questions";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle, HelpCircle, Loader, Shield } from "lucide-react";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/moderate-transfer")({
  component: ModerateTransferPage,
});

interface Question {
  _id: string;
  text: string;
  choices: Choice[];
  category: string;
  moderationLabels?: string[];
}

interface Choice {
  _id: string;
  text: string;
  votes: number;
  label?: string;
}

type ModerationLabel = "later" | "delete" | "redact" | "enrich" | "rephrase" | "label";

function ModerateTransferContent() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [question, setQuestion] = useState<Question | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedLabels, setSelectedLabels] = useState<ModerationLabel[]>([]);
  const [unmoderatedCount, setUnmoderatedCount] = useState<number | null>(null);
  const [categories, setCategories] = useState<CategoryListItem[]>([]);
  const [similarQuestions, setSimilarQuestions] = useState<SimilarQuestion[]>([]);
  const [selectedLabelsSimilar, setSelectedLabelsSimilar] = useState<
    Map<string, ModerationLabel[]>
  >(new Map());
  const [savedSimilar, setSavedSimilar] = useState<Set<string>>(new Set());
  const [similarError, setSimilarError] = useState<string | null>(null);

  // Fetch next unmoderated question
  const fetchNextQuestion = async () => {
    setLoading(true);
    setError(null);
    setSelectedLabels([]);
    setSavedSimilar(new Set());
    setSimilarError(null);

    try {
      const question = await fetchUnmoderatedQuestion();
      setQuestion(question);

      // Pre-select labels if they exist
      if (question?.moderationLabels) {
        setSelectedLabels(question.moderationLabels as ModerationLabel[]);
      }

      // Fetch similar questions
      if (question) {
        try {
          const similar = await fetchSimilarQuestions(question._id);
          setSimilarQuestions(similar);
          // Initialize selected labels for similar questions
          setSelectedLabelsSimilar(
            new Map(
              similar.map((s) => [
                s.payload.questionId,
                (s.payload.moderationLabels as ModerationLabel[]) || [],
              ]),
            ),
          );
        } catch (similarFetchError) {
          console.error("Error fetching similar questions:", similarFetchError);
          setSimilarError(
            similarFetchError instanceof Error
              ? similarFetchError.message
              : "Benzer sorular getirilemedi",
          );
          setSimilarQuestions([]);
          setSelectedLabelsSimilar(new Map());
        }
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Soru yüklenemedi";
      setError(errorMessage);
      console.error("Error fetching question:", err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch unmoderated questions count
  const fetchCount = async () => {
    try {
      const count = await fetchUnmoderatedQuestionsCount();
      setUnmoderatedCount(count);
    } catch (err) {
      console.error("Error fetching unmoderated questions count:", err);
      setUnmoderatedCount(0);
    }
  };

  // Fetch available categories
  const fetchCategories = async () => {
    try {
      const categories = await fetchAvailableCategories();
      setCategories(categories);
    } catch (err) {
      console.error("Error fetching categories:", err);
    }
  };

  // Initial load
  useEffect(() => {
    fetchNextQuestion();
    fetchCount();
    fetchCategories();
  }, []);

  const handleLabelToggle = (label: ModerationLabel) => {
    setSelectedLabels((prev) =>
      prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label],
    );
  };

  const handleSave = async () => {
    if (!question || !user) return;

    setSaving(true);
    setError(null);

    try {
      await updateQuestionModeration(question._id, {
        isTransferModerated: true,
        moderationLabels: selectedLabels,
        transferModeratedAt: new Date().toISOString(),
        transferModeratedBy: user._id,
      });

      // Immediately fetch next question and refresh count
      fetchNextQuestion();
      fetchCount();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Moderasyon kaydedilemedi";
      setError(errorMessage);
      console.error("Error saving moderation:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleBack = () => {
    navigate({ to: "/questions" });
  };

  const getCategoryLabel = (categoryId: string) => {
    const category = categories.find((c) => c._id === categoryId);
    return category ? category.label : categoryId;
  };

  const handleLabelToggleSimilar = (questionId: string, label: ModerationLabel) => {
    setSelectedLabelsSimilar((prev) => {
      const newMap = new Map(prev);
      const current = newMap.get(questionId) || [];
      const updated = current.includes(label)
        ? current.filter((l) => l !== label)
        : [...current, label];
      newMap.set(questionId, updated);
      return newMap;
    });
  };

  const handleSaveSimilar = async (questionId: string) => {
    const labels = selectedLabelsSimilar.get(questionId) || [];
    if (!user) return;

    try {
      await updateQuestionModeration(questionId, {
        isTransferModerated: true,
        moderationLabels: labels,
        transferModeratedAt: new Date().toISOString(),
        transferModeratedBy: user._id,
      });
      // Mark as saved
      setSavedSimilar((prev) => new Set(prev).add(questionId));
    } catch (err) {
      console.error("Error saving similar question moderation:", err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
          <div className="flex items-center gap-3">
            <Button onClick={handleBack} variant="ghost" size="icon">
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <Shield className="w-8 h-8 text-warning" />
            <Heading>Transfer Moderasyonu</Heading>
          </div>
          {unmoderatedCount !== null && (
            <Badge variant="warning">
              <HelpCircle className="size-3" />
              {unmoderatedCount} kaldı
            </Badge>
          )}
        </div>
        <p className="text-ink-soft">Transfer için soruları inceleyin ve moderasyondan geçirin</p>
      </div>

      {/* Error Messages */}
      {error && <ErrorCard error={error} />}

      {/* Question Card */}
      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="flex items-center gap-3">
                <Loader className="w-5 h-5 animate-spin text-warning" />
                <span className="text-ink-faint">Soru yükleniyor...</span>
              </div>
            </div>
          ) : question ? (
            <div className="space-y-6">
              <QuestionModerationCard
                text={question.text}
                choices={question.choices}
                category={question.category}
                selectedLabels={selectedLabels}
                onLabelToggle={handleLabelToggle}
                onSave={handleSave}
                saving={saving}
                getCategoryLabel={getCategoryLabel}
              />
            </div>
          ) : (
            <div className="py-12 text-center">
              <Shield className="w-12 h-12 text-ink-faint mx-auto mb-4" />
              <p className="text-ink-soft">Moderasyon için uygun soru yok</p>
              <Button onClick={handleBack} variant="outline" className="mt-4">
                Sorulara Geri Dön
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Similar Questions */}
      {similarQuestions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Benzer Sorular ({similarQuestions.length})</CardTitle>
            <CardDescription>Benzerliğe göre bulunan sorular ve puanları</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {similarQuestions.map((similar) => (
                <QuestionModerationCard
                  key={similar.id}
                  text={similar.payload.text}
                  choices={similar.payload.choices}
                  category={similar.payload.category}
                  selectedLabels={selectedLabelsSimilar.get(similar.payload.questionId) || []}
                  onLabelToggle={(label) =>
                    handleLabelToggleSimilar(similar.payload.questionId, label)
                  }
                  onSave={() => handleSaveSimilar(similar.payload.questionId)}
                  score={similar.score}
                  saved={savedSimilar.has(similar.payload.questionId)}
                  getCategoryLabel={getCategoryLabel}
                />
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* No Similar Questions */}
      {question && similarQuestions.length === 0 && !loading && (
        <Card>
          <CardHeader>
            <CardTitle>
              {similarError ? "Benzer Sorular Kullanılamıyor" : "Benzer Soru Bulunamadı"}
            </CardTitle>
            <CardDescription>
              {similarError ?? "Bu soru için benzer soru bulunamadı"}
            </CardDescription>
          </CardHeader>
        </Card>
      )}
    </div>
  );
}

function ModerateTransferPage() {
  return (
    <ProtectedRoute permission={PERMISSION.questionsModerate}>
      <div className="min-h-screen bg-canvas text-ink p-4 sm:p-6">
        <ModerateTransferContent />
      </div>
    </ProtectedRoute>
  );
}

const MODERATION_LABEL_TEXT: Record<ModerationLabel, string> = {
  later: "Sonra",
  delete: "Sil",
  redact: "Maskele",
  enrich: "Zenginleştir",
  rephrase: "Yeniden Yaz",
  label: "Etiketle",
};

interface QuestionModerationCardProps {
  text: string;
  choices: Choice[];
  category: string;
  selectedLabels: ModerationLabel[];
  onLabelToggle: (label: ModerationLabel) => void;
  onSave: () => void;
  saving?: boolean;
  score?: number;
  saved?: boolean;
  getCategoryLabel: (id: string) => string;
}

function QuestionModerationCard({
  text,
  choices,
  category,
  selectedLabels,
  onLabelToggle,
  onSave,
  saving,
  score,
  saved,
  getCategoryLabel,
}: QuestionModerationCardProps) {
  return (
    <div className="p-4 bg-surface-muted rounded-lg">
      <div className="space-y-4">
        <div>
          <div className="flex items-start justify-between gap-3 mb-2">
            <h4 className="min-w-0 font-semibold text-ink">{text}</h4>
            <span>
              {score !== undefined && (
                <span className="text-sm text-ink-soft">Puan: {(score * 100).toFixed(1)}%</span>
              )}
              <Badge className="ml-6">{getCategoryLabel(category)}</Badge>
            </span>
          </div>
          {choices && choices.length > 0 && (
            <div className="space-y-2 mb-4">
              {choices.map((choice, index) => (
                <div key={choice._id} className="flex items-center gap-2">
                  <span className="text-sm font-medium text-ink-soft min-w-[20px]">
                    {String.fromCharCode(65 + index)}.
                  </span>
                  <span className="text-ink">{choice.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-line">
          <div className="flex gap-3 flex-wrap">
            {(
              ["later", "delete", "redact", "enrich", "rephrase", "label"] as ModerationLabel[]
            ).map((label) => (
              <Button
                key={label}
                onClick={() => onLabelToggle(label)}
                variant={selectedLabels.includes(label) ? "default" : "outline"}
                className={`capitalize ${
                  selectedLabels.includes(label) ? "bg-warning text-on-solid hover:bg-warning" : ""
                }`}
              >
                {MODERATION_LABEL_TEXT[label]}
              </Button>
            ))}
          </div>
          <Button onClick={onSave} disabled={saving || selectedLabels.length === 0}>
            {saving ? (
              <>
                <Loader className="w-4 h-4 animate-spin mr-2" />
                Kaydediliyor...
              </>
            ) : saved ? (
              <>
                Kaydedildi
                <CheckCircle className="w-4 h-4 ml-2" />
              </>
            ) : (
              "Moderasyonu Kaydet"
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
