import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ErrorCard } from "@/components/ui/error-card";
import Heading from "@/components/ui/heading";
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
import { ArrowLeft, HelpCircle, Loader, Shield } from "lucide-react";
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

type ModerationLabel =
  | "later"
  | "delete"
  | "redact"
  | "enrich"
  | "rephrase"
  | "label";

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
  const [selectedLabelsSimilar, setSelectedLabelsSimilar] = useState<Map<string, ModerationLabel[]>>(new Map());

  // Fetch next unmoderated question
  const fetchNextQuestion = async () => {
    setLoading(true);
    setError(null);
    setSelectedLabels([]);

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
          setSelectedLabelsSimilar(new Map(similar.map(s => [s.payload.questionId, s.payload.moderationLabels as ModerationLabel[] || []])));
        } catch (similarError) {
          console.error("Error fetching similar questions:", similarError);
          setSimilarQuestions([]);
          setSelectedLabelsSimilar(new Map());
        }
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to load question";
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
      prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]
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
      const errorMessage =
        err instanceof Error ? err.message : "Failed to save moderation";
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
    setSelectedLabelsSimilar(prev => {
      const newMap = new Map(prev);
      const current = newMap.get(questionId) || [];
      const updated = current.includes(label) ? current.filter(l => l !== label) : [...current, label];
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
      // Moderation saved successfully for similar question
    } catch (err) {
      console.error("Error saving similar question moderation:", err);
      // Optionally set an error state for the specific question
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-3">
            <Button
              onClick={handleBack}
              variant="ghost"
              className="p-2 hover:bg-gray-700"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <Shield className="w-8 h-8 text-orange-600" />
            <Heading>Moderate Transfer</Heading>
          </div>
          {unmoderatedCount !== null && (
            <div className="flex items-center gap-2 px-3 py-1 bg-orange-600 rounded-full text-sm font-medium">
              <HelpCircle size={16} />
              <span>{unmoderatedCount} remaining</span>
            </div>
          )}
        </div>
        <p className="text-gray-400">
          Review and moderate questions for transfer
        </p>
      </div>

      {/* Error Messages */}
      {error && <ErrorCard error={error} />}

      {/* Question Card */}
      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="flex items-center gap-3">
                <Loader className="w-5 h-5 animate-spin text-orange-600" />
                <span className="text-gray-400">Loading question...</span>
              </div>
            </div>
          ) : question ? (
            <div className="space-y-6">
              {/* Question Display */}
              <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <div className="space-y-4">
                  <div>
                    <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-2">
                      {question.text}
                    </h3>
                    <div className="space-y-2 mb-4">
                      {question.choices.map((choice, index) => (
                        <div key={choice._id} className="flex items-center gap-2">
                          <span className="text-sm font-medium text-gray-600 dark:text-gray-400 min-w-[20px]">
                            {String.fromCharCode(65 + index)}.
                          </span>
                          <span className="text-gray-700 dark:text-gray-300">
                            {choice.text}
                          </span>
                        </div>
                      ))}
                    </div>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                      {getCategoryLabel(question.category)}
                    </span>
                  </div>

                  {/* Moderation Labels and Save Button */}
                  <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-gray-700">
                    <div className="flex gap-3 flex-wrap">
                      {(
                        [
                          "later",
                          "delete",
                          "redact",
                          "enrich",
                          "rephrase",
                          "label",
                        ] as ModerationLabel[]
                      ).map((label) => (
                        <Button
                          key={label}
                          onClick={() => handleLabelToggle(label)}
                          variant={
                            selectedLabels.includes(label) ? "default" : "outline"
                          }
                          className={`capitalize ${
                            selectedLabels.includes(label)
                              ? "bg-orange-600 hover:bg-orange-700 text-white"
                              : ""
                          }`}
                        >
                          {label}
                        </Button>
                      ))}
                    </div>
                    <Button
                      onClick={handleSave}
                      disabled={saving || selectedLabels.length === 0}
                      className="bg-orange-600 hover:bg-orange-700 text-white"
                    >
                      {saving ? (
                        <>
                          <Loader className="w-4 h-4 animate-spin mr-2" />
                          Saving...
                        </>
                      ) : (
                        "Save Moderation"
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center">
              <Shield className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-400">
                No questions available for moderation
              </p>
              <Button
                onClick={handleBack}
                className="mt-4 bg-gray-600 hover:bg-gray-700 text-white"
              >
                Back to Questions
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Similar Questions */}
      {similarQuestions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Similar Questions ({similarQuestions.length})</CardTitle>
            <CardDescription>
              Questions found in Qdrant collection with similarity scores
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {similarQuestions.map((similar) => (
                <div key={similar.id} className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div className="space-y-4">
                    {/* Question Display */}
                    <div>
                      <div className="flex items-start justify-between mb-2">
                        <h4 className="font-semibold text-gray-900 dark:text-gray-100">
                          {similar.payload.text}
                        </h4>
                        <span className="text-sm text-gray-500 dark:text-gray-400">
                          Score: {(similar.score * 100).toFixed(1)}%
                        </span>
                      </div>
                      {similar.payload.choices && similar.payload.choices.length > 0 && (
                        <div className="space-y-2 mb-4">
                          {similar.payload.choices.map((choice, index) => (
                            <div key={choice._id} className="flex items-center gap-2">
                              <span className="text-sm font-medium text-gray-600 dark:text-gray-400 min-w-[20px]">
                                {String.fromCharCode(65 + index)}.
                              </span>
                              <span className="text-gray-700 dark:text-gray-300">
                                {choice.text}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                        {getCategoryLabel(similar.payload.category)}
                      </span>
                    </div>

                    {/* Moderation Labels and Save Button */}
                    <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-gray-700">
                      <div className="flex gap-3 flex-wrap">
                        {(
                          [
                            "later",
                            "delete",
                            "redact",
                            "enrich",
                            "rephrase",
                            "label",
                          ] as ModerationLabel[]
                        ).map((label) => (
                          <Button
                            key={label}
                            onClick={() => handleLabelToggleSimilar(similar.payload.questionId, label)}
                            variant={
                              (selectedLabelsSimilar.get(similar.payload.questionId) || []).includes(label) ? "default" : "outline"
                            }
                            className={`capitalize ${
                              (selectedLabelsSimilar.get(similar.payload.questionId) || []).includes(label)
                                ? "bg-orange-600 hover:bg-orange-700 text-white"
                                : ""
                            }`}
                          >
                            {label}
                          </Button>
                        ))}
                      </div>
                      <Button
                        onClick={() => handleSaveSimilar(similar.payload.questionId)}
                        disabled={(selectedLabelsSimilar.get(similar.payload.questionId) || []).length === 0}
                        className="bg-orange-600 hover:bg-orange-700 text-white"
                      >
                        Save Moderation
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* No Similar Questions */}
      {question && similarQuestions.length === 0 && !loading && (
        <Card>
          <CardHeader>
            <CardTitle>No Similar Questions Found</CardTitle>
            <CardDescription>
              No similar questions were found in the Qdrant collection for this question
            </CardDescription>
          </CardHeader>
        </Card>
      )}
    </div>
  );
}

function ModerateTransferPage() {
  return (
    <ProtectedRoute>
  <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-50 p-6">
        <ModerateTransferContent />
      </div>
    </ProtectedRoute>
  );
}
