import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EditButton } from "@/components/ui/edit-button";
import { ErrorCard } from "@/components/ui/error-card";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { Loader, MessageCircle } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { fetchChatsList } from "@/lib/api/chats";
import { searchUsers } from "@/lib/api/users";

interface ChatListFilters {
  search?: string;
  participants?: string[];
  messageSearch?: string;
}

interface ChatsSearch {
  page?: number;
  search?: string;
  participants?: string; // URL parameter as comma-separated string
  messageSearch?: string;
}

export const Route = createFileRoute("/chats")({
  validateSearch: (search: Record<string, unknown>): ChatsSearch => ({
    page: typeof search.page === "number" && search.page > 0 ? search.page : 1,
    search: typeof search.search === "string" ? search.search : "",
    participants: typeof search.participants === "string" ? search.participants : "",
    messageSearch: typeof search.messageSearch === "string" ? search.messageSearch : "",
  }),
  component: ChatsPage,
});

interface ChatListItem {
  _id: string;
  participants: Array<{
    userId: string;
    userName?: string; // Added userName field
    lastViewedAt?: string;
  }>;
  createdAt: string;
  updatedAt: string;
  lastMessageId?: string;
}

function ChatsContent() {
  const navigate = useNavigate();
  const searchParams = useSearch({ from: "/chats" });

  const page = searchParams.page || 1;
  const search = searchParams.search || "";
  const messageSearch = searchParams.messageSearch || "";
  const participants = useMemo(
    () =>
      searchParams.participants
        ? searchParams.participants
            .split(",")
            .map((id) => id.trim())
            .filter((id) => id.length > 0)
        : [],
    [searchParams.participants],
  );

  // Local state for immediate input responsiveness
  const [searchInput, setSearchInput] = useState(search);
  const [messageSearchInput, setMessageSearchInput] = useState(messageSearch);
  const [participantsInput, setParticipantsInput] = useState<string[]>(participants);
  const [userNamesMap, setUserNamesMap] = useState<Record<string, string>>({});
  const isInternalUpdateRef = useRef(false);

  const [pageSize] = useState(20);
  const [chats, setChats] = useState<ChatListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sync local search input with URL params
  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  // Sync local message search input with URL params
  useEffect(() => {
    setMessageSearchInput(messageSearch);
  }, [messageSearch]);

  // Sync local participants input with URL params
  useEffect(() => {
    if (!isInternalUpdateRef.current) {
      setParticipantsInput(participants);
    }
  }, [participants]);

  // Fetch names for existing participants
  useEffect(() => {
    const fetchParticipantNames = async () => {
      if (participants.length > 0) {
        const missingNames = participants.filter((id) => !userNamesMap[id]);
        if (missingNames.length > 0) {
          try {
            // For now, we'll just set them to their IDs since we don't have a batch API
            // In a real app, you'd want a batch API to get multiple user names
            const newNamesMap = { ...userNamesMap };
            missingNames.forEach((id) => {
              newNamesMap[id] = id; // Fallback to ID
            });
            setUserNamesMap(newNamesMap);
          } catch (error) {
            console.error("Error fetching participant names:", error);
          }
        }
      }
    };

    fetchParticipantNames();
  }, [participants, userNamesMap]);

  // Fetch chats when filters or page changes
  useEffect(() => {
    const fetchChats = async () => {
      setLoading(true);
      setError(null);

      try {
        const filters: ChatListFilters = {
          search: search || undefined,
          messageSearch: messageSearch || undefined,
          participants: participants.length > 0 ? participants : undefined,
        };

        const response = await fetchChatsList(page, pageSize, filters);

        setChats(response.chats);
        setTotal(response.total);
        setTotalPages(response.totalPages);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Failed to load chats";
        setError(errorMessage);
        console.error("Error fetching chats:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchChats();
  }, [page, pageSize, search, messageSearch, participants]);

  const handleClearFilters = () => {
    isInternalUpdateRef.current = true;
    navigate({
      to: "/chats",
      search: {
        page: 1,
        search: "",
        messageSearch: "",
        participants: undefined,
      },
      replace: true,
    });
    // Reset the flag after navigation
    setTimeout(() => {
      isInternalUpdateRef.current = false;
    }, 0);
  };

  const handlePageChange = (newPage: number) => {
    navigate({
      to: "/chats",
      search: {
        ...searchParams,
        page: newPage,
      },
      replace: true,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Debounced search handler
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const debouncedSearchChange = useCallback(
    (newSearch: string) => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      debounceRef.current = setTimeout(() => {
        isInternalUpdateRef.current = true;
        const currentParticipants = searchParams.participants || "";
        navigate({
          to: "/chats",
          search: {
            search: newSearch,
            participants: currentParticipants || undefined,
            page: 1, // Reset to first page when searching
          },
          replace: true,
        });
        // Reset the flag after navigation
        setTimeout(() => {
          isInternalUpdateRef.current = false;
        }, 0);
      }, 1000);
    },
    [navigate, searchParams.participants],
  );

  // Immediate input change handler
  const handleSearchInputChange = (newSearch: string) => {
    setSearchInput(newSearch);
    debouncedSearchChange(newSearch);
  };

  // Debounced message search handler
  const debouncedMessageSearchChange = useCallback(
    (newMessageSearch: string) => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      debounceRef.current = setTimeout(() => {
        isInternalUpdateRef.current = true;
        const currentSearch = searchParams.search || "";
        const currentParticipants = searchParams.participants || "";
        navigate({
          to: "/chats",
          search: {
            search: currentSearch,
            messageSearch: newMessageSearch,
            participants: currentParticipants || undefined,
            page: 1, // Reset to first page when searching
          },
          replace: true,
        });
        // Reset the flag after navigation
        setTimeout(() => {
          isInternalUpdateRef.current = false;
        }, 0);
      }, 1000);
    },
    [navigate, searchParams.search, searchParams.participants],
  );

  // Immediate message search input change handler
  const handleMessageSearchInputChange = (newMessageSearch: string) => {
    setMessageSearchInput(newMessageSearch);
    debouncedMessageSearchChange(newMessageSearch);
  };

  // Debounced participants handler
  const debouncedParticipantsChange = useCallback(
    (newParticipants: string[]) => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      debounceRef.current = setTimeout(() => {
        isInternalUpdateRef.current = true;
        const currentSearch = searchParams.search || "";
        navigate({
          to: "/chats",
          search: {
            search: currentSearch,
            participants: newParticipants.length > 0 ? newParticipants.join(",") : undefined,
            page: 1, // Reset to first page when filtering
          },
          replace: true,
        });
        // Reset the flag after navigation
        setTimeout(() => {
          isInternalUpdateRef.current = false;
        }, 0);
      }, 1000);
    },
    [navigate, searchParams.search],
  );

  // Immediate participants input change handler
  const handleParticipantsInputChange = (newParticipants: string[]) => {
    setParticipantsInput(newParticipants);
    debouncedParticipantsChange(newParticipants);
  };

  // Participants search handler
  const handleParticipantsSearch = useCallback(
    async (query: string) => {
      try {
        const users = await searchUsers(query);
        // Store user names in the map
        const newNamesMap = { ...userNamesMap };
        users.forEach((user) => {
          newNamesMap[user._id] = user.name || user._id;
        });
        setUserNamesMap(newNamesMap);

        return users.map((user) => ({
          id: user._id,
          label: user.name || user._id,
        }));
      } catch (error) {
        console.error("Error searching users:", error);
        return [];
      }
    },
    [userNamesMap],
  );

  // Get label for participant ID
  const getParticipantsLabel = useCallback(
    (id: string) => {
      return userNamesMap[id] || id;
    },
    [userNamesMap],
  );

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-2">
          <MessageCircle className="w-8 h-8 text-cyan-600" />
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-50">Chats Management</h1>
        </div>
        <p className="text-gray-400">Manage and view all chats in the system</p>
      </div>

      {/* Filter Bar */}
      <FilterBar
        search={searchInput}
        onSearchChange={handleSearchInputChange}
        searchPlaceholder="Search by chat ID..."
        messageSearch={messageSearchInput}
        onMessageSearchChange={handleMessageSearchInputChange}
        participants={participantsInput}
        onParticipantsChange={handleParticipantsInputChange}
        onParticipantsSearch={handleParticipantsSearch}
        getParticipantsLabel={getParticipantsLabel}
        onClearFilters={handleClearFilters}
      />

      {/* Error State */}
      {error && <ErrorCard error={error} />}

      {/* Chats Table */}
      <Card>
        <CardHeader>
          <CardTitle>Chats List</CardTitle>
          <CardDescription>
            {total} chat{total !== 1 ? "s" : ""} found
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="flex items-center gap-3">
                <Loader className="w-5 h-5 animate-spin text-cyan-600" />
                <span className="text-gray-400">Loading chats...</span>
              </div>
            </div>
          ) : chats.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-gray-400">No chats found matching your criteria</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700">
                      <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">
                        Chat ID
                      </th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">
                        Participants
                      </th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">
                        Created
                      </th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">
                        Updated
                      </th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {chats.map((chat) => (
                      <tr
                        key={chat._id}
                        className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <span className="font-mono text-sm text-gray-900 dark:text-gray-100">
                            {chat._id}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-2">
                            {chat.participants.length > 0 ? (
                              chat.participants.map((p, index) => (
                                <button
                                  key={index}
                                  onClick={() => navigate({ to: `/user/${p.userId}` })}
                                  className="inline-block px-2 py-1 text-xs bg-cyan-100 dark:bg-cyan-900 text-cyan-700 dark:text-cyan-300 rounded hover:bg-cyan-200 dark:hover:bg-cyan-800 transition-colors cursor-pointer"
                                  title={p.userId}
                                >
                                  {p.userName || p.userId}
                                </button>
                              ))
                            ) : (
                              <span className="text-gray-500 dark:text-gray-400 text-xs">
                                No participants
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-gray-600 dark:text-gray-400">
                          {new Date(chat.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-4 text-gray-600 dark:text-gray-400">
                          {new Date(chat.updatedAt).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-4">
                          <EditButton to={`/chat/${chat._id}`} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-700">
                <Pagination
                  currentPage={page}
                  totalPages={totalPages}
                  onPageChange={handlePageChange}
                  itemsPerPage={pageSize}
                  totalItems={total}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function ChatsPage() {
  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-50 p-6">
        <ChatsContent />
      </div>
    </ProtectedRoute>
  );
}
