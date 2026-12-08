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
import { fetchAvailableRoles, fetchUsersList } from "@/lib/api/users";
import { PERMISSION } from "@/lib/permissions";
import { fallbackToFullImage, getProfileImageUrl } from "@/lib/utils";

interface UserListFilters {
  search?: string;
  isActive?: boolean | "all";
  role?: string;
}

interface UsersSearch {
  page?: number;
  search?: string;
  role?: string;
  isActive?: boolean | "all";
}

export const Route = createFileRoute("/users")({
  validateSearch: (search: Record<string, unknown>): UsersSearch => ({
    page: typeof search.page === "number" && search.page > 0 ? search.page : 1,
    search: typeof search.search === "string" ? search.search : "",
    role: typeof search.role === "string" ? search.role : "",
    isActive: (() => {
      if (search.isActive === "all") return "all";
      if (search.isActive === "true") return true;
      if (search.isActive === "false") return false;
      if (typeof search.isActive === "boolean") return search.isActive;
      return "all";
    })(),
  }),
  component: UsersPage,
});

interface UserListItem {
  _id: string;
  name: string;
  roles: string[];
  isActive: boolean;
  createdAt?: string;
  profileImage?: string;
}

function UsersContent() {
  const navigate = useNavigate();
  const searchParams = useSearch({ from: "/users" });
  const { can } = useAuth();

  const page = searchParams.page || 1;
  const search = searchParams.search || "";
  const isActive = searchParams.isActive ?? "all";
  const role = searchParams.role || "";

  // Local state for immediate input responsiveness
  const [searchInput, setSearchInput] = useState(search);

  const [pageSize] = useState(20);
  const [users, setUsers] = useState<UserListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [availableRoles, setAvailableRoles] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sync local search input with URL params
  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  // Fetch available roles on mount
  useEffect(() => {
    const fetchRoles = async () => {
      try {
        const roles = await fetchAvailableRoles();
        setAvailableRoles(roles);
      } catch (err) {
        console.error("Failed to fetch roles:", err);
      }
    };

    fetchRoles();
  }, []);

  // Fetch users when filters or page changes
  useEffect(() => {
    const fetchUsers = async () => {
      setLoading(true);
      setError(null);

      try {
        const filters: UserListFilters = {
          search: search || undefined,
          isActive: isActive !== "all" ? isActive : undefined,
          role: role || undefined,
        };

        const response = await fetchUsersList(page, pageSize, filters);

        setUsers(response.users);
        setTotal(response.total);
        setTotalPages(response.totalPages);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Failed to load users";
        setError(errorMessage);
        console.error("Error fetching users:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
  }, [page, pageSize, search, isActive, role]);

  const handleClearFilters = () => {
    navigate({
      to: "/users",
      search: {
        page: 1,
        search: "",
        isActive: "all",
        role: "",
      },
      replace: true,
    });
  };

  const handlePageChange = (newPage: number) => {
    navigate({
      to: "/users",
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
          to: "/users",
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
      to: "/users",
      search: {
        ...searchParams,
        isActive: newIsActive,
        page: 1, // Reset to first page when filtering
      },
      replace: true,
    });
  };

  const handleRoleChange = (newRole: string) => {
    navigate({
      to: "/users",
      search: {
        ...searchParams,
        role: newRole,
        page: 1, // Reset to first page when filtering
      },
      replace: true,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Heading className="mb-2">Users Management</Heading>
        <p className="text-ink-soft">Manage and view all users in the system</p>
      </div>

      {/* Filter Bar */}
      <FilterBar
        search={searchInput}
        onSearchChange={handleSearchInputChange}
        isActive={isActive}
        onIsActiveChange={handleIsActiveChange}
        role={role}
        onRoleChange={handleRoleChange}
        availableRoles={availableRoles}
        onClearFilters={handleClearFilters}
      />

      {/* Error State */}
      {error && <ErrorCard error={error} />}

      {/* Users Table */}
      <Card>
        <CardHeader>
          <CardTitle>Users List</CardTitle>
          <CardDescription>
            {total} user{total !== 1 ? "s" : ""} found
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="flex items-center gap-3">
                <Loader className="w-5 h-5 animate-spin text-accent-ink" />
                <span className="text-ink-faint">Loading users...</span>
              </div>
            </div>
          ) : users.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-ink-soft">No users found matching your criteria</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line">
                      <th className="text-left py-3 px-4 font-semibold text-ink">
                        Profile Picture
                      </th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Name</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Roles</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Status</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Actions</th>
                      {/* <th className="text-left py-3 px-4 font-semibold text-ink">
                        Created
                      </th> */}
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user) => (
                      <tr
                        key={user._id}
                        className="border-b border-line hover:bg-surface-muted transition-colors"
                      >
                        <td className="py-3 px-4">
                          {user.profileImage ? (
                            <img
                              src={getProfileImageUrl(user.profileImage, true)}
                              onError={fallbackToFullImage(user.profileImage)}
                              alt={`${user.name}'s profile`}
                              className="w-10 h-10 rounded-full object-cover"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-surface-muted flex items-center justify-center">
                              <span className="text-ink-soft text-sm font-medium">
                                {user.name.charAt(0).toUpperCase()}
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-medium text-ink">{user.name}</span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-2">
                            {user.roles.length > 0 ? (
                              user.roles.map((r) => <Badge key={r}>{r}</Badge>)
                            ) : (
                              <span className="text-ink-soft text-xs">No roles</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          {user.isActive ? (
                            <Badge variant="success">Active</Badge>
                          ) : (
                            <Badge>Inactive</Badge>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {can(PERMISSION.usersWrite) ? (
                            <EditButton to={`/user/${user._id}`} />
                          ) : (
                            <span className="text-ink-faint">—</span>
                          )}
                        </td>
                        {/* <td className="py-3 px-4 text-ink-soft">
                          {user.createdAt
                            ? new Date(user.createdAt).toLocaleDateString()
                            : "-"}
                        </td> */}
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

function UsersPage() {
  return (
    <ProtectedRoute permission={PERMISSION.usersRead}>
      <div className="min-h-screen bg-canvas text-ink p-6">
        <UsersContent />
      </div>
    </ProtectedRoute>
  );
}
