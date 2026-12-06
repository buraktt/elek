import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { AuthUser } from "@/lib/types";

/** The signed-in admin with their current roles and permissions. */
export async function fetchCurrentUser(): Promise<AuthUser> {
  const res = await fetchWithAuth("/api/me");
  if (!res.ok) throw new Error("Failed to load the session");
  const data = await res.json();
  return data.user as AuthUser;
}
