import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface RefreshTokenListFilters {
  user?: string;
  userAgent?: string;
}

export interface RefreshTokenListItem {
  _id: string;
  user: string;
  userName?: string;
  userAgent?: string;
  createdAt: string;
}

export interface RefreshTokenListResponse {
  refreshTokens: RefreshTokenListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface RefreshToken {
  _id: string;
  user: string;
  userAgent?: string;
  createdAt: string;
}

export async function fetchRefreshTokensList(
  page = 1,
  pageSize = 20,
  filters?: RefreshTokenListFilters,
): Promise<RefreshTokenListResponse> {
  const res = await fetchWithAuth("/api/refresh-tokens", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ page, pageSize, filters }),
  });

  if (!res.ok) throw new Error("Failed to fetch refresh tokens");
  return res.json();
}

export async function fetchRefreshToken(refreshTokenId: string): Promise<RefreshToken> {
  const res = await fetchWithAuth(`/api/refresh-token/${refreshTokenId}`);
  if (!res.ok) throw new Error("Failed to fetch refresh token");
  return res.json();
}

export async function deleteRefreshToken(refreshTokenId: string) {
  const res = await fetchWithAuth(`/api/refresh-token/${refreshTokenId}`, {
    method: "DELETE",
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "Failed to delete refresh token");
  }

  return res.json();
}
