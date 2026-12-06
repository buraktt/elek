import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface PermissionDefinition {
  key: string;
  group: string;
  label: string;
  description: string;
}

export interface RoleDefinition {
  key: string;
  label: string;
  description: string;
  permissions: string[];
}

/** The permission catalog and the role bundles, owned by the admin API. */
export interface PermissionCatalog {
  permissions: PermissionDefinition[];
  roles: RoleDefinition[];
}

export async function fetchPermissionCatalog(): Promise<PermissionCatalog> {
  const res = await fetchWithAuth("/api/permissions");
  if (!res.ok) throw new Error("Failed to fetch the permission catalog");
  return res.json();
}
