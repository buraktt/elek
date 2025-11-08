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
import { CategoryListItem } from "@/lib/api/categories";
import {
  fetchAvailableCategories,
  fetchSimilarQuestions,
  SimilarQuestion,
} from "@/lib/api/questions";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Loader, Search } from "lucide-react";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/moderate-similar")({
  component: ModerateSimilarPage,
});

function ModerateSimilarContent() {
  const navigate = useNavigate();

  const [question, setQuestion] = useState<any | null>(null);
  const [similarQuestions, setSimilarQuestions] = useState<SimilarQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<CategoryListItem[]>([]);

  // Fetch a random question for demonstration
  const fetchRandomQuestion = async () => {
    setLoading(true);
    setError(null);

    try {
      // For now, let's get a question from the questions list
      // In a real implementation, you might want to get unmoderated questions or a specific one
      const response = await fetch('/api/random-question', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      if (!response.ok) throw new Error('Failed to fetch question');

      const data = await response.json();
      if (data) {
        const randomQuestion = data;
        setQuestion(randomQuestion);

        // Fetch similar questions
        const similar = await fetchSimilarQuestions(randomQuestion._id);
        setSimilarQuestions(similar);
      } else {
        setError('No questions available');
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
    fetchRandomQuestion();
    fetchCategories();
  }, []);

  const handleBack = () => {
    navigate({ to: "/questions" });
  };

  const handleLoadAnother = () => {
    fetchRandomQuestion();
  };

  const getCategoryLabel = (categoryId: string) => {
    const category = categories.find((c) => c._id === categoryId);
    return category ? category.label : categoryId;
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
            <Search className="w-8 h-8 text-blue-600" />
            <Heading>Moderate Similar</Heading>
          </div>
        </div>
        <p className="text-gray-400">
          View similar questions from the Qdrant collection
        </p>
      </div>

      {/* Error Messages */}
      {error && <ErrorCard error={error} />}

      {/* Question Card */}
      <Card>
        <CardHeader>
          <CardTitle>Current Question</CardTitle>
          <CardDescription>
            Question being analyzed for similar content
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="flex items-center gap-3">
                <Loader className="w-5 h-5 animate-spin text-blue-600" />
                <span className="text-gray-400">Loading question...</span>
              </div>
            </div>
          ) : question ? (
            <div className="space-y-6">
              {/* Question Display */}
              <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-2">
                  Question:
                </h3>
                <p className="text-gray-700 dark:text-gray-300">
                  {question.text}
                </p>
              </div>

              {/* Category Display */}
              <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-2">
                  Category:
                </h3>
                <span className="text-gray-700 dark:text-gray-300">
                  {getCategoryLabel(question.category)}
                </span>
              </div>

              {/* Choices Display */}
              {question.choices && question.choices.length > 0 && (
                <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-2">
                    Choices:
                  </h3>
                  <div className="space-y-2">
                    {question.choices.map((choice: any, index: number) => (
                      <div key={choice._id || index} className="flex items-center justify-between">
                        <span className="text-gray-700 dark:text-gray-300">
                          {choice.text}
                        </span>
                        <span className="text-sm text-gray-500 dark:text-gray-400">
                          {choice.votes || 0} votes
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Load Another Button */}
              <div className="flex justify-end pt-4 border-t border-gray-200 dark:border-gray-700">
                <Button
                  onClick={handleLoadAnother}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  Load Another Question
                </Button>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center">
              <Search className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-400">
                No questions available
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
              {similarQuestions.map((similar, index) => (
                <div key={similar.id} className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div className="flex items-start justify-between mb-2">
                    <h4 className="font-semibold text-gray-900 dark:text-gray-100">
                      Similar Question {index + 1}
                    </h4>
                    <span className="text-sm text-gray-500 dark:text-gray-400">
                      Score: {(similar.score * 100).toFixed(1)}%
                    </span>
                  </div>
                  <p className="text-gray-700 dark:text-gray-300 mb-2">
                    {similar.payload.text}
                  </p>
                  {similar.payload.choices && (
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Choices: {similar.payload.choices}
                    </p>
                  )}
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Category: {getCategoryLabel(similar.payload.category)}
                  </p>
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

function ModerateSimilarPage() {
  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-50 p-6">
        <ModerateSimilarContent />
      </div>
    </ProtectedRoute>
  );
}