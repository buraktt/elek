import { db } from "./db";

export interface DeviceTokenListFilters {
  search?: string;
  platform?: string;
  user?: string;
}

export interface DeviceTokenListResponse {
  deviceTokens: DeviceTokenListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface DeviceTokenListItem {
  _id: string;
  user: string;
  userName?: string;
  device: string;
  platform: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeviceToken {
  _id: string;
  user: string;
  device: string;
  createdAt: string;
  platform: string;
  token: string;
  updatedAt: string;
}

export async function getDeviceTokensList(
  page: number = 1,
  pageSize: number = 20,
  filters?: DeviceTokenListFilters,
): Promise<DeviceTokenListResponse> {
  try {
    // Build filter query
    const filterQuery: Record<string, any> = {};

    if (filters?.search) {
      filterQuery.$or = [
        { device: { $regex: filters.search, $options: "i" } },
        { token: { $regex: filters.search, $options: "i" } },
      ];
    }

    if (filters?.platform) {
      filterQuery.platform = filters.platform;
    }

    if (filters?.user) {
      filterQuery.user = filters.user;
    }

    // Calculate pagination
    const skip = (page - 1) * pageSize;

    // Get total count
    const total = await db.collection("device_tokens").countDocuments(filterQuery);
    const totalPages = Math.ceil(total / pageSize);

    // Fetch paginated results with user lookup
    const deviceTokens = await db
      .collection("device_tokens")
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
        {
          $unwind: {
            path: "$userInfo",
            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $project: {
            _id: 1,
            user: 1,
            device: 1,
            platform: 1,
            createdAt: 1,
            updatedAt: 1,
            userName: { $ifNull: ["$userInfo.name", "Unknown User"] },
          },
        },
        { $sort: { _id: -1 } },
        { $skip: skip },
        { $limit: pageSize },
      ])
      .toArray();

    // Format device tokens for response
    const formattedDeviceTokens: DeviceTokenListItem[] = deviceTokens.map((dt: any) => ({
      _id: dt._id?.toString() || "",
      user: dt.user?.toString() || "",
      userName: dt.userName || "Unknown User",
      device: dt.device || "",
      platform: dt.platform || "",
      createdAt: dt.createdAt?.toISOString?.() || "",
      updatedAt: dt.updatedAt?.toISOString?.() || "",
    }));

    return {
      deviceTokens: formattedDeviceTokens,
      total,
      page,
      pageSize,
      totalPages,
    };
  } catch (error) {
    console.error("Error fetching device tokens list:", error);
    throw new Error("Failed to fetch device tokens list");
  }
}

export async function getDeviceToken(deviceTokenId: string): Promise<DeviceToken | null> {
  try {
    const deviceToken = await db.collection("device_tokens").findOne({
      _id: deviceTokenId,
    } as any);

    if (!deviceToken) return null;

    return {
      _id: deviceToken._id?.toString() || "",
      user: deviceToken.user?.toString() || "",
      device: deviceToken.device || "",
      createdAt: deviceToken.createdAt?.toISOString?.() || "",
      platform: deviceToken.platform || "",
      token: deviceToken.token || "",
      updatedAt: deviceToken.updatedAt?.toISOString?.() || "",
    };
  } catch (error) {
    console.error("Error fetching device token:", error);
    throw new Error("Failed to fetch device token");
  }
}

export async function updateDeviceToken(
  deviceTokenId: string,
  updates: Partial<DeviceToken>,
): Promise<DeviceToken> {
  try {
    const updateData: Record<string, any> = {
      updatedAt: new Date(),
    };

    if (updates.platform !== undefined) updateData.platform = updates.platform;
    if (updates.token !== undefined) updateData.token = updates.token;

    const result = await db
      .collection("device_tokens")
      .findOneAndUpdate(
        { _id: deviceTokenId } as any,
        { $set: updateData },
        { returnDocument: "after" },
      );

    if (!result) {
      throw new Error("Device token not found");
    }

    return {
      _id: result._id?.toString() || "",
      user: result.user?.toString() || "",
      device: result.device || "",
      createdAt: result.createdAt?.toISOString?.() || "",
      platform: result.platform || "",
      token: result.token || "",
      updatedAt: result.updatedAt?.toISOString?.() || "",
    };
  } catch (error) {
    console.error("Error updating device token:", error);
    throw new Error("Failed to update device token");
  }
}

export async function deleteDeviceToken(deviceTokenId: string): Promise<void> {
  try {
    const result = await db.collection("device_tokens").deleteOne({
      _id: deviceTokenId,
    } as any);

    if (result.deletedCount === 0) {
      throw new Error("Device token not found");
    }
  } catch (error) {
    console.error("Error deleting device token:", error);
    throw new Error("Failed to delete device token");
  }
}

export async function getAvailablePlatforms(): Promise<string[]> {
  try {
    const platforms = await db
      .collection("device_tokens")
      .aggregate([
        {
          $group: {
            _id: "$platform",
          },
        },
        {
          $sort: { _id: 1 },
        },
      ])
      .toArray();

    return platforms.map((p) => p._id).filter(Boolean);
  } catch (error) {
    console.error("Error fetching available platforms:", error);
    return [];
  }
}
