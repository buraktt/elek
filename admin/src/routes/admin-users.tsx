import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CreateButton } from "@/components/ui/create-button";
import { EditButton } from "@/components/ui/edit-button";
import { ErrorCard } from "@/components/ui/error-card";
import { FilterBar } from "@/components/ui/filter-bar";
import Heading from "@/components/ui/heading";
import { Pagination } from "@/components/ui/pagination";
import { useAuth } from "@/contexts/AuthContext";
import { AdminUserListItem, AdminUsersFilters, fetchAdminUsers } from "@/lib/api/admin-users";
import { fetchPermissionCatalog, PermissionCatalog } from "@/lib/api/permissions";
import { PERMISSION, permissionSummary, roleLabel } from "@/lib/permissions";
import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { Loader } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

interface AdminUsersSearch {
  page?: number;
  search?: string;
  role?: string;
  isActive?: boolean | "all";
}

export const Route = createFileRoute("/admin-users")({
  validateSearch: (search: Record<string, unknown>): AdminUsersSearch => ({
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
  component: AdminUsersPage,
});

function AdminUsersContent() {
  const navigate = useNavigate();
  const searchParams = useSearch({ from: "/admin-users" });
  const { user, can } = useAuth();

  const page = searchParams.page || 1;
  const search = searchParams.search || "";
  const isActive = searchParams.isActive ?? "all";
  const role = searchParams.role || "";

  const [searchInput, setSearchInput] = useState(search);
  const [pageSize] = useState(20);
  const [adminUsers, setAdminUsers] = useState<AdminUserListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [catalog, setCatalog] = useState<PermissionCatalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  useEffect(() => {
    const loadCatalog = async () => {
      try {
        setCatalog(await fetchPermissionCatalog());
      } catch (err) {
        console.error("Failed to fetch the permission catalog:", err);
      }
    };
    loadCatalog();
  }, []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const filters: AdminUsersFilters = {
          search: search || undefined,
          role: role || undefined,
          isActive: isActive !== "all" ? isActive : undefined,
        };
        const response = await fetchAdminUsers(page, pageSize, filters);
        setAdminUsers(response.adminUsers);
        setTotal(response.total);
        setTotalPages(response.totalPages);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load admin users");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [page, pageSize, search, isActive, role]);

  const handleClearFilters = () => {
    navigate({
      to: "/admin-users",
      search: { page: 1, search: "", isActive: "all", role: "" },
      replace: true,
    });
  };

  const handlePageChange = (newPage: number) => {
    navigate({ to: "/admin-users", search: { ...searchParams, page: newPage }, replace: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const debouncedSearchChange = useCallback(
    (newSearch: string) => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      debounceRef.current = setTimeout(() => {
        navigate({
          to: "/admin-users",
          search: { ...searchParams, search: newSearch, page: 1 },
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
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const handleIsActiveChange = (newIsActive: boolean | "all") => {
    navigate({
      to: "/admin-users",
      search: { ...searchParams, isActive: newIsActive, page: 1 },
      replace: true,
    });
  };

  const handleRoleChange = (newRole: string) => {
    navigate({
      to: "/admin-users",
      search: { ...searchParams, role: newRole, page: 1 },
      replace: true,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Heading className="mb-2">Admin Users</Heading>
          <p className="text-ink-soft">
            Back-office accounts, their roles and the permissions those roles grant
          </p>
        </div>
        {can(PERMISSION.adminUsersWrite) && (
          <CreateButton text="New Admin User" to="/admin-user-create" />
        )}
      </div>

      <FilterBar
        search={searchInput}
        onSearchChange={handleSearchInputChange}
        isActive={isActive}
        onIsActiveChange={handleIsActiveChange}
        role={role}
        onRoleChange={handleRoleChange}
        availableRoles={catalog?.roles.map((entry) => entry.key)}
        onClearFilters={handleClearFilters}
        searchPlaceholder="Search by name or email..."
      />

      {error && <ErrorCard error={error} />}

      <Card>
        <CardHeader>
          <CardTitle>Accounts</CardTitle>
          <CardDescription>
            {total} account{total !== 1 ? "s" : ""} found
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="flex items-center gap-3">
                <Loader className="w-5 h-5 animate-spin text-accent-ink" />
                <span className="text-ink-faint">Loading admin users...</span>
              </div>
            </div>
          ) : adminUsers.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-ink-soft">No accounts found matching your criteria</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line">
                      <th className="text-left py-3 px-4 font-semibold text-ink">Name</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Email</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Roles</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Permissions</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Status</th>
                      <th className="text-left py-3 px-4 font-semibold text-ink">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adminUsers.map((item) => (
                      <tr
                        key={item._id}
                        className="border-b border-line hover:bg-surface-muted transition-colors"
                      >
                        <td className="py-3 px-4">
                          <span className="font-medium text-ink">{item.name || "—"}</span>
                          {item._id === user?._id && (
                            <Badge className="ml-2" variant="accent">
                              you
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 px-4 text-ink-soft">{item.email}</td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-2">
                            {item.roles.length > 0 ? (
                              item.roles.map((entry) => (
                                <Badge key={entry} variant="accent">
                                  {roleLabel(catalog, entry)}
                                </Badge>
                              ))
                            ) : (
                              <span className="text-ink-soft text-xs">No roles</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-ink-soft">
                          {permissionSummary(item.permissions)}
                          {item.grants.length > 0 && (
                            <span className="text-ink-faint"> (+{item.grants.length} granted)</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {item.isActive ? (
                            <Badge variant="success">Active</Badge>
                          ) : (
                            <Badge>Inactive</Badge>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <EditButton to={`/admin-user/${item._id}`} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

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

function AdminUsersPage() {
  return (
    <ProtectedRoute permission={PERMISSION.adminUsersRead}>
      <div className="min-h-screen bg-canvas text-ink p-6">
        <AdminUsersContent />
      </div>
    </ProtectedRoute>
  );
}
