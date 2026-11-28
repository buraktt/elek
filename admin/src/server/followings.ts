import { db } from "./db";

export interface Following {
  _id: string;
  user: string;
  type: "question" | "user";
  parent: string;
  createdAt: string;
}

export interface FollowingListFilters {
  search?: string;
  type?: string;
  user?: string;
}

export interface FollowingListResponse {
  followings: FollowingListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface FollowingListItem {
  _id: string;
  user: string;
  userName: string;
  type: "question" | "user";
  parent: string;
  createdAt: string;
}

export async function getFollowingsList(
  page: number = 1,
  pageSize: number = 20,
  filters?: FollowingListFilters
): Promise<FollowingListResponse> {
  try {
    // Build match query for aggregation
    const matchQuery: Record<string, any> = {};

    if (filters?.search) {
      matchQuery.$or = [
        { user: { $regex: filters.search, $options: "i" } },
        { parent: { $regex: filters.search, $options: "i" } }
      ];
    }

    if (filters?.type && filters.type !== "all") {
      matchQuery.type = filters.type;
    }

    if (filters?.user) {
      matchQuery.user = filters.user;
    }

    // Calculate pagination
    const skip = (page - 1) * pageSize;

    // For search with user names, we need to handle it differently
    let pipeline: any[] = [];

    if (filters?.search) {
      // If searching, we need to search both in followings fields and user names
      // First get users that match the search
      const matchingUsers = await db.collection("users")
        .find({ name: { $regex: filters.search, $options: "i" } })
        .project({ _id: 1 })
        .toArray();
      
      const userIds = matchingUsers.map(u => u._id.toString());
      
      // Update match query to include user IDs that match by name
      matchQuery.$or = [
        { user: { $regex: filters.search, $options: "i" } },
        { parent: { $regex: filters.search, $options: "i" } },
        { user: { $in: userIds } }
      ];
    }

    // Get total count
    const total = await db.collection("followings").countDocuments(matchQuery);
    const totalPages = Math.ceil(total / pageSize);

    // Aggregation pipeline
    pipeline = [
      { $match: matchQuery },
      {
        $lookup: {
          from: "users",
          localField: "user",
          foreignField: "_id",
          as: "userInfo"
        }
      },
      { $unwind: { path: "$userInfo", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1,
          user: 1,
          userName: { $ifNull: ["$userInfo.name", "$user"] }, // Fallback to user ID if name not found
          type: 1,
          parent: 1,
          createdAt: 1
        }
      },
      { $sort: { _id: -1 } },
      { $skip: skip },
      { $limit: pageSize }
    ];

    // Execute aggregation
    const followings = await db.collection("followings").aggregate(pipeline).toArray();

    // Format followings for response
    const formattedFollowings: FollowingListItem[] = followings.map(
      (following: any) => ({
        _id: following._id?.toString() || "",
        user: following.user || "",
        userName: following.userName || following.user || "", // Fallback to user ID
        type: following.type || "question",
        parent: following.parent || "",
        createdAt: following.createdAt?.toISOString?.() || new Date().toISOString(),
      })
    );

    return {
      followings: formattedFollowings,
      total,
      page,
      pageSize,
      totalPages,
    };
  } catch (error) {
    console.error("Error fetching followings list:", error);
    throw new Error("Failed to fetch followings list");
  }
}

export async function getFollowing(
  followingId: string
): Promise<Following | null> {
  try {
    const following = await db.collection("followings").findOne({
      _id: followingId,
    } as any);

    if (!following) {
      return null;
    }

    // Format the response
    return {
      _id: following._id?.toString() || "",
      user: following.user || "",
      type: following.type || "question",
      parent: following.parent || "",
      createdAt: following.createdAt?.toISOString?.() || new Date().toISOString(),
    };
  } catch (error) {
    console.error("Error fetching following:", error);
    throw new Error("Failed to fetch following");
  }
}

export async function updateFollowing(
  followingId: string,
  updateData: Partial<Following>
): Promise<Following> {
  try {
    const result = await db.collection("followings").findOneAndUpdate(
      { _id: followingId } as any,
      {
        $set: {
          ...updateData,
          updatedAt: new Date(),
        },
      },
      { returnDocument: "after" }
    );

    if (!result) {
      throw new Error("Following not found");
    }

    return {
      _id: result._id?.toString() || "",
      user: result.user || "",
      type: result.type || "question",
      parent: result.parent || "",
      createdAt: result.createdAt?.toISOString?.() || new Date().toISOString(),
    };
  } catch (error) {
    console.error("Error updating following:", error);
    throw new Error("Failed to update following");
  }
}

export async function deleteFollowing(followingId: string): Promise<void> {
  try {
    const result = await db.collection("followings").deleteOne({
      _id: followingId,
    } as any);

    if (result.deletedCount === 0) {
      throw new Error("Following not found");
    }
  } catch (error) {
    console.error("Error deleting following:", error);
    throw new Error("Failed to delete following");
  }
}

export async function createFollowing(
  followingData: Omit<Following, "_id" | "createdAt">
): Promise<Following> {
  try {
    const now = new Date();
    const result = await db.collection("followings").insertOne({
      ...followingData,
      createdAt: now,
    });

    return {
      _id: result.insertedId.toString(),
      user: followingData.user,
      type: followingData.type,
      parent: followingData.parent,
      createdAt: now.toISOString(),
    };
  } catch (error) {
    console.error("Error creating following:", error);
    throw new Error("Failed to create following");
  }
}