import { db } from "./db";

export interface RefreshTokenListFilters {
  user?: string;
  userAgent?: string;
}

export interface RefreshTokenListItem {
  _id: string;
  user: string;
  userName?: string;
  userAgent?: string;
  createdAt: string;
}

export interface RefreshToken {
  _id: string;
  user: string;
  userAgent?: string;
  createdAt: string;
}

export async function getRefreshTokensList(
  page: number = 1,
  pageSize: number = 20,
  filters?: RefreshTokenListFilters,
): Promise<{
  refreshTokens: RefreshTokenListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  try {
    const filterQuery: Record<string, any> = {};

    if (filters?.user) {
      filterQuery.user = filters.user;
    }

    if (filters?.userAgent) {
      filterQuery.userAgent = { $regex: filters.userAgent, $options: "i" };
    }

    const skip = (page - 1) * pageSize;

    const total = await db.collection("refresh_tokens").countDocuments(filterQuery);
    const totalPages = Math.ceil(total / pageSize);

    const refreshTokens = await db
      .collection("refresh_tokens")
      .aggregate([
        { $match: filterQuery },
        {
          $lookup: {
            from: "users",
            localField: "user",
            foreignField: "_id",
            as: "userInfo",
          },
        },
        { $unwind: { path: "$userInfo", preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 1,
            user: 1,
            userAgent: 1,
            createdAt: 1,
            userName: { $ifNull: ["$userInfo.name", "Unknown User"] },
          },
        },
        { $sort: { _id: -1 } },
        { $skip: skip },
        { $limit: pageSize },
      ])
      .toArray();

    const formatted = refreshTokens.map((rt: any) => ({
      _id: rt._id?.toString() || "",
      user: rt.user?.toString() || "",
      userName: rt.userName || "Unknown User",
      userAgent: rt.userAgent || "",
      createdAt: rt.createdAt?.toISOString?.() || "",
    }));

    return {
      refreshTokens: formatted,
      total,
      page,
      pageSize,
      totalPages,
    };
  } catch (error) {
    console.error("Error fetching refresh tokens list:", error);
    throw new Error("Failed to fetch refresh tokens list");
  }
}

export async function getRefreshToken(refreshTokenId: string): Promise<RefreshToken | null> {
  try {
    const rt = await db.collection("refresh_tokens").findOne({ _id: refreshTokenId } as any);
    if (!rt) return null;

    return {
      _id: rt._id?.toString() || "",
      user: rt.user?.toString() || "",
      userAgent: rt.userAgent || "",
      createdAt: rt.createdAt?.toISOString?.() || "",
    };
  } catch (error) {
    console.error("Error fetching refresh token:", error);
    throw new Error("Failed to fetch refresh token");
  }
}

export async function deleteRefreshToken(refreshTokenId: string): Promise<void> {
  try {
    const result = await db.collection("refresh_tokens").deleteOne({ _id: refreshTokenId } as any);
    if (result.deletedCount === 0) throw new Error("Refresh token not found");
  } catch (error) {
    console.error("Error deleting refresh token:", error);
    throw new Error("Failed to delete refresh token");
  }
}
