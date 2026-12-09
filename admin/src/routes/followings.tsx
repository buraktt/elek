import { Badge } from "@/components/ui/badge";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EditButton } from "@/components/ui/edit-button";
import { ErrorCard } from "@/components/ui/error-card";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { Loader } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import Heading from "@/components/ui/heading";
import { useAuth } from "@/contexts/AuthContext";
import { fetchFollowingsList } from "@/lib/api/followings";
import { PERMISSION } from "@/lib/permissions";
import { searchUsers } from "@/lib/api/users";

interface FollowingListFilters {
  search?: string;
  type?: string;
  user?: string;
}

interface FollowingsSearch {
  page?: number;
  search?: string;
  type?: string;
  user?: string;
}

export const Route = createFileRoute("/followings")({
  validateSearch: (search: Record<string, unknown>): FollowingsSearch => ({
    page: typeof search.page === "number" && search.page > 0 ? search.page : 1,
    search: typeof search.search === "string" ? search.search : "",
    type: typeof search.type === "string" ? search.type : "",
    user: typeof search.user === "string" ? search.user : "",
  }),
  component: FollowingsPage,
});

interface FollowingListItem {
  _id: string;
  user: string;
  userName: string; // Added userName field
  type: "question" | "user";
  parent: string;
  createdAt: string;
}

function FollowingsContent() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const searchParams = useSearch({ from: "/followings" });

  const page = searchParams.page || 1;
  const search = searchParams.search || "";
  const type = searchParams.type || "";
  const user = searchParams.user || "";

  // Local state for immediate input responsiveness
  const [searchInput, setSearchInput] = useState(search);

  const [pageSize] = useState(20);
  const [followings, setFollowings] = useState<FollowingListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userNamesMap, setUserNamesMap] = useState<Record<string, string>>({});

  // Sync local search input with URL params
  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  // Fetch followings when filters or page changes
  useEffect(() => {
    const fetchFollowings = async () => {
      setLoading(true);
      setError(null);

      try {
        const filters: FollowingListFilters = {
          search: search || undefined,
          type: type || undefined,
          user: user || undefined,
        };

        const response = await fetchFollowingsList(page, pageSize, filters);

        setFollowings(response.followings);
        setTotal(response.total);
        setTotalPages(response.totalPages);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Takipler yüklenemedi";
        setError(errorMessage);
        console.error("Error fetching followings:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchFollowings();
  }, [page, pageSize, search, type, user]);

  const handleClearFilters = () => {
    navigate({
      to: "/followings",
      search: {
        page: 1,
        search: "",
        type: "",
        user: "",
      },
      replace: true,
    });
  };

  const handlePageChange = (newPage: number) => {
    navigate({
      to: "/followings",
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
          to: "/followings",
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

  const handleTypeChange = (newType: string) => {
    navigate({
      to: "/followings",
      search: {
        ...searchParams,
        type: newType,
        page: 1, // Reset to first page when filtering
      },
      replace: true,
    });
  };

  const handleUserChange = (newUser: string) => {
    navigate({
      to: "/followings",
      search: {
        ...searchParams,
        user: newUser,
        page: 1, // Reset to first page when filtering
      },
      replace: true,
    });
  };

  const handleUserSearch = useCallback(
    async (query: string) => {
      try {
        const users = await searchUsers(query, 10);
        const newNamesMap = { ...userNamesMap };
        users.forEach((u) => (newNamesMap[u._id] = u.name || u._id));
        setUserNamesMap(newNamesMap);
        return users.map((user) => ({ id: user._id, label: user.name }));
      } catch (error) {
        console.error("Error searching users:", error);
        return [];
      }
    },
    [userNamesMap],
  );

  const getUserLabel = useCallback(
    (userId: string) => userNamesMap[userId] || userId,
    [userNamesMap],
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Heading>Takip Yönetimi</Heading>
        <p className="text-ink-soft">Sistemdeki tüm takipleri yönetin ve görüntüleyin</p>
      </div>

      {/* Filter Bar */}
      <FilterBar
        search={searchInput}
        onSearchChange={handleSearchInputChange}
        type={type}
        onTypeChange={handleTypeChange}
        availableTypes={["question", "user"]}
        user={user}
        onUserChange={handleUserChange}
        onUserSearch={handleUserSearch}
        getUserLabel={getUserLabel}
        onClearFilters={handleClearFilters}
        searchPlaceholder="Kullanıcı adına veya üst öğe ID'sine göre ara..."
      />

      {/* Error State */}
      {error && <ErrorCard error={error} />}

      {/* Followings Table */}
      <Card>
        <CardHeader>
          <CardTitle>Takip Listesi</CardTitle>
          <CardDescription>{total} takip bulundu</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="flex items-center gap-3">
                <Loader className="w-5 h-5 animate-spin text-accent-ink" />
                <span className="text-ink-faint">Takipler yükleniyor...</span>
              </div>
            </div>
          ) : followings.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-ink-soft">Kriterlerinize uyan takip bulunamadı</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line">
                      <th className="text-left py-3 px-4 font-semibold text-ink">Kullanıcı ID</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Tür</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Üst Öğe</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">
                        Oluşturulma Tarihi
                      </th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">İşlemler</th>
                    </tr>
                  </thead>
                  <tbody>
                    {followings.map((following) => (
                      <tr
                        key={following._id}
                        className="border-b border-line hover:bg-surface-muted transition-colors"
                      >
                        <td className="py-3 px-4">
                          <span className="font-medium text-ink">{following.userName}</span>
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant={following.type === "question" ? "neutral" : "success"}>
                            {following.type === "question" ? "Soru" : "Kullanıcı"}
                          </Badge>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-ink-soft">{following.parent}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-ink-soft">
                            {new Date(following.createdAt).toLocaleDateString("tr-TR")}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {can(PERMISSION.followingsWrite) ? (
                            <EditButton to={`/following/${following._id}`} />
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

function FollowingsPage() {
  return (
    <ProtectedRoute permission={PERMISSION.followingsRead}>
      <div className="min-h-screen bg-canvas text-ink p-4 sm:p-6">
        <FollowingsContent />
      </div>
    </ProtectedRoute>
  );
}
