import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface DeviceTokenListFilters {
  search?: string;
  platform?: string;
  user?: string;
}

export interface DeviceTokenListItem {
  _id: string;
  user: string;
  userName?: string;
  device: string;
  platform: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeviceTokenListResponse {
  deviceTokens: DeviceTokenListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface DeviceToken {
  _id: string;
  user: string;
  device: string;
  createdAt: string;
  platform: string;
  token: string;
  updatedAt: string;
}

export async function fetchDeviceTokensList(
  page = 1,
  pageSize = 20,
  filters?: DeviceTokenListFilters,
): Promise<DeviceTokenListResponse> {
  const res = await fetchWithAuth("/api/device-tokens", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ page, pageSize, filters }),
  });

  if (!res.ok) throw new Error("Cihaz jetonları alınamadı");
  return res.json();
}

export async function fetchAvailablePlatforms(): Promise<string[]> {
  const res = await fetchWithAuth("/api/device-tokens/platforms", {
    method: "GET",
    headers: { "Content-Type": "application/json" },
  });

  if (!res.ok) throw new Error("Platformlar alınamadı");
  return res.json();
}

export async function fetchDeviceToken(deviceTokenId: string): Promise<DeviceToken> {
  const res = await fetchWithAuth(`/api/device-token/${deviceTokenId}`);
  if (!res.ok) throw new Error("Cihaz jetonu alınamadı");
  return res.json();
}

export async function updateDeviceToken(deviceTokenId: string, payload: Partial<DeviceToken>) {
  const res = await fetchWithAuth(`/api/device-token/${deviceTokenId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "Cihaz jetonu güncellenemedi");
  }

  return res.json();
}

export async function deleteDeviceToken(deviceTokenId: string) {
  const res = await fetchWithAuth(`/api/device-token/${deviceTokenId}`, {
    method: "DELETE",
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "Cihaz jetonu silinemedi");
  }

  return res.json();
}
