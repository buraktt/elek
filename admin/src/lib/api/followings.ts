import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface FollowingListFilters {
  search?: string;
  type?: string;
  user?: string;
}

export interface FollowingListItem {
  _id: string;
  user: string;
  userName: string;
  type: "question" | "user";
  parent: string;
  createdAt: string;
}

export interface FollowingListResponse {
  followings: FollowingListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface Following {
  _id: string;
  user: string;
  type: "question" | "user";
  parent: string;
  createdAt: string;
}

export async function fetchFollowingsList(
  page = 1,
  pageSize = 20,
  filters?: FollowingListFilters
): Promise<FollowingListResponse> {
  const res = await fetchWithAuth("/api/followings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ page, pageSize, filters }),
  });

  if (!res.ok) throw new Error("Failed to fetch followings");
  return res.json();
}

export async function fetchFollowing(followingId: string): Promise<Following> {
  const res = await fetchWithAuth(`/api/following/${followingId}`);
  if (!res.ok) throw new Error("Failed to fetch following");
  return res.json();
}

export async function updateFollowing(
  followingId: string,
  payload: any
): Promise<Following> {
  const res = await fetchWithAuth(`/api/following/${followingId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "Failed to update following");
  }

  return res.json();
}

export async function deleteFollowing(followingId: string): Promise<void> {
  const res = await fetchWithAuth(`/api/following/${followingId}`, {
    method: "DELETE",
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "Failed to delete following");
  }
}

export async function createFollowing(
  payload: Partial<Following>
): Promise<Following> {
  const res = await fetchWithAuth("/api/followings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "Failed to create following");
  }

  return res.json();
}