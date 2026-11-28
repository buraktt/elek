import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorCard } from "@/components/ui/error-card";
import { FilterBar } from "@/components/ui/filter-bar";
import Heading from "@/components/ui/heading";
import { Pagination } from "@/components/ui/pagination";
import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { Loader, Vote } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { fetchQuestionsList } from "@/lib/api/questions";
import { searchUsers } from "@/lib/api/users";
import { fetchVotesList } from "@/lib/api/votes";

interface VoteListFilters {
  search?: string;
  user?: string;
  question?: string;
  category?: string;
}

interface VotesSearch {
  page?: number;
  search?: string;
  user?: string;
  question?: string;
  category?: string;
}

export const Route = createFileRoute("/votes")({
  validateSearch: (search: Record<string, unknown>): VotesSearch => ({
    page: typeof search.page === "number" && search.page > 0 ? search.page : 1,
    search: typeof search.search === "string" ? search.search : "",
    user: typeof search.user === "string" ? search.user : "",
    question: typeof search.question === "string" ? search.question : "",
    category: typeof search.category === "string" ? search.category : "",
  }),
  component: VotesPage,
});

function VotesContent() {
  const navigate = useNavigate();
  const searchParams = useSearch({ from: "/votes" });

  const page = searchParams.page || 1;
  const search = searchParams.search || "";
  const user = searchParams.user || "";
  const question = searchParams.question || "";
  const category = searchParams.category || "";

  const [searchInput, setSearchInput] = useState(search);
  const [userInput, setUserInput] = useState(user || "");
  const [userNamesMap, setUserNamesMap] = useState<Record<string, string>>({});
  const [questionInput, setQuestionInput] = useState(question || "");
  const [questionNamesMap, setQuestionNamesMap] = useState<Record<string, string>>({});

  const [pageSize] = useState(20);
  const [votes, setVotes] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sync local search & user input with URL params
  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  useEffect(() => {
    setUserInput(user || "");
  }, [user]);

  // Refs for debouncing
  const userTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // User search handler: uses searchUsers and caches names
  const handleUserSearch = useCallback(
    async (query: string) => {
      try {
        const results = await searchUsers(query, 10);
        const newMap = { ...userNamesMap };
        results.forEach((u) => {
          newMap[u._id] = u.name || u._id;
        });
        setUserNamesMap(newMap);

        return results.map((r) => ({ id: r._id, label: r.name || r._id }));
      } catch (err) {
        console.error("User search failed:", err);
        return [];
      }
    },
    [userNamesMap],
  );

  const getUserLabel = useCallback(
    (id: string) => {
      return userNamesMap[id] || id;
    },
    [userNamesMap],
  );

  // Question search handler: uses fetchQuestionsList and caches labels
  const handleQuestionSearch = useCallback(
    async (query: string) => {
      try {
        // Use questions list endpoint to search
        const res = await fetchQuestionsList(1, 10, { search: query });
        const results = res.questions || [];
        const newMap = { ...questionNamesMap };
        results.forEach((q) => {
          newMap[q._id] = q.text || q._id;
        });
        setQuestionNamesMap(newMap);

        return results.map((r) => ({ id: r._id, label: r.text || r._id }));
      } catch (err) {
        console.error("Question search failed:", err);
        return [];
      }
    },
    [questionNamesMap],
  );

  const getQuestionLabel = useCallback(
    (id: string) => {
      return questionNamesMap[id] || id;
    },
    [questionNamesMap],
  );

  const handleQuestionChange = (newQuestion: string) => {
    setQuestionInput(newQuestion);

    // Clear existing timeout
    if (userTimeoutRef.current) {
      clearTimeout(userTimeoutRef.current);
    }

    // Debounce navigation to avoid too many URL updates
    userTimeoutRef.current = setTimeout(() => {
      navigate({
        to: "/votes",
        search: { ...searchParams, question: newQuestion, page: 1 },
        replace: true,
      } as any);
    }, 1000);
  };

  const handleUserChange = (newUser: string) => {
    setUserInput(newUser);

    // Clear existing timeout
    if (userTimeoutRef.current) {
      clearTimeout(userTimeoutRef.current);
    }

    // Debounce navigation to avoid too many URL updates
    userTimeoutRef.current = setTimeout(() => {
      navigate({
        to: "/votes",
        search: { ...searchParams, user: newUser, page: 1 },
        replace: true,
      } as any);
    }, 1000);
  };

  useEffect(() => {
    const fetchVotes = async () => {
      setLoading(true);
      setError(null);

      try {
        const filters: VoteListFilters = {
          search: search || undefined,
          user: user || undefined,
          question: question || undefined,
          category: category || undefined,
        };

        const response = await fetchVotesList(page, pageSize, filters);

        setVotes(response.votes);
        setTotal(response.total);
        setTotalPages(response.totalPages);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Failed to load votes";
        setError(errorMessage);
        console.error("Error fetching votes:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchVotes();
  }, [page, pageSize, search, user, question, category]);

  const handleClearFilters = () => {
    navigate({
      to: "/votes",
      search: { page: 1, search: "", user: "", question: "", category: "" },
      replace: true,
    } as any);
  };

  const handlePageChange = (newPage: number) => {
    navigate({ to: "/votes", search: { ...searchParams, page: newPage }, replace: true } as any);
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
          to: "/votes",
          search: { ...searchParams, search: newSearch, page: 1 },
          replace: true,
        } as any);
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

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-3 mb-2">
          <Vote className="w-8 h-8 text-cyan-600" />
          <Heading>Votes</Heading>
        </div>
        <p className="text-gray-400">View and manage user votes on questions.</p>
      </div>

      <FilterBar
        search={searchInput}
        onSearchChange={handleSearchInputChange}
        user={userInput}
        onUserChange={handleUserChange}
        onUserSearch={handleUserSearch}
        getUserLabel={getUserLabel}
        question={questionInput}
        onQuestionChange={handleQuestionChange}
        onQuestionSearch={handleQuestionSearch}
        getQuestionLabel={getQuestionLabel}
        searchPlaceholder="Search votes by question, user, or category..."
        onClearFilters={handleClearFilters}
      />

      {error && <ErrorCard error={error} />}

      <Card>
        <CardHeader>
          <CardTitle>Vote Management</CardTitle>
          <CardDescription>View and manage user votes on questions.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading && votes.length === 0 ? (
            <div className="flex items-center justify-center py-12">
              <div className="flex items-center gap-3">
                <Loader className="w-5 h-5 animate-spin text-cyan-600" />
                <span className="text-gray-400">Loading votes...</span>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                {votes.map((vote) => (
                  <Card key={vote._id} className="p-4">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="font-medium text-cyan-600">{vote.user?.name}</span>
                          <span className="text-sm text-gray-500">voted on</span>
                          <span className="font-medium">{vote.category}</span>
                        </div>

                        <p className="text-sm text-gray-600 mb-2">
                          Question: {vote.question?.text}
                        </p>
                        <p className="text-sm text-gray-600 mb-2">Choice: {vote.choice?.text}</p>
                        <p className="text-xs text-gray-400">
                          {new Date(vote.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </Card>
                ))}

                {votes.length === 0 && !loading && (
                  <div className="text-center py-8 text-gray-500">No votes found.</div>
                )}

                {totalPages > 1 && (
                  <div className="mt-6">
                    <Pagination
                      currentPage={page}
                      totalPages={totalPages}
                      onPageChange={handlePageChange}
                      itemsPerPage={pageSize}
                      totalItems={total}
                    />
                  </div>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function VotesPage() {
  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-50 p-6">
        <VotesContent />
      </div>
    </ProtectedRoute>
  );
}
