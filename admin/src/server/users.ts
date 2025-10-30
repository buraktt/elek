import { connectToDatabase } from "./db";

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
  const { db } = await connectToDatabase();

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
  const { db } = await connectToDatabase();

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
