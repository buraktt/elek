import { ProtectedRoute } from "@/components/ProtectedRoute";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { EditButton } from "@/components/ui/edit-button";
import { ErrorCard } from "@/components/ui/error-card";
import { FilterBar } from "@/components/ui/filter-bar";
import Heading from "@/components/ui/heading";
import { Pagination } from "@/components/ui/pagination";
import {
    createFileRoute,
    Link,
    useNavigate,
    useSearch,
} from "@tanstack/react-router";
import { Loader, Smartphone } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { fetchAvailablePlatforms, fetchDeviceTokensList } from "@/lib/api/device-tokens";
import { searchUsers } from "@/lib/api/users";

interface DeviceTokenListFilters {
  search?: string;
  platform?: string;
  user?: string;
}

interface DeviceTokensSearch {
  page?: number;
  search?: string;
  platform?: string;
  user?: string;
}

export const Route = createFileRoute("/device-tokens")({
  validateSearch: (search: Record<string, unknown>): DeviceTokensSearch => ({
    page: typeof search.page === "number" && search.page > 0 ? search.page : 1,
    search: typeof search.search === "string" ? search.search : "",
    platform: typeof search.platform === "string" ? search.platform : "",
    user: typeof search.user === "string" ? search.user : "",
  }),
  component: DeviceTokensPage,
});

interface DeviceTokenListItem {
  _id: string;
  user: string;
  userName?: string;
  device: string;
  platform: string;
  createdAt: string;
  updatedAt: string;
}

function DeviceTokensContent() {
  const navigate = useNavigate();
  const searchParams = useSearch({ from: "/device-tokens" });

  const page = searchParams.page || 1;
  const search = searchParams.search || "";
  const platform = searchParams.platform || "";
  const user = searchParams.user || "";

  // Local state for immediate input responsiveness
  const [searchInput, setSearchInput] = useState(search);
  const [userInput, setUserInput] = useState(user || "");
  const [userNamesMap, setUserNamesMap] = useState<Record<string, string>>({});
  const [pageSize] = useState(20);
  const [deviceTokens, setDeviceTokens] = useState<DeviceTokenListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [availablePlatforms, setAvailablePlatforms] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sync local search input with URL params
  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  // Sync local user input with URL params
  useEffect(() => {
    setUserInput(user || "");
  }, [user]);

  // Fetch available platforms on mount
  useEffect(() => {
    const fetchPlatforms = async () => {
      try {
        const platforms = await fetchAvailablePlatforms();
        setAvailablePlatforms(platforms);
      } catch (err) {
        console.error("Failed to fetch platforms:", err);
      }
    };

    fetchPlatforms();
  }, []);

  // Fetch device tokens when filters or page changes
  useEffect(() => {
    const fetchTokens = async () => {
      setLoading(true);
      setError(null);

      try {
        const filters: DeviceTokenListFilters = {
          search: search || undefined,
          platform: platform || undefined,
          user: user || undefined,
        };

        const response = await fetchDeviceTokensList(page, pageSize, filters);

        setDeviceTokens(response.deviceTokens);
        setTotal(response.total);
        setTotalPages(response.totalPages);
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Failed to load device tokens";
        setError(errorMessage);
        console.error("Error fetching device tokens:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchTokens();
  }, [page, pageSize, search, platform, user]);

  const handleClearFilters = () => {
    navigate({
      to: "/device-tokens",
      search: {
        page: 1,
        search: "",
        platform: "",
        user: undefined,
      },
      replace: true,
    });
  };

  const handlePageChange = (newPage: number) => {
    navigate({
      to: "/device-tokens",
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
          to: "/device-tokens",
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

  // User search handler
  const handleUserSearch = useCallback(async (query: string) => {
    try {
      const users = await searchUsers(query);
      // Store user names in the map
      const newNamesMap = { ...userNamesMap };
      users.forEach(u => {
        newNamesMap[u._id] = u.name || u._id;
      });
      setUserNamesMap(newNamesMap);
      
      return users.map(u => ({
        id: u._id,
        label: u.name || u._id
      }));
    } catch (error) {
      console.error("Error searching users:", error);
      return [];
    }
  }, [userNamesMap]);

  // Get label for user ID
  const getUserLabel = useCallback((id: string) => {
    return userNamesMap[id] || id;
  }, [userNamesMap]);

  const handlePlatformChange = (newPlatform: string) => {
    navigate({
      to: "/device-tokens",
      search: {
        ...searchParams,
        platform: newPlatform,
        page: 1, // Reset to first page when filtering
      },
      replace: true,
    });
  };

  // Debounced user handler
  const debouncedUserChange = useCallback(
    (newUser: string) => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      debounceRef.current = setTimeout(() => {
        navigate({
          to: "/device-tokens",
          search: {
            ...searchParams,
            user: newUser || undefined,
            page: 1, // Reset to first page when filtering
          },
          replace: true,
        });
      }, 1000);
    },
    [navigate, searchParams]
  );

  // Immediate user input change handler
  const handleUserInputChange = (newUser: string) => {
    setUserInput(newUser);
    debouncedUserChange(newUser);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-2">
          <Smartphone className="w-8 h-8 text-cyan-600" />
          <Heading>Device Tokens</Heading>
        </div>
        <p className="text-gray-400">Manage device tokens for push notifications</p>
      </div>

      {/* Filter Bar */}
      <FilterBar
        search={searchInput}
        onSearchChange={handleSearchInputChange}
        platform={platform}
        onPlatformChange={handlePlatformChange}
        availablePlatforms={availablePlatforms}
        user={userInput}
        onUserChange={handleUserInputChange}
        onUserSearch={handleUserSearch}
        getUserLabel={getUserLabel}
        searchPlaceholder="Search by device or token..."
        onClearFilters={handleClearFilters}
      />

      {/* Error State */}
      {error && <ErrorCard error={error} />}

      {/* Device Tokens Table */}
      <Card>
        <CardHeader>
          <CardTitle>Device Tokens List</CardTitle>
          <CardDescription>
            {total} device token{total !== 1 ? "s" : ""} found
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="flex items-center gap-3">
                <Loader className="w-5 h-5 animate-spin text-cyan-600" />
                <span className="text-gray-400">Loading device tokens...</span>
              </div>
            </div>
          ) : deviceTokens.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-gray-400">
                No device tokens found matching your criteria
              </p>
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
                        Device
                      </th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">
                        Platform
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
                    {deviceTokens.map((token) => (
                      <tr
                        key={token._id}
                        className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <Link
                            to="/user/$userId"
                            params={{ userId: token.user }}
                            className="font-medium text-cyan-600 hover:text-cyan-700 dark:text-cyan-400 dark:hover:text-cyan-300 transition-colors"
                          >
                            {token.userName || token.user}
                          </Link>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-mono text-sm text-gray-600 dark:text-gray-400">
                            {token.device}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300">
                            {token.platform}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-gray-600 dark:text-gray-400">
                          {new Date(token.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-4">
                          <EditButton to={`/device-token/${token._id}`} />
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

function DeviceTokensPage() {
  return (
    <ProtectedRoute>
  <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-50 p-6">
        <DeviceTokensContent />
      </div>
    </ProtectedRoute>
  );
}