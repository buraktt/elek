import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface VoteListFilters {
  search?: string;
  user?: string;
  question?: string;
  category?: string;
}

export async function fetchVotesList(page = 1, pageSize = 20, filters?: VoteListFilters) {
  const res = await fetchWithAuth("/api/votes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ page, pageSize, filters }),
  });

  if (!res.ok) throw new Error("Failed to fetch votes");

  return res.json();
}
