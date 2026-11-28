import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { Chat, Message } from "@/lib/types";

export interface ChatListFilters {
  search?: string;
  participants?: string[];
  messageSearch?: string;
}

export interface ChatListItem {
  _id: string;
  participants: Array<{
    userId: string;
    userName?: string;
    profileImage?: string;
    lastViewedAt?: string;
  }>;
  createdAt: string;
  updatedAt: string;
  lastMessageId?: string;
}

export interface ChatListResponse {
  chats: ChatListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function fetchChatsList(
  page = 1,
  pageSize = 20,
  filters?: ChatListFilters
): Promise<ChatListResponse> {
  const res = await fetchWithAuth("/api/chats", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ page, pageSize, filters }),
  });

  if (!res.ok) throw new Error("Failed to fetch chats");
  return res.json();
}

export interface ChatWithMessages extends Chat {
  messages: Message[];
}

export async function fetchChat(
  chatId: string,
  limit = 20,
  offset = 0
): Promise<ChatWithMessages> {
  const params = new URLSearchParams();
  params.append("limit", limit.toString());
  params.append("offset", offset.toString());

  const res = await fetchWithAuth(`/api/chat/${chatId}?${params.toString()}`);
  if (!res.ok) throw new Error("Failed to fetch chat");
  return res.json();
}

export async function fetchChatMessages(
  chatId: string,
  limit = 20,
  offset = 0
): Promise<Message[]> {
  const params = new URLSearchParams();
  params.append("limit", limit.toString());
  params.append("offset", offset.toString());

  const res = await fetchWithAuth(`/api/chat/${chatId}?${params.toString()}`);
  if (!res.ok) throw new Error("Failed to fetch chat messages");
  const data = await res.json();
  return data.messages || [];
}