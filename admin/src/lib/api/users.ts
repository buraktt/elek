import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { Identity } from "@/lib/types";

export interface UserListFilters {
  search?: string;
  isActive?: boolean | "all";
  role?: string;
}

export interface UserListItem {
  _id: string;
  name: string;
  roles: string[];
  isActive: boolean;
  createdAt?: string;
  profileImage?: string;
}

export interface UserListResponse {
  users: UserListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function fetchUsersList(
  page = 1,
  pageSize = 20,
  filters?: UserListFilters,
): Promise<UserListResponse> {
  const res = await fetchWithAuth("/api/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ page, pageSize, filters }),
  });

  if (!res.ok) throw new Error("Failed to fetch users");
  return res.json();
}

export async function fetchAvailableRoles(): Promise<string[]> {
  const res = await fetchWithAuth("/api/users/roles", {
    method: "GET",
    headers: { "Content-Type": "application/json" },
  });

  if (!res.ok) throw new Error("Failed to fetch roles");
  return res.json();
}

export interface UserSearchResult {
  _id: string;
  name: string;
}

export async function searchUsers(query: string, limit = 10): Promise<UserSearchResult[]> {
  const res = await fetchWithAuth(
    `/api/users/search?q=${encodeURIComponent(query)}&limit=${limit}`,
    {
      method: "GET",
      headers: { "Content-Type": "application/json" },
    },
  );

  if (!res.ok) throw new Error("Failed to search users");
  return res.json();
}

export async function fetchUser(userId: string) {
  const res = await fetchWithAuth(`/api/user/${userId}`);
  if (!res.ok) throw new Error("Failed to fetch user");
  return res.json();
}

export async function updateUser(userId: string, payload: any) {
  const res = await fetchWithAuth(`/api/user/${userId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "Failed to update user");
  }

  return res.json();
}

export async function fetchEditableUser(userId: string) {
  const res = await fetchWithAuth(`/api/users/edit/${userId}`);
  if (!res.ok) throw new Error("Failed to fetch user");
  return res.json();
}

export async function updateEditableUser(userId: string, payload: any) {
  const res = await fetchWithAuth(`/api/users/edit/${userId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "Failed to update user");
  }

  return res.json();
}

export async function fetchUserIdentities(userId: string): Promise<Identity[]> {
  const res = await fetchWithAuth(`/api/user/${userId}/identities`);
  if (!res.ok) throw new Error("Failed to fetch user identities");
  return res.json();
}
