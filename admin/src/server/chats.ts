import { Chat, Message } from "@/lib/types";
import { db } from "./db";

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

    if (filters?.participants && filters.participants.length > 0) {
      // Filter chats that contain ALL specified participants
      filterQuery["participants.userId"] = { $all: filters.participants };
    }

    // For message search, we'll handle it in the aggregation pipeline
    const hasMessageSearch = filters?.messageSearch && filters.messageSearch.trim().length > 0;

    // Calculate pagination
    const skip = (page - 1) * pageSize;

    // Get total count - need to account for message search filtering
    let total: number;
    if (hasMessageSearch) {
      // For message search, we need to count chats that have matching messages
      const countPipeline = [
        { $match: filterQuery },
        {
          $lookup: {
            from: "messages",
            localField: "_id",
            foreignField: "chatId",
            as: "messages"
          }
        },
        {
          $match: {
            messages: {
              $elemMatch: {
                content: {
                  $regex: filters!.messageSearch!,
                  $options: "i"
                }
              }
            }
          }
        },
        { $count: "total" }
      ];
      const countResult = await db.collection("chats").aggregate(countPipeline).toArray();
      total = countResult.length > 0 ? countResult[0].total : 0;
    } else {
      total = await db.collection("chats").countDocuments(filterQuery);
    }
    const totalPages = Math.ceil(total / pageSize);

    // Get chats with participant names using aggregation
    const aggregationPipeline: any[] = [
      // Match filter query
      { $match: filterQuery },
    ];

    // If message search is specified, add message filtering
    if (hasMessageSearch) {
      aggregationPipeline.push(
        // Lookup messages for this chat
        {
          $lookup: {
            from: "messages",
            localField: "_id",
            foreignField: "chatId",
            as: "messages"
          }
        },
        // Filter chats that have at least one message matching the search
        {
          $match: {
            messages: {
              $elemMatch: {
                content: {
                  $regex: filters!.messageSearch!,
                  $options: "i"
                }
              }
            }
          }
        },
        // Remove messages array to avoid including it in final result
        { $project: { messages: 0 } }
      );
    }

    // Continue with participant processing
    aggregationPipeline.push(
      // Unwind participants to lookup each one
      { $unwind: { path: "$participants", preserveNullAndEmptyArrays: true } },
      // Lookup user name and profile image for each participant
      {
        $lookup: {
          from: "users",
          localField: "participants.userId",
          foreignField: "_id",
          as: "user"
        }
      },
      // Add userName and profileImage fields
      {
        $addFields: {
          "participants.userName": {
            $ifNull: [
              { $arrayElemAt: ["$user.name", 0] },
              "Unknown User"
            ]
          },
          "participants.profileImage": {
            $arrayElemAt: ["$user.profileImage", 0]
          }
        }
      },
      // Remove the temporary user lookup array
      { $project: { user: 0 } },
      // Group back by chat _id to reconstruct participants array
      {
        $group: {
          _id: "$_id",
          participants: { $push: "$participants" },
          createdAt: { $first: "$createdAt" },
          updatedAt: { $first: "$updatedAt" },
          lastMessageId: { $first: "$lastMessageId" }
        }
      },
      // Sort by updatedAt descending
      { $sort: { updatedAt: -1 } },
      // Pagination
      { $skip: skip },
      { $limit: pageSize }
    );

    const chats = await db
      .collection("chats")
      .aggregate(aggregationPipeline)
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
    const chats = await db
      .collection("chats")
      .aggregate([
        // Match the specific chat
        { $match: { _id: chatId } },
        // Unwind participants to lookup each one
        { $unwind: { path: "$participants", preserveNullAndEmptyArrays: true } },
        // Lookup user name and profile image for each participant
        {
          $lookup: {
            from: "users",
            localField: "participants.userId",
            foreignField: "_id",
            as: "user"
          }
        },
        // Add userName and profileImage fields
        {
          $addFields: {
            "participants.userName": {
              $ifNull: [
                { $arrayElemAt: ["$user.name", 0] },
                "Unknown User"
              ]
            },
            "participants.profileImage": {
              $arrayElemAt: ["$user.profileImage", 0]
            }
          }
        },
        // Remove the temporary user lookup array
        { $project: { user: 0 } },
        // Group back to reconstruct the chat with participants array
        {
          $group: {
            _id: "$_id",
            participants: { $push: "$participants" },
            createdAt: { $first: "$createdAt" },
            updatedAt: { $first: "$updatedAt" },
            lastMessageId: { $first: "$lastMessageId" }
          }
        }
      ])
      .toArray();

    if (!chats || chats.length === 0) {
      return null;
    }

    const chat = chats[0];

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

export async function getChatMessages(chatId: string, limit?: number, offset?: number): Promise<Message[]> {
  try {
    const messages = await db
      .collection("messages")
      .aggregate([
        // Match messages for this chat
        { $match: { chatId } },
        // Lookup sender name and profile image
        {
          $lookup: {
            from: "users",
            localField: "senderId",
            foreignField: "_id",
            as: "sender"
          }
        },
        // Add senderName and senderProfileImage fields
        {
          $addFields: {
            senderName: {
              $ifNull: [
                { $arrayElemAt: ["$sender.name", 0] },
                "Unknown User"
              ]
            },
            senderProfileImage: {
              $arrayElemAt: ["$sender.profileImage", 0]
            }
          }
        },
        // Remove the temporary sender lookup array
        { $project: { sender: 0 } },
        // Sort by createdAt descending (newest first) for pagination
        { $sort: { createdAt: -1 } },
        // Apply pagination if provided
        ...(offset ? [{ $skip: offset }] : []),
        ...(limit ? [{ $limit: limit }] : []),
        // Re-sort by createdAt ascending (oldest first) for display
        { $sort: { createdAt: 1 } }
      ])
      .toArray();

    return messages.map((message: any) => ({
      _id: (message._id?.toString?.() || message._id) as string,
      chatId: message.chatId,
      senderId: message.senderId,
      senderName: message.senderName,
      senderProfileImage: message.senderProfileImage,
      content: message.content,
      createdAt: message.createdAt?.toISOString?.() || new Date().toISOString(),
      replyTo: message.replyTo,
    }));
  } catch (error) {
    console.error("Error fetching chat messages:", error);
    throw new Error("Failed to fetch chat messages");
  }
}