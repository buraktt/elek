import { fetchWithAuth } from "@/lib/fetchWithAuth";

/** One back-office account as `GET /api/admin-users` returns it. */
export interface AdminUserListItem {
  _id: string;
  email: string;
  name: string;
  roles: string[];
  /** Permissions granted on top of the roles. */
  grants: string[];
  /** Role bundles plus grants, resolved by the API. */
  permissions: string[];
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminUsersFilters {
  search?: string;
  role?: string;
  isActive?: boolean | "all";
}

export interface AdminUsersResponse {
  adminUsers: AdminUserListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdminUserPayload {
  email: string;
  name: string;
  roles: string[];
  grants: string[];
  isActive?: boolean;
}

async function errorMessage(res: Response, fallback: string): Promise<string> {
  const data = await res.json().catch(() => ({}));
  return typeof data.error === "string" && data.error.length > 0 ? data.error : fallback;
}

export async function fetchAdminUsers(
  page = 1,
  pageSize = 20,
  filters?: AdminUsersFilters,
): Promise<AdminUsersResponse> {
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (filters?.search) params.set("search", filters.search);
  if (filters?.role) params.set("role", filters.role);
  if (filters?.isActive !== undefined && filters.isActive !== "all") {
    params.set("isActive", String(filters.isActive));
  }

  const res = await fetchWithAuth(`/api/admin-users?${params.toString()}`);
  if (!res.ok) throw new Error(await errorMessage(res, "Failed to fetch admin users"));
  return res.json();
}

export async function fetchAdminUser(adminUserId: string): Promise<AdminUserListItem> {
  const res = await fetchWithAuth(`/api/admin-users/${adminUserId}`);
  if (!res.ok) throw new Error(await errorMessage(res, "Failed to fetch the admin user"));
  return res.json();
}

export async function createAdminUser(
  payload: AdminUserPayload & { password: string },
): Promise<AdminUserListItem> {
  const res = await fetchWithAuth("/api/admin-users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await errorMessage(res, "Failed to create the admin user"));
  return res.json();
}

export async function updateAdminUser(
  adminUserId: string,
  payload: Partial<AdminUserPayload>,
): Promise<AdminUserListItem> {
  const res = await fetchWithAuth(`/api/admin-users/${adminUserId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await errorMessage(res, "Failed to update the admin user"));
  return res.json();
}

export async function resetAdminUserPassword(adminUserId: string, password: string): Promise<void> {
  const res = await fetchWithAuth(`/api/admin-users/${adminUserId}/password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) throw new Error(await errorMessage(res, "Failed to reset the password"));
}

export async function deleteAdminUser(adminUserId: string): Promise<void> {
  const res = await fetchWithAuth(`/api/admin-users/${adminUserId}`, { method: "DELETE" });
  if (!res.ok) throw new Error(await errorMessage(res, "Failed to delete the admin user"));
}
