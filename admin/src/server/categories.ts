import { db } from "./db";

export interface Category {
  _id: string;
  label: string;
  questions: number;
  votes: number;
  skips: number;
  createdBy: string;
  createdAt: string;
  isActive: boolean;
  updatedAt: string;
}

export interface CategoryListFilters {
  search?: string;
  isActive?: boolean | "all";
  createdBy?: string;
}

export interface CategoryListResponse {
  categories: CategoryListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface CategoryListItem {
  _id: string;
  label: string;
  questions: number;
  votes: number;
  skips: number;
  isActive: boolean;
  createdAt: string;
  createdBy: string;
}

export async function getCategoriesList(
  page: number = 1,
  pageSize: number = 20,
  filters?: CategoryListFilters
): Promise<CategoryListResponse> {
  try {
    // Build filter query
    const filterQuery: Record<string, any> = {};

    if (filters?.search) {
      filterQuery.label = {
        $regex: filters.search,
        $options: "i", // case-insensitive
      };
    }

    if (filters?.isActive && filters.isActive !== "all") {
      filterQuery.isActive = filters.isActive === true;
    }

    if (filters?.createdBy) {
      filterQuery.createdBy = filters.createdBy;
    }

    // Calculate pagination
    const skip = (page - 1) * pageSize;

    // Get total count
    const total = await db.collection("categories").countDocuments(filterQuery);
    const totalPages = Math.ceil(total / pageSize);

    // Fetch paginated results
    const categories = await db
      .collection("categories")
      .find(filterQuery)
      .sort({ _id: -1 })
      .skip(skip)
      .limit(pageSize)
      .toArray();

    // Format categories for response
    const formattedCategories: CategoryListItem[] = categories.map(
      (category: any) => ({
        _id: category._id?.toString() || "",
        label: category.label || "",
        questions: category.questions || 0,
        votes: category.votes || 0,
        skips: category.skips || 0,
        isActive: category.isActive ?? true,
        createdAt: category.createdAt?.toISOString?.() || undefined,
        createdBy: category.createdBy || "",
      })
    );

    return {
      categories: formattedCategories,
      total,
      page,
      pageSize,
      totalPages,
    };
  } catch (error) {
    console.error("Error fetching categories list:", error);
    throw new Error("Failed to fetch categories list");
  }
}

export async function getCategory(
  categoryId: string
): Promise<Category | null> {
  try {
    const category = await db.collection("categories").findOne({
      _id: categoryId,
    } as any);

    if (!category) {
      return null;
    }

    // Format the response
    return {
      _id: category._id?.toString() || "",
      label: category.label || "",
      questions: category.questions || 0,
      votes: category.votes || 0,
      skips: category.skips || 0,
      createdBy: category.createdBy || "",
      createdAt:
        category.createdAt?.toISOString?.() || new Date().toISOString(),
      isActive: category.isActive ?? true,
      updatedAt:
        category.updatedAt?.toISOString?.() || new Date().toISOString(),
    };
  } catch (error) {
    console.error("Error fetching category:", error);
    throw new Error("Failed to fetch category");
  }
}

export async function createCategory(
  data: Partial<Category> & { _id: string }
): Promise<Category> {
  try {
    // Validate _id
    if (!data._id) {
      throw new Error("Category ID is required");
    }
    if (!/^[a-zA-Z]+$/.test(data._id)) {
      throw new Error("Category ID must contain only letters");
    }

    // Check if ID already exists
    const existingCategory = await db.collection("categories").findOne({
      _id: data._id,
    } as any);
    if (existingCategory) {
      throw new Error("Category ID already exists");
    }

    const now = new Date();
    const categoryData = {
      _id: data._id,
      label: data.label || "",
      questions: data.questions || 0,
      votes: data.votes || 0,
      skips: data.skips || 0,
      createdBy: data.createdBy || "",
      createdAt: now,
      isActive: data.isActive ?? true,
      updatedAt: now,
    };

    await db.collection("categories").insertOne(categoryData as any);

    return {
      ...categoryData,
      createdAt: categoryData.createdAt.toISOString(),
      updatedAt: categoryData.updatedAt.toISOString(),
    };
  } catch (error) {
    console.error("Error creating category:", error);
    throw new Error("Failed to create category");
  }
}

export async function updateCategory(
  categoryId: string,
  data: Partial<Category>
): Promise<Category | null> {
  try {
    // Only allow updating specific fields
    const updateData: Record<string, any> = {};

    if (data.label !== undefined) {
      updateData.label = data.label;
    }

    if (data.questions !== undefined) {
      updateData.questions = data.questions;
    }

    if (data.votes !== undefined) {
      updateData.votes = data.votes;
    }

    if (data.skips !== undefined) {
      updateData.skips = data.skips;
    }

    if (data.isActive !== undefined) {
      updateData.isActive = data.isActive;
    }

    updateData.updatedAt = new Date();

    const category = await db
      .collection("categories")
      .findOneAndUpdate(
        { _id: categoryId } as any,
        { $set: updateData },
        { returnDocument: "after" }
      );

    if (!category) {
      return null;
    }

    // Format the response
    return {
      _id: category._id?.toString() || "",
      label: category.label || "",
      questions: category.questions || 0,
      votes: category.votes || 0,
      skips: category.skips || 0,
      createdBy: category.createdBy || "",
      createdAt:
        category.createdAt?.toISOString?.() || new Date().toISOString(),
      isActive: category.isActive ?? true,
      updatedAt:
        category.updatedAt?.toISOString?.() || new Date().toISOString(),
    };
  } catch (error) {
    console.error("Error updating category:", error);
    throw new Error("Failed to update category");
  }
}

export async function deleteCategory(categoryId: string): Promise<boolean> {
  try {
    const result = await db.collection("categories").deleteOne({
      _id: categoryId,
    } as any);

    return result.deletedCount > 0;
  } catch (error) {
    console.error("Error deleting category:", error);
    throw new Error("Failed to delete category");
  }
}
