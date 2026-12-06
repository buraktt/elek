import { Badge } from "@/components/ui/badge";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorCard } from "@/components/ui/error-card";
import Heading from "@/components/ui/heading";
import { Pagination } from "@/components/ui/pagination";
import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { Loader } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { CreateButton } from "@/components/ui/create-button";
import { EditButton } from "@/components/ui/edit-button";
import { FilterBar } from "@/components/ui/filter-bar";
import { useAuth } from "@/contexts/AuthContext";
import { fetchCategoriesList } from "@/lib/api/categories";
import { PERMISSION } from "@/lib/permissions";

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
  const { can } = useAuth();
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
        const errorMessage = err instanceof Error ? err.message : "Failed to load categories";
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
          <Heading>Categories Management</Heading>
          {can(PERMISSION.categoriesWrite) && (
            <CreateButton text="Create Category" to="/category-create" />
          )}
        </div>
        <p className="text-ink-soft">Manage and view all categories in the system</p>
      </div>

      {/* Filter Bar */}
      <FilterBar
        search={searchInput}
        onSearchChange={handleSearchInputChange}
        isActive={isActive}
        onIsActiveChange={handleIsActiveChange}
        onClearFilters={handleClearFilters}
      />

      {/* Error State */}
      {error && <ErrorCard error={error} />}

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
                <Loader className="w-5 h-5 animate-spin text-accent-ink" />
                <span className="text-ink-faint">Loading categories...</span>
              </div>
            </div>
          ) : categories.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-ink-soft">No categories found matching your criteria</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line">
                      <th className="text-left py-3 px-4 font-semibold text-ink">ID</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Label</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Questions</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Votes</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Skips</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Status</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map((category) => (
                      <tr
                        key={category._id}
                        className="border-b border-line hover:bg-surface-muted transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="max-w-xs truncate">
                            <span className="font-mono text-xs text-ink-soft">{category._id}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="max-w-xs truncate">
                            <span className="font-medium text-ink">{category.label}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-ink-soft">{category.questions}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-ink-soft">{category.votes}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-ink-soft">{category.skips}</span>
                        </td>
                        <td className="py-3 px-4">
                          {category.isActive ? (
                            <Badge variant="success">Active</Badge>
                          ) : (
                            <Badge>Inactive</Badge>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {can(PERMISSION.categoriesWrite) ? (
                            <EditButton to={`/category/${category._id}`} />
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

function CategoriesPage() {
  return (
    <ProtectedRoute permission={PERMISSION.categoriesRead}>
      <div className="min-h-screen bg-canvas text-ink p-6">
        <CategoriesContent />
      </div>
    </ProtectedRoute>
  );
}
