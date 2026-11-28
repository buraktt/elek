import { db } from "./db";

export interface UserListFilters {
  search?: string;
  isActive?: boolean | "all";
  role?: string;
}

export interface UserListResponse {
  users: UserListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface UserListItem {
  _id: string;
  name: string;
  roles: string[];
  isActive: boolean;
  createdAt?: string;
  profileImage?: string;
}

export async function getUsersList(
  page: number = 1,
  pageSize: number = 20,
  filters?: UserListFilters
): Promise<UserListResponse> {
  try {
    // Build filter query
    const filterQuery: Record<string, any> = {};

    if (filters?.search) {
      filterQuery.name = {
        $regex: filters.search,
        $options: "i", // case-insensitive
      };
    }

    if (filters?.isActive !== undefined) {
      filterQuery.isActive = filters.isActive;
    }

    if (filters?.role && filters.role !== "all") {
      filterQuery.roles = { $in: [filters.role] };
    }

    // Calculate pagination
    const skip = (page - 1) * pageSize;

    // Get total count
    const total = await db.collection("users").countDocuments(filterQuery);
    const totalPages = Math.ceil(total / pageSize);

    // Fetch paginated results
    const users = await db
      .collection("users")
      .find(filterQuery)
      .sort({ _id: -1 })
      .skip(skip)
      .limit(pageSize)
      .toArray();

    // Format users for response
    const formattedUsers: UserListItem[] = users.map((user: any) => ({
      _id: user._id?.toString() || "",
      name: user.name || "",
      roles: user.roles || [],
      isActive: user.isActive ?? true,
      createdAt: user.createdAt?.toISOString?.() || undefined,
      profileImage: user.profileImage || undefined,
    }));

    return {
      users: formattedUsers,
      total,
      page,
      pageSize,
      totalPages,
    };
  } catch (error) {
    console.error("Error fetching users list:", error);
    throw new Error("Failed to fetch users list");
  }
}

export async function getAvailableRoles(): Promise<string[]> {
  try {
    const roles = await db
      .collection("users")
      .aggregate([
        {
          $unwind: "$roles",
        },
        {
          $group: {
            _id: "$roles",
          },
        },
        {
          $sort: { _id: 1 },
        },
      ])
      .toArray();

    return roles.map((r) => r._id).filter((r) => r);
  } catch (error) {
    console.error("Error fetching available roles:", error);
    return [];
  }
}

export async function getUser(userId: string): Promise<any> {
  try {
    const user = await db.collection("users").findOne({
      _id: userId,
    } as any);

    if (!user) {
      return null;
    }

    // Format the response
    return {
      _id: user._id?.toString?.() || user._id,
      name: user.name || "",
      birthdate: user.birthdate
        ? new Date(user.birthdate).toISOString()
        : undefined,
      isActive: user.isActive ?? true,
      isProfileImageSafe: user.isProfileImageSafe ?? true,
      profileImage: user.profileImage || undefined,
      votes: user.votes || 0,
      skips: user.skips || 0,
      likes: user.likes || 0,
      dislikes: user.dislikes || 0,
      categories: user.categories || [],
      createdAt: user.createdAt?.toISOString?.() || new Date().toISOString(),
      updatedAt: user.updatedAt?.toISOString?.() || new Date().toISOString(),
    };
  } catch (error) {
    console.error("Error fetching user:", error);
    throw new Error("Failed to fetch user");
  }
}

export async function updateUser(
  userId: string,
  data: Partial<any>
): Promise<any> {
  try {
    // Only allow updating specific fields
    const updateData: Record<string, any> = {};

    if (data.name !== undefined) {
      updateData.name = data.name;
    }

    if (data.birthdate !== undefined) {
      updateData.birthdate = data.birthdate ? new Date(data.birthdate) : null;
    }

    if (data.isActive !== undefined) {
      updateData.isActive = data.isActive;
    }

    if (data.isProfileImageSafe !== undefined) {
      updateData.isProfileImageSafe = data.isProfileImageSafe;
    }

    updateData.updatedAt = new Date();
    console.log("Updating user with data:", updateData, userId);

    const user = await db
      .collection("users")
      .findOneAndUpdate(
        { _id: userId } as any,
        { $set: updateData },
        { returnDocument: "after" }
      );

    if (!user) {
      return null;
    }

    // Format the response
    return user;
  } catch (error) {
    console.error("Error updating user:", error);
    throw new Error("Failed to update user");
  }
}

export async function getUserIdentities(userId: string): Promise<any[]> {
  try {
    const identities = await db
      .collection("identities")
      .find({ user: userId })
      .sort({ createdAt: -1 })
      .toArray();

    // Format the response
    return identities.map((identity) => ({
      _id: identity._id?.toString?.() || identity._id,
      provider: identity.provider,
      identity: identity.identity,
      user: identity.user,
      data: identity.data || undefined,
      createdAt:
        identity.createdAt?.toISOString?.() || new Date().toISOString(),
      updatedAt:
        identity.updatedAt?.toISOString?.() || new Date().toISOString(),
    }));
  } catch (error) {
    console.error("Error fetching user identities:", error);
    throw new Error("Failed to fetch user identities");
  }
}

export async function getActiveUsersCount(): Promise<number> {
  try {
    return await db.collection("users").countDocuments({ isActive: true });
  } catch (error) {
    console.error("Error fetching active users count:", error);
    return 0;
  }
}

export async function getUsersCreatedLastWeekCount(): Promise<number> {
  try {
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    return await db.collection("users").countDocuments({
      createdAt: { $gte: oneWeekAgo },
    });
  } catch (error) {
    console.error("Error fetching users created last week count:", error);
    return 0;
  }
}

export async function getIdentities(
  page: number = 1,
  pageSize: number = 20,
  filters: {
    search?: string;
    provider?: string;
    user?: string;
  } = {}
): Promise<{
  identities: any[];
  total: number;
  totalPages: number;
  page: number;
  pageSize: number;
}> {
  try {
    const query: any = {};

    if (filters.search) {
      query.$or = [
        { identity: { $regex: filters.search, $options: "i" } },
        { provider: { $regex: filters.search, $options: "i" } },
      ];
    }

    if (filters.provider) {
      query.provider = filters.provider;
    }

    if (filters.user) {
      query.user = filters.user;
    }

    const total = await db.collection("identities").countDocuments(query);
    const totalPages = Math.ceil(total / pageSize);
    const skip = (page - 1) * pageSize;

    // Use aggregation to join user document and retrieve the user's name
    const pipeline: any[] = [
      { $match: query },
      { $sort: { createdAt: -1 } },
      { $skip: skip },
      { $limit: pageSize },
      {
        $lookup: {
          from: "users",
          localField: "user",
          foreignField: "_id",
          as: "userDoc",
        },
      },
      {
        $unwind: {
          path: "$userDoc",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          provider: 1,
          identity: 1,
          user: 1,
          data: 1,
          createdAt: 1,
          updatedAt: 1,
          userName: "$userDoc.name",
        },
      },
    ];

    const identities = await db.collection("identities").aggregate(pipeline).toArray();

    return {
      identities: identities.map((identity: any) => ({
        _id: identity._id?.toString?.() || identity._id,
        provider: identity.provider,
        identity: identity.identity,
        user: identity.user,
        userName: identity.userName || undefined,
        data: identity.data || undefined,
        createdAt:
          identity.createdAt?.toISOString?.() || new Date().toISOString(),
        updatedAt:
          identity.updatedAt?.toISOString?.() || new Date().toISOString(),
      })),
      total,
      totalPages,
      page,
      pageSize,
    };
  } catch (error) {
    console.error("Error fetching identities:", error);
    throw new Error("Failed to fetch identities");
  }
}

export async function getIdentity(identityId: string): Promise<any> {
  try {
    if (!identityId) {
      throw new Error("Invalid identity ID");
    }

    const identity = await db.collection("identities").findOne({
      _id: identityId,
    } as any);

    if (!identity) {
      throw new Error("Identity not found");
    }

    return {
      _id: identity._id?.toString?.() || identity._id,
      provider: identity.provider,
      identity: identity.identity,
      user: identity.user,
      data: identity.data || undefined,
      createdAt:
        identity.createdAt?.toISOString?.() || new Date().toISOString(),
      updatedAt:
        identity.updatedAt?.toISOString?.() || new Date().toISOString(),
    };
  } catch (error) {
    console.error("Error fetching identity:", error);
    throw new Error("Failed to fetch identity");
  }
}

export async function createIdentity(identityData: {
  provider: string;
  identity: string;
  user: string;
  data?: any;
}): Promise<any> {
  try {
    // Check if identity already exists
    const existingIdentity = await db.collection("identities").findOne({
      provider: identityData.provider,
      identity: identityData.identity,
    });

    if (existingIdentity) {
      throw new Error("Identity already exists");
    }

    const now = new Date();
    const result = await db.collection("identities").insertOne({
      ...identityData,
      createdAt: now,
      updatedAt: now,
    });

    return {
      _id: result.insertedId.toString(),
      ...identityData,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
  } catch (error) {
    console.error("Error creating identity:", error);
    throw new Error("Failed to create identity");
  }
}

export async function updateIdentity(
  identityId: string,
  updateData: {
    provider?: string;
    identity?: string;
    user?: string;
    data?: any;
  }
): Promise<any> {
  try {
    if (!identityId) {
      throw new Error("Invalid identity ID");
    }

    const result = await db.collection("identities").findOneAndUpdate(
      { _id: identityId } as any,
      {
        $set: {
          ...updateData,
          updatedAt: new Date(),
        },
      },
      { returnDocument: "after" }
    );

    if (!result) {
      throw new Error("Identity not found");
    }

    return {
      _id: result._id?.toString?.() || result._id,
      provider: result.provider,
      identity: result.identity,
      user: result.user,
      data: result.data || undefined,
      createdAt:
        result.createdAt?.toISOString?.() || new Date().toISOString(),
      updatedAt:
        result.updatedAt?.toISOString?.() || new Date().toISOString(),
    };
  } catch (error) {
    console.error("Error updating identity:", error);
    throw new Error("Failed to update identity");
  }
}

export async function deleteIdentity(identityId: string): Promise<void> {
  try {
    if (!identityId) {
      throw new Error("Invalid identity ID");
    }

    const result = await db.collection("identities").deleteOne({
      _id: identityId,
    } as any);

    if (result.deletedCount === 0) {
      throw new Error("Identity not found");
    }
  } catch (error) {
    console.error("Error deleting identity:", error);
    throw new Error("Failed to delete identity");
  }
}

export async function getAvailableProviders(): Promise<string[]> {
  try {
    const providers = await db
      .collection("identities")
      .distinct("provider");
    return providers.sort();
  } catch (error) {
    console.error("Error fetching available providers:", error);
    return [];
  }
}

export interface UserSearchResult {
  _id: string;
  name: string;
}

export async function searchUsers(query: string, limit = 10): Promise<UserSearchResult[]> {
  try {
    const filterQuery: Record<string, any> = {};

    if (query) {
      filterQuery.$or = [
        { name: { $regex: query, $options: "i" } },
        { _id: { $regex: query, $options: "i" } }
      ];
    }

    const users = await db.collection("users")
      .find(filterQuery)
      .project({ _id: 1, name: 1 })
      .limit(limit)
      .toArray();

    return users.map(user => ({
      _id: user._id.toString(),
      name: user.name || user._id.toString()
    }));
  } catch (error) {
    console.error("Error searching users:", error);
    return [];
  }
}
