import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface Identity {
  _id: string;
  provider: string;
  identity: string;
  user: string;
  data?: any;
  createdAt: string;
  updatedAt: string;
}

export interface IdentityListResponse {
  identities: Identity[];
  total: number;
  totalPages: number;
  page: number;
  pageSize: number;
}

export interface IdentityFilters {
  search?: string;
  provider?: string;
  user?: string;
}

export async function fetchIdentities(
  page: number = 1,
  pageSize: number = 20,
  filters: IdentityFilters = {}
): Promise<IdentityListResponse> {
  const params = new URLSearchParams({
    page: page.toString(),
    pageSize: pageSize.toString(),
  });

  if (filters.search) params.append("search", filters.search);
  if (filters.provider) params.append("provider", filters.provider);
  if (filters.user) params.append("user", filters.user);

  const res = await fetchWithAuth(`/api/identities?${params}`);
  if (!res.ok) throw new Error("Failed to fetch identities");
  return res.json();
}

export async function fetchIdentity(identityId: string): Promise<Identity> {
  const res = await fetchWithAuth(`/api/identity/${identityId}`);
  if (!res.ok) throw new Error("Failed to fetch identity");
  return res.json();
}

export async function createIdentity(identityData: {
  provider: string;
  identity: string;
  user: string;
  data?: any;
}): Promise<Identity> {
  const res = await fetchWithAuth("/api/identities/create", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(identityData),
  });
  if (!res.ok) throw new Error("Failed to create identity");
  return res.json();
}

export async function updateIdentity(
  identityId: string,
  updateData: {
    provider?: string;
    identity?: string;
    user?: string;
    data?: any;
  }
): Promise<Identity> {
  const res = await fetchWithAuth(`/api/identity/${identityId}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(updateData),
  });
  if (!res.ok) throw new Error("Failed to update identity");
  return res.json();
}

export async function deleteIdentity(identityId: string): Promise<void> {
  const res = await fetchWithAuth(`/api/identity/${identityId}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to delete identity");
}

export async function fetchAvailableProviders(): Promise<string[]> {
  const res = await fetchWithAuth("/api/identities/providers");
  if (!res.ok) throw new Error("Failed to fetch providers");
  return res.json();
}