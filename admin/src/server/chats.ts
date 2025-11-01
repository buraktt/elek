import { Chat, Message } from "@/lib/types";
import { db } from "./db";

export interface ChatListFilters {
  search?: string;
}

export interface ChatListItem {
  _id: string;
  participants: Array<{
    userId: string;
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

export async function getChatsList(
  page: number = 1,
  pageSize: number = 20,
  filters?: ChatListFilters
): Promise<ChatListResponse> {
  try {
    // Build filter query
    const filterQuery: Record<string, any> = {};

    if (filters?.search) {
      // For now, we'll search by chat ID since participants might be complex
      filterQuery._id = {
        $regex: filters.search,
        $options: "i", // case-insensitive
      };
    }

    // Calculate pagination
    const skip = (page - 1) * pageSize;

    // Get total count
    const total = await db.collection("chats").countDocuments(filterQuery);
    const totalPages = Math.ceil(total / pageSize);

    // Get chats
    const chats = await db
      .collection("chats")
      .find(filterQuery)
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(pageSize)
      .toArray();

    const formattedChats: ChatListItem[] = chats.map((chat: any) => ({
      _id: chat._id?.toString?.() || chat._id,
      participants: chat.participants || [],
      createdAt: chat.createdAt?.toISOString?.() || new Date().toISOString(),
      updatedAt: chat.updatedAt?.toISOString?.() || new Date().toISOString(),
      lastMessageId: chat.lastMessageId,
    }));

    return {
      chats: formattedChats,
      total,
      page,
      pageSize,
      totalPages,
    };
  } catch (error) {
    console.error("Error fetching chats list:", error);
    throw new Error("Failed to fetch chats list");
  }
}

export async function getChat(chatId: string): Promise<Chat | null> {
  try {
    const chat = await db.collection("chats").findOne({
      _id: chatId,
    } as any);

    if (!chat) {
      return null;
    }

    // Format the response
    return {
      _id: (chat._id?.toString?.() || chat._id) as string,
      participants: chat.participants || [],
      createdAt: chat.createdAt?.toISOString?.() || new Date().toISOString(),
      updatedAt: chat.updatedAt?.toISOString?.() || new Date().toISOString(),
      lastMessageId: chat.lastMessageId,
    };
  } catch (error) {
    console.error("Error fetching chat:", error);
    throw new Error("Failed to fetch chat");
  }
}

export async function getChatMessages(chatId: string): Promise<Message[]> {
  try {
    const messages = await db
      .collection("messages")
      .find({ chatId })
      .sort({ createdAt: 1 }) // Oldest first
      .toArray();

    return messages.map((message: any) => ({
      _id: (message._id?.toString?.() || message._id) as string,
      chatId: message.chatId,
      senderId: message.senderId,
      content: message.content,
      createdAt: message.createdAt?.toISOString?.() || new Date().toISOString(),
      replyTo: message.replyTo,
    }));
  } catch (error) {
    console.error("Error fetching chat messages:", error);
    throw new Error("Failed to fetch chat messages");
  }
}