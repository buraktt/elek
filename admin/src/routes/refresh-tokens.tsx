import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EditButton } from "@/components/ui/edit-button";
import { ErrorCard } from "@/components/ui/error-card";
import { FilterBar } from "@/components/ui/filter-bar";
import Heading from "@/components/ui/heading";
import { Pagination } from "@/components/ui/pagination";
import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { Loader } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { fetchRefreshTokensList } from "@/lib/api/refresh-tokens";
import { searchUsers } from "@/lib/api/users";

interface RefreshTokensSearch {
  page?: number;
  user?: string;
  userAgent?: string;
}

export const Route = createFileRoute("/refresh-tokens")({
  validateSearch: (search: Record<string, unknown>): RefreshTokensSearch => ({
    page: typeof search.page === "number" && search.page > 0 ? search.page : 1,
    user: typeof search.user === "string" ? search.user : "",
    userAgent: typeof search.userAgent === "string" ? search.userAgent : "",
  }),
  component: RefreshTokensPage,
});

interface RefreshTokenListItem {
  _id: string;
  user: string;
  userName?: string;
  userAgent?: string;
  createdAt: string;
}

function RefreshTokensContent() {
  const navigate = useNavigate();
  const searchParams = useSearch({ from: "/refresh-tokens" });

  const page = searchParams.page || 1;
  const user = searchParams.user || "";
  const userAgent = searchParams.userAgent || "";

  const [userInput, setUserInput] = useState(user || "");
  const [searchInput, setSearchInput] = useState(userAgent || "");
  const [userNamesMap, setUserNamesMap] = useState<Record<string, string>>({});
  const [pageSize] = useState(20);
  const [refreshTokens, setRefreshTokens] = useState<RefreshTokenListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setUserInput(user || "");
  }, [user]);

  useEffect(() => {
    setSearchInput(userAgent || "");
  }, [userAgent]);

  useEffect(() => {
    const fetchList = async () => {
      setLoading(true);
      setError(null);

      try {
        const filters: any = {
          user: user || undefined,
          userAgent: userAgent || undefined,
        };

        const res = await fetchRefreshTokensList(page, pageSize, filters);

        setRefreshTokens(res.refreshTokens);
        setTotal(res.total);
        setTotalPages(res.totalPages);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Failed to load refresh tokens";
        setError(errorMessage);
        console.error("Error fetching refresh tokens:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchList();
  }, [page, pageSize, user, userAgent]);

  const handleClearFilters = () => {
    navigate({
      to: "/refresh-tokens",
      search: { page: 1, user: undefined, userAgent: "" },
      replace: true,
    });
  };

  const handlePageChange = (newPage: number) => {
    navigate({ to: "/refresh-tokens", search: { ...searchParams, page: newPage }, replace: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const debouncedUserChange = useCallback(
    (newUser: string) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        navigate({
          to: "/refresh-tokens",
          search: { ...searchParams, user: newUser || undefined, page: 1 },
          replace: true,
        });
      }, 1000);
    },
    [navigate, searchParams],
  );

  const handleUserInputChange = (newUser: string) => {
    setUserInput(newUser);
    debouncedUserChange(newUser);
  };

  const debouncedSearchChange = useCallback(
    (newSearch: string) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        navigate({
          to: "/refresh-tokens",
          search: { ...searchParams, userAgent: newSearch || "", page: 1 },
          replace: true,
        });
      }, 1000);
    },
    [navigate, searchParams],
  );

  const handleSearchInputChange = (newSearch: string) => {
    setSearchInput(newSearch);
    debouncedSearchChange(newSearch);
  };

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const handleUserSearch = useCallback(
    async (query: string) => {
      try {
        const users = await searchUsers(query);
        const newNamesMap = { ...userNamesMap };
        users.forEach((u) => (newNamesMap[u._id] = u.name || u._id));
        setUserNamesMap(newNamesMap);
        return users.map((u) => ({ id: u._id, label: u.name || u._id }));
      } catch (err) {
        console.error("Error searching users:", err);
        return [];
      }
    },
    [userNamesMap],
  );

  const getUserLabel = useCallback((id: string) => userNamesMap[id] || id, [userNamesMap]);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-3 mb-2">
          <Heading>Refresh Tokens</Heading>
        </div>
        <p className="text-gray-400">Manage refresh tokens for user sessions</p>
      </div>

      <FilterBar
        search={searchInput}
        onSearchChange={handleSearchInputChange}
        user={userInput}
        onUserChange={handleUserInputChange}
        onUserSearch={handleUserSearch}
        getUserLabel={getUserLabel}
        searchPlaceholder="Filter by user agent or user..."
        onClearFilters={handleClearFilters}
      />

      {error && <ErrorCard error={error} />}

      <Card>
        <CardHeader>
          <CardTitle>Refresh Tokens List</CardTitle>
          <CardDescription>
            {total} refresh token{total !== 1 ? "s" : ""} found
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="flex items-center gap-3">
                <Loader className="w-5 h-5 animate-spin text-cyan-600" />
                <span className="text-gray-400">Loading refresh tokens...</span>
              </div>
            </div>
          ) : refreshTokens.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-gray-400">No refresh tokens found matching your criteria</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700">
                      <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">
                        User
                      </th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">
                        User Agent
                      </th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">
                        Created
                      </th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {refreshTokens.map((rt) => (
                      <tr
                        key={rt._id}
                        className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <Link
                            to="/user/$userId"
                            params={{ userId: rt.user }}
                            className="font-medium text-cyan-600 hover:text-cyan-700 dark:text-cyan-400 dark:hover:text-cyan-300 transition-colors"
                          >
                            {rt.userName || rt.user}
                          </Link>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-gray-600 dark:text-gray-400">{rt.userAgent}</span>
                        </td>
                        <td className="py-3 px-4 text-gray-600 dark:text-gray-400">
                          {new Date(rt.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-4">
                          <EditButton to={`/refresh-token/${rt._id}`} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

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

function RefreshTokensPage() {
  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-50 p-6">
        <RefreshTokensContent />
      </div>
    </ProtectedRoute>
  );
}
