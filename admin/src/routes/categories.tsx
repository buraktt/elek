import { ProtectedRoute } from "@/components/ProtectedRoute";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Pagination } from "@/components/ui/pagination";
import {
  createFileRoute,
  useNavigate,
  useSearch,
} from "@tanstack/react-router";
import { AlertCircle, FolderOpen, Loader } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { fetchCategoriesList } from "@/lib/api/categories";

interface CategoryListFilters {
  search?: string;
  isActive?: boolean | "all";
}

interface CategoriesSearch {
  page?: number;
  search?: string;
  isActive?: boolean | "all";
}

export const Route = createFileRoute("/categories")({
  validateSearch: (search: Record<string, unknown>): CategoriesSearch => ({
    page: typeof search.page === "number" && search.page > 0 ? search.page : 1,
    search: typeof search.search === "string" ? search.search : "",
    isActive: (() => {
      if (search.isActive === "all") return "all";
      if (search.isActive === "true") return true;
      if (search.isActive === "false") return false;
      if (typeof search.isActive === "boolean") return search.isActive;
      return "all";
    })(),
  }),
  component: CategoriesPage,
});

interface CategoryListItem {
  _id: string;
  label: string;
  questions: number;
  votes: number;
  skips: number;
  isActive: boolean;
  createdAt: string;
  createdBy: string;
}

function CategoriesContent() {
  const navigate = useNavigate();
  const searchParams = useSearch({ from: "/categories" });

  const page = searchParams.page || 1;
  const search = searchParams.search || "";
  const isActive = searchParams.isActive ?? "all";

  // Local state for immediate input responsiveness
  const [searchInput, setSearchInput] = useState(search);

  const [pageSize] = useState(20);
  const [categories, setCategories] = useState<CategoryListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sync local search input with URL params
  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  // Fetch categories when filters or page changes
  useEffect(() => {
    const fetchCategories = async () => {
      setLoading(true);
      setError(null);

      try {
        const filters: CategoryListFilters = {
          search: search || undefined,
          isActive: isActive !== "all" ? isActive : undefined,
        };

        const response = await fetchCategoriesList(page, pageSize, filters);

        setCategories(response.categories);
        setTotal(response.total);
        setTotalPages(response.totalPages);
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Failed to load categories";
        setError(errorMessage);
        console.error("Error fetching categories:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchCategories();
  }, [page, pageSize, search, isActive]);

  const handleClearFilters = () => {
    navigate({
      to: "/categories",
      search: {
        page: 1,
        search: "",
        isActive: "all",
      },
      replace: true,
    });
  };

  const handlePageChange = (newPage: number) => {
    navigate({
      to: "/categories",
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
          to: "/categories",
          search: {
            ...searchParams,
            search: newSearch,
            page: 1, // Reset to first page when searching
          },
          replace: true,
        });
      }, 1000);
    },
    [navigate, searchParams]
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
      to: "/categories",
      search: {
        ...searchParams,
        isActive: newIsActive,
        page: 1, // Reset to first page when filtering
      },
      replace: true,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-3">
            <FolderOpen className="w-8 h-8 text-cyan-600" />
            <h1 className="text-3xl font-bold text-slate-50">
              Categories Management
            </h1>
          </div>
          <Button
            onClick={() => navigate({ to: "/category-create" })}
            className="bg-cyan-600 hover:bg-cyan-700 text-white flex items-center gap-2"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 6v6m0 0v6m0-6h6m-6 0H6"
              />
            </svg>
            Create Category
          </Button>
        </div>
        <p className="text-gray-400">
          Manage and view all categories in the system
        </p>
      </div>

      {/* Simple Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Search */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Search
              </label>
              <input
                type="text"
                value={searchInput}
                onChange={(e) => handleSearchInputChange(e.target.value)}
                placeholder="Search categories..."
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-cyan-500 focus:border-cyan-500 dark:bg-gray-700 dark:text-white"
              />
            </div>

            {/* Status Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Status
              </label>
              <select
                value={isActive.toString()}
                onChange={(e) =>
                  handleIsActiveChange(
                    e.target.value === "all" ? "all" : e.target.value === "true"
                  )
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-cyan-500 focus:border-cyan-500 dark:bg-gray-700 dark:text-white"
              >
                <option value="all">All Status</option>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </div>

            {/* Clear Filters */}
            <div className="flex items-end">
              <button
                onClick={handleClearFilters}
                className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 rounded-md hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
              >
                Clear Filters
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Error State */}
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

      {/* Categories Table */}
      <Card>
        <CardHeader>
          <CardTitle>Categories List</CardTitle>
          <CardDescription>
            {total} categor{total !== 1 ? "ies" : "y"} found
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="flex items-center gap-3">
                <Loader className="w-5 h-5 animate-spin text-cyan-600" />
                <span className="text-gray-400">Loading categories...</span>
              </div>
            </div>
          ) : categories.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-gray-400">
                No categories found matching your criteria
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700">
                      <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">
                        ID
                      </th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">
                        Label
                      </th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">
                        Questions
                      </th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">
                        Votes
                      </th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">
                        Skips
                      </th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">
                        Status
                      </th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map((category) => (
                      <tr
                        key={category._id}
                        className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="max-w-xs truncate">
                            <span className="font-mono text-xs text-gray-600 dark:text-gray-400">
                              {category._id}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="max-w-xs truncate">
                            <span className="font-medium text-gray-900 dark:text-gray-100">
                              {category.label}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-gray-600 dark:text-gray-400">
                            {category.questions}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-gray-600 dark:text-gray-400">
                            {category.votes}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-gray-600 dark:text-gray-400">
                            {category.skips}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {category.isActive ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-300">
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-300">
                              Inactive
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            onClick={() =>
                              navigate({ to: `/category/${category._id}` })
                            }
                            className="inline-flex items-center gap-2 px-3 py-1 rounded text-xs font-medium bg-cyan-100 dark:bg-cyan-900 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-200 dark:hover:bg-cyan-800 transition-colors cursor-pointer"
                          >
                            <svg
                              className="w-3 h-3"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                              />
                            </svg>
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-700">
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

function CategoriesPage() {
  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-slate-950 text-slate-50 p-6">
        <CategoriesContent />
      </div>
    </ProtectedRoute>
  );
}
