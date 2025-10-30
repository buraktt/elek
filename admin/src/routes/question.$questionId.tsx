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
import { Choice, fetchQuestion, updateQuestion } from "@/lib/api/questions";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle,
  HelpCircle,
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

  // Fetch question on mount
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

  const handleSave = async () => {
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
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate({ to: "/questions" })}
            className="gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Questions
          </Button>
          <HelpCircle className="w-8 h-8 text-cyan-600" />
          <div>
            <h1 className="text-3xl font-bold text-slate-50">Edit Question</h1>
            <p className="text-gray-400">Manage question details and choices</p>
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

      {/* Question Form */}
      <Card>
        <CardHeader>
          <CardTitle>Question Details</CardTitle>
          <CardDescription>
            Edit the question text, category, and status
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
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
            <Input
              value={formData.category || ""}
              onChange={(e) => handleInputChange("category", e.target.value)}
              placeholder="Enter category..."
            />
          </div>

          {/* Active Status */}
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="isActive"
              checked={formData.isActive ?? true}
              onChange={(e) => handleInputChange("isActive", e.target.checked)}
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

          {/* Stats (Read-only) */}
          {question && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-gray-50 dark:bg-gray-900 rounded-md">
              <div className="text-center">
                <div className="text-2xl font-bold text-cyan-600">
                  {question.votes}
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  Total Votes
                </div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-cyan-600">
                  {question.skips}
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  Skips
                </div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  {question.likes}
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  Likes
                </div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">
                  {question.dislikes}
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  Dislikes
                </div>
              </div>
            </div>
          )}

          {/* Save Button */}
          <div className="flex justify-end pt-6 border-t border-gray-200 dark:border-gray-700">
            <Button onClick={handleSave} disabled={saving} className="gap-2">
              {saving ? (
                <Loader className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </div>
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
