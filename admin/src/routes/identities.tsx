import { Badge } from "@/components/ui/badge";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EditButton } from "@/components/ui/edit-button";
import { ErrorCard } from "@/components/ui/error-card";
import { FilterBar } from "@/components/ui/filter-bar";
import Heading from "@/components/ui/heading";
import { Pagination } from "@/components/ui/pagination";
import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { Loader } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { useAuth } from "@/contexts/AuthContext";
import { PERMISSION } from "@/lib/permissions";
import { fetchAvailableProviders, fetchIdentities } from "@/lib/api/identities";
import { searchUsers } from "@/lib/api/users";

interface IdentityListFilters {
  search?: string;
  provider?: string;
  user?: string;
}

interface IdentitiesSearch {
  page?: number;
  search?: string;
  provider?: string;
  user?: string;
}

export const Route = createFileRoute("/identities")({
  validateSearch: (search: Record<string, unknown>): IdentitiesSearch => ({
    page: typeof search.page === "number" && search.page > 0 ? search.page : 1,
    search: typeof search.search === "string" ? search.search : "",
    provider: typeof search.provider === "string" ? search.provider : "",
    user: typeof search.user === "string" ? search.user : "",
  }),
  component: IdentitiesPage,
});

interface IdentityListItem {
  _id: string;
  provider: string;
  identity: string;
  user: string;
  userName?: string;
  createdAt: string;
}

