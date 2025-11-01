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
import { Pagination } from "@/components/ui/pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createFileRoute,
  Link,
  useNavigate,
  useSearch,
} from "@tanstack/react-router";
import { Loader, Smartphone, Search, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { fetchAvailablePlatforms, fetchDeviceTokensList } from "@/lib/api/device-tokens";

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
        user: "",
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

  const hasActiveFilters = search || platform;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-2">
          <Smartphone className="w-8 h-8 text-cyan-600" />
          <h1 className="text-3xl font-bold text-slate-50">Device Tokens</h1>
        </div>
        <p className="text-gray-400">Manage device tokens for push notifications</p>
      </div>

      {/* Filter Bar */}
      <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg border border-gray-200 dark:border-gray-700 space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search by device or token..."
                value={searchInput}
                onChange={(e) => handleSearchInputChange(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
          {hasActiveFilters && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleClearFilters}
              title="Clear filters"
              className="gap-2"
            >
              <X className="w-4 h-4" />
              Clear
            </Button>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          {availablePlatforms && availablePlatforms.length > 0 && (
            <div className="flex-1 min-w-[200px]">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Platform
              </label>
              <select
                value={platform || ""}
                onChange={(e) => handlePlatformChange(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-600"
              >
                <option value="">All Platforms</option>
                {availablePlatforms.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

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
      <div className="min-h-screen bg-slate-950 text-slate-50 p-6">
        <DeviceTokensContent />
      </div>
    </ProtectedRoute>
  );
}