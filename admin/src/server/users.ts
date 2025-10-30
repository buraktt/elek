import { connectToDatabase } from "./db";

const { db } = await connectToDatabase();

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

    if (filters?.isActive && filters.isActive !== "all") {
      filterQuery.isActive = filters.isActive === true;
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
    const { db } = await connectToDatabase();
    return await db.collection("users").countDocuments({ isActive: true });
  } catch (error) {
    console.error("Error fetching active users count:", error);
    return 0;
  }
}

export async function getUsersCreatedLastWeekCount(): Promise<number> {
  try {
    const { db } = await connectToDatabase();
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