function IdentitiesContent() {
  const navigate = useNavigate();
  const { can } = useAuth();
  const searchParams = useSearch({ from: "/identities" });

  const page = searchParams.page || 1;
  const search = searchParams.search || "";
  const provider = searchParams.provider || "";
  const user = searchParams.user || "";

  // Local state for immediate input responsiveness
  const [searchInput, setSearchInput] = useState(search);
  const [userInput, setUserInput] = useState(user || "");
  const [userNamesMap, setUserNamesMap] = useState<Record<string, string>>({});

  const [pageSize] = useState(20);
  const [identities, setIdentities] = useState<IdentityListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [availableProviders, setAvailableProviders] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Refs for debouncing
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const userTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Sync local search input with URL params
  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  // Sync local user input with URL params
  useEffect(() => {
    setUserInput(user || "");
  }, [user]);

  // Fetch available providers on mount
  useEffect(() => {
    const fetchProviders = async () => {
      try {
        const providers = await fetchAvailableProviders();
        setAvailableProviders(providers);
      } catch (err) {
        console.error("Failed to fetch providers:", err);
      }
    };

    fetchProviders();
  }, []);

  // Cleanup debounce timers on unmount
  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
      if (userTimeoutRef.current) {
        clearTimeout(userTimeoutRef.current);
      }
    };
  }, []);

  // Fetch identities when filters or page changes
  useEffect(() => {
    const fetchIdentitiesData = async () => {
      setLoading(true);
      setError(null);

      try {
        const filters: IdentityListFilters = {
          search: search || undefined,
          provider: provider || undefined,
          user: user || undefined,
        };

        const response = await fetchIdentities(page, pageSize, filters);

        setIdentities(response.identities);
        setTotal(response.total);
        setTotalPages(response.totalPages);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Kimlikler yüklenemedi";
        setError(errorMessage);
        console.error("Error fetching identities:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchIdentitiesData();
  }, [page, pageSize, search, provider, user]);

  const handleClearFilters = () => {
    navigate({
      to: "/identities",
      search: {
        page: 1,
        search: "",
        provider: "",
        user: "",
      },
      replace: true,
    });
  };

  const handlePageChange = (newPage: number) => {
    navigate({
      to: "/identities",
      search: {
        ...searchParams,
        page: newPage,
      },
      replace: true,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSearchInputChange = useCallback(
    (value: string) => {
      setSearchInput(value);

      // Clear existing timeout
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }

      // Debounce navigation to avoid too many URL updates
      searchTimeoutRef.current = setTimeout(() => {
        navigate({
          to: "/identities",
          search: {
            ...searchParams,
            search: value,
            page: 1, // Reset to first page when searching
          },
          replace: true,
        });
      }, 300);
    },
    [navigate, searchParams],
  );

  const handleProviderChange = (newProvider: string) => {
    navigate({
      to: "/identities",
      search: {
        ...searchParams,
        provider: newProvider,
        page: 1, // Reset to first page when filtering
      },
      replace: true,
    });
  };

  const handleUserChange = (newUser: string) => {
    setUserInput(newUser);

    // Clear existing timeout
    if (userTimeoutRef.current) {
      clearTimeout(userTimeoutRef.current);
    }

    // Debounce navigation to avoid too many URL updates
    userTimeoutRef.current = setTimeout(() => {
      navigate({
        to: "/identities",
        search: {
          ...searchParams,
          user: newUser,
          page: 1, // Reset to first page when filtering
        },
        replace: true,
      });
    }, 1000);
  };

  // User search handler
  const handleUserSearch = useCallback(
    async (query: string) => {
      try {
        const users = await searchUsers(query);
        // Store user names in the map
        const newNamesMap = { ...userNamesMap };
        users.forEach((u) => {
          newNamesMap[u._id] = u.name || u._id;
        });
        setUserNamesMap(newNamesMap);

        return users.map((u) => ({
          id: u._id,
          label: u.name || u._id,
        }));
      } catch (error) {
        console.error("Error searching users:", error);
        return [];
      }
    },
    [userNamesMap],
  );

  // Get label for user ID
  const getUserLabel = useCallback(
    (id: string) => {
      return userNamesMap[id] || id;
    },
    [userNamesMap],
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Heading className="mb-2">Kimlik Yönetimi</Heading>
        <p className="text-ink-soft">
          Kullanıcı kimliklerini ve kimlik doğrulama sağlayıcılarını yönetin
        </p>
      </div>

      {/* Filter Bar */}
      <FilterBar
        search={searchInput}
        onSearchChange={handleSearchInputChange}
        provider={provider}
        onProviderChange={handleProviderChange}
        availableProviders={availableProviders}
        user={userInput}
        onUserChange={handleUserChange}
        onUserSearch={handleUserSearch}
        getUserLabel={getUserLabel}
        searchPlaceholder="Kimliğe veya sağlayıcıya göre ara..."
        onClearFilters={handleClearFilters}
      />

      {/* Error State */}
      {error && <ErrorCard error={error} />}

      {/* Identities Table */}
      <Card>
        <CardHeader>
          <CardTitle>Kimlik Listesi</CardTitle>
          <CardDescription>{total} kimlik bulundu</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="flex items-center gap-3">
                <Loader className="w-5 h-5 animate-spin text-accent-ink" />
                <span className="text-ink-faint">Kimlikler yükleniyor...</span>
              </div>
            </div>
          ) : identities.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-ink-soft">Kriterlerinize uyan kimlik bulunamadı</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line">
                      <th className="text-left py-3 px-4 font-semibold text-ink">Sağlayıcı</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Kimlik</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Kullanıcı ID</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Oluşturulma</th>
                      <th className="text-right py-3 px-4 font-semibold text-ink">İşlemler</th>
                    </tr>
                  </thead>
                  <tbody>
                    {identities.map((identity) => (
                      <tr
                        key={identity._id}
                        className="border-b border-line hover:bg-surface-muted transition-colors"
                      >
                        <td className="py-3 px-4">
                          <Badge>{identity.provider}</Badge>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-mono text-sm text-ink">{identity.identity}</span>
                        </td>
                        <td className="py-3 px-4">
                          {identity.userName ? (
                            <button
                              onClick={() => navigate({ to: `/user/${identity.user}` })}
                              className="text-sm text-accent-ink hover:underline"
                            >
                              {identity.userName}
                            </button>
                          ) : (
                            <span className="font-mono text-sm text-ink-soft">{identity.user}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-ink-soft">
                          {new Date(identity.createdAt).toLocaleDateString("tr-TR")}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {can(PERMISSION.identitiesWrite) ? (
                            <EditButton
                              to={`/identity/${identity._id}`}
                              aria-label={`${identity.identity} kimliğini düzenle`}
                            />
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

function IdentitiesPage() {
  return (
    <ProtectedRoute permission={PERMISSION.identitiesRead}>
      <div className="min-h-screen bg-canvas text-ink p-4 sm:p-6">
        <IdentitiesContent />
      </div>
    </ProtectedRoute>
  );
}
