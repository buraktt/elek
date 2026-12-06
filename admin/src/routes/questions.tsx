import { Badge } from "@/components/ui/badge";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EditButton } from "@/components/ui/edit-button";
import { ErrorCard } from "@/components/ui/error-card";
import { FilterBar } from "@/components/ui/filter-bar";
import Heading from "@/components/ui/heading";
import { Pagination } from "@/components/ui/pagination";
import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { Loader, Shield } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { useAuth } from "@/contexts/AuthContext";
import { CategoryListItem } from "@/lib/api/categories";
import { PERMISSION } from "@/lib/permissions";
import { fetchAvailableCategories, fetchQuestionsList } from "@/lib/api/questions";

interface QuestionListFilters {
  search?: string;
  category?: string;
  isActive?: boolean | "all";
}

interface QuestionsSearch {
  page?: number;
  search?: string;
  category?: string;
  isActive?: boolean | "all";
}

export const Route = createFileRoute("/questions")({
  validateSearch: (search: Record<string, unknown>): QuestionsSearch => ({
    page: typeof search.page === "number" && search.page > 0 ? search.page : 1,
    search: typeof search.search === "string" ? search.search : "",
    category: typeof search.category === "string" ? search.category : "",
    isActive: (() => {
      if (search.isActive === "all") return "all";
      if (search.isActive === "true") return true;
      if (search.isActive === "false") return false;
      if (typeof search.isActive === "boolean") return search.isActive;
      return "all";
    })(),
  }),
  component: QuestionsPage,
});

interface QuestionListItem {
  _id: string;
  text: string;
  category: string;
  isActive: boolean;
  votes: number;
  createdAt: string;
  createdBy: string;
}

function QuestionsContent() {
  const navigate = useNavigate();
  const { can } = useAuth();
  const searchParams = useSearch({ from: "/questions" });

  const page = searchParams.page || 1;
  const search = searchParams.search || "";
  const isActive = searchParams.isActive ?? "all";
  const category = searchParams.category || "";

  // Local state for immediate input responsiveness
  const [searchInput, setSearchInput] = useState(search);

  const [pageSize] = useState(20);
  const [questions, setQuestions] = useState<QuestionListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [availableCategories, setAvailableCategories] = useState<CategoryListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sync local search input with URL params
  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  // Fetch available categories on mount
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const categories = await fetchAvailableCategories();
        setAvailableCategories(categories);
      } catch (err) {
        console.error("Failed to fetch categories:", err);
      }
    };

    fetchCategories();
  }, []);

  // Fetch questions when filters or page changes
  useEffect(() => {
    const fetchQuestions = async () => {
      setLoading(true);
      setError(null);

      try {
        const filters: QuestionListFilters = {
          search: search || undefined,
          isActive: isActive !== "all" ? isActive : undefined,
          category: category || undefined,
        };

        const response = await fetchQuestionsList(page, pageSize, filters);

        setQuestions(response.questions);
        setTotal(response.total);
        setTotalPages(response.totalPages);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Failed to load questions";
        setError(errorMessage);
        console.error("Error fetching questions:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchQuestions();
  }, [page, pageSize, search, isActive, category]);

  const handleClearFilters = () => {
    navigate({
      to: "/questions",
      search: {
        page: 1,
        search: "",
        isActive: "all",
        category: "",
      },
      replace: true,
    });
  };

  const handlePageChange = (newPage: number) => {
    navigate({
      to: "/questions",
      search: {
        ...searchParams,
        page: newPage,
      },
      replace: true,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Debounced search handler
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const debouncedSearchChange = useCallback(
    (newSearch: string) => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      debounceRef.current = setTimeout(() => {
        navigate({
          to: "/questions",
          search: {
            ...searchParams,
            search: newSearch,
            page: 1, // Reset to first page when searching
          },
          replace: true,
        });
      }, 1000);
    },
    [navigate, searchParams],
  );

  // Immediate input change handler
  const handleSearchInputChange = (newSearch: string) => {
    setSearchInput(newSearch);
    debouncedSearchChange(newSearch);
  };

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const handleIsActiveChange = (newIsActive: boolean | "all") => {
    navigate({
      to: "/questions",
      search: {
        ...searchParams,
        isActive: newIsActive,
        page: 1, // Reset to first page when filtering
      },
      replace: true,
    });
  };

  const handleCategoryChange = (newCategory: string) => {
    navigate({
      to: "/questions",
      search: {
        ...searchParams,
        category: newCategory,
        page: 1, // Reset to first page when filtering
      },
      replace: true,
    });
  };

  const getCategoryLabel = (categoryId: string) => {
    const category = availableCategories.find((c) => c._id === categoryId);
    return category ? category.label : categoryId;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <Heading>Questions Management</Heading>
          <Button
            onClick={() => navigate({ to: "/moderate-transfer" })}
            variant="outline"
            className="flex items-center gap-2"
          >
            <Shield className="w-4 h-4" />
            Moderate
          </Button>
        </div>
        <p className="text-ink-soft">Manage and view all questions in the system</p>
      </div>

      {/* Filter Bar */}
      <FilterBar
        search={searchInput}
        onSearchChange={handleSearchInputChange}
        isActive={isActive}
        onIsActiveChange={handleIsActiveChange}
        category={category}
        onCategoryChange={handleCategoryChange}
        availableCategories={availableCategories}
        onClearFilters={handleClearFilters}
      />

      {/* Error State */}
      {error && <ErrorCard error={error} />}

      {/* Questions Table */}
      <Card>
        <CardHeader>
          <CardTitle>Questions List</CardTitle>
          <CardDescription>
            {total} question{total !== 1 ? "s" : ""} found
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="flex items-center gap-3">
                <Loader className="w-5 h-5 animate-spin text-accent-ink" />
                <span className="text-ink-faint">Loading questions...</span>
              </div>
            </div>
          ) : questions.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-ink-soft">No questions found matching your criteria</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line">
                      <th className="text-left py-3 px-4 font-semibold text-ink">Question Text</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Category</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Votes</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Status</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {questions.map((question) => (
                      <tr
                        key={question._id}
                        className="border-b border-line hover:bg-surface-muted transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="max-w-xs truncate">
                            <span className="font-medium text-ink">{question.text}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <Badge>{getCategoryLabel(question.category)}</Badge>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-ink-soft">{question.votes}</span>
                        </td>
                        <td className="py-3 px-4">
                          {question.isActive ? (
                            <Badge variant="success">Active</Badge>
                          ) : (
                            <Badge>Inactive</Badge>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {can(PERMISSION.questionsWrite) ? (
                            <EditButton to={`/question/${question._id}`} />
                          ) : (
                            <span className="text-ink-faint">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="mt-6 pt-6 border-t border-line">
                <Pagination
                  currentPage={page}
                  totalPages={totalPages}
                  onPageChange={handlePageChange}
                  itemsPerPage={pageSize}
                  totalItems={total}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function QuestionsPage() {
  return (
    <ProtectedRoute permission={PERMISSION.questionsRead}>
      <div className="min-h-screen bg-canvas text-ink p-6">
        <QuestionsContent />
      </div>
    </ProtectedRoute>
  );
}
