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
import { CategoryListItem, fetchCategoriesList } from "@/lib/api/categories";
import { Choice, fetchQuestion, updateQuestion } from "@/lib/api/questions";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle,
  Loader,
  Save,
  XCircle,
} from "lucide-react";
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
        const errorMessage =
          err instanceof Error ? err.message : "Failed to load question";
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
      setError("Question text is required");
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const updatedQuestion = await updateQuestion(questionId, formData);
      setQuestion(updatedQuestion);
      setSuccess("Question updated successfully");
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to update question";
      setError(errorMessage);
      console.error("Error updating question:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleInputChange = (
    field: keyof Question,
    value: string | boolean | Choice[]
  ) => {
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

  const updateChoice = (
    index: number,
    field: keyof Choice,
    value: string | number
  ) => {
    setFormData((prev) => ({
      ...prev,
      choices: prev.choices?.map((choice, i) =>
        i === index ? { ...choice, [field]: value } : choice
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
          <Loader className="w-6 h-6 animate-spin text-cyan-600" />
          <span className="text-gray-400">Loading question...</span>
        </div>
      </div>
    );
  }

  if (error && !question) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-50 p-6">
        <Card className="border-red-200 dark:border-red-800">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
              <AlertCircle className="w-6 h-6 flex-shrink-0" />
              <p>{error}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate({ to: "/questions" })}
            className="flex items-center gap-2 text-cyan-600 hover:text-cyan-500 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Questions
          </button>
        </div>
      </div>

      {/* Title */}
      <div>
        <h1 className="text-3xl font-bold text-slate-50">Edit Question</h1>
        <p className="text-gray-400 mt-2">Question ID: {questionId}</p>
      </div>

      {/* Question Form */}
      <Card>
        <CardHeader>
          <CardTitle>Question Details</CardTitle>
          <CardDescription>
            Edit the question text, category, and status
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Timestamps */}
            <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-gray-600 dark:text-gray-400 font-medium">
                    Created At
                  </p>
                  <p className="text-gray-900 dark:text-gray-100 mt-1">
                    {question
                      ? new Date(question.createdAt).toLocaleString()
                      : ""}
                  </p>
                </div>
                <div>
                  <p className="text-gray-600 dark:text-gray-400 font-medium">
                    Last Updated
                  </p>
                  <p className="text-gray-900 dark:text-gray-100 mt-1">
                    {question
                      ? new Date(question.updatedAt).toLocaleString()
                      : ""}
                  </p>
                </div>
              </div>
            </div>

            {/* Form Divider */}
            <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
                Read-Only Statistics
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="p-3 rounded-lg bg-gray-50 dark:bg-slate-900">
                  <p className="text-xs text-gray-600 dark:text-gray-400 font-medium">
                    Votes
                  </p>
                  <p className="text-lg font-bold text-gray-900 dark:text-gray-100">
                    {question?.votes || 0}
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-gray-50 dark:bg-slate-900">
                  <p className="text-xs text-gray-600 dark:text-gray-400 font-medium">
                    Skips
                  </p>
                  <p className="text-lg font-bold text-gray-900 dark:text-gray-100">
                    {question?.skips || 0}
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-gray-50 dark:bg-slate-900">
                  <p className="text-xs text-gray-600 dark:text-gray-400 font-medium">
                    Likes
                  </p>
                  <p className="text-lg font-bold text-gray-900 dark:text-gray-100">
                    {question?.likes || 0}
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-gray-50 dark:bg-slate-900">
                  <p className="text-xs text-gray-600 dark:text-gray-400 font-medium">
                    Dislikes
                  </p>
                  <p className="text-lg font-bold text-gray-900 dark:text-gray-100">
                    {question?.dislikes || 0}
                  </p>
                </div>
              </div>
            </div>

            {/* Editable Fields */}
            <div className="grid grid-cols-1 gap-6">
              {/* Question Text */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Question Text
                </label>
                <textarea
                  value={formData.text || ""}
                  onChange={(e) => handleInputChange("text", e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-600"
                  placeholder="Enter the question text..."
                />
              </div>

              {/* Category */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Category
                </label>
                <div className="relative">
                  <select
                    value={formData.category || ""}
                    onChange={(e) =>
                      handleInputChange("category", e.target.value)
                    }
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-600"
                  >
                    <option value="">Select a category...</option>
                    {categories.map((category) => (
                      <option key={category._id} value={category._id}>
                        {category.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Active Status */}
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="isActive"
                  checked={formData.isActive ?? true}
                  onChange={(e) =>
                    handleInputChange("isActive", e.target.checked)
                  }
                  className="w-4 h-4 text-cyan-600 bg-gray-100 border-gray-300 rounded focus:ring-cyan-600 dark:focus:ring-cyan-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                />
                <label
                  htmlFor="isActive"
                  className="text-sm font-medium text-gray-700 dark:text-gray-300"
                >
                  Active
                </label>
              </div>

              {/* Choices */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Choices
                  </label>
                  <Button onClick={addChoice} size="sm" variant="outline">
                    Add Choice
                  </Button>
                </div>
                <div className="space-y-3">
                  {formData.choices?.map((choice, index) => (
                    <div
                      key={choice._id}
                      className="flex items-center gap-3 p-3 border border-gray-200 dark:border-gray-700 rounded-md"
                    >
                      <div className="flex-1">
                        <Input
                          value={choice.text}
                          onChange={(e) =>
                            updateChoice(index, "text", e.target.value)
                          }
                          placeholder="Choice text..."
                        />
                      </div>
                      <div className="w-20">
                        <Input
                          type="number"
                          value={choice.votes}
                          onChange={(e) =>
                            updateChoice(
                              index,
                              "votes",
                              parseInt(e.target.value) || 0
                            )
                          }
                          placeholder="Votes"
                        />
                      </div>
                      <div className="w-24">
                        <Input
                          value={choice.label || ""}
                          onChange={(e) =>
                            updateChoice(index, "label", e.target.value)
                          }
                          placeholder="Label"
                        />
                      </div>
                      <Button
                        onClick={() => removeChoice(index)}
                        size="sm"
                        variant="destructive"
                      >
                        <XCircle className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Success/Error Messages */}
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
                type="submit"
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
                    <Save className="w-4 h-4" />
                    Save Changes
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
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function QuestionEditPage() {
  const { questionId } = Route.useParams();
  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-slate-950 text-slate-50 p-6">
        <QuestionEditContent questionId={questionId} />
      </div>
    </ProtectedRoute>
  );
}
