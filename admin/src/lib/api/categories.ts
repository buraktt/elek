import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface CategoryListFilters {
  search?: string;
  isActive?: boolean | "all";
  createdBy?: string;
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

export interface CategoryListResponse {
  categories: CategoryListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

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

export async function fetchCategoriesList(
  page = 1,
  pageSize = 20,
  filters?: CategoryListFilters,
): Promise<CategoryListResponse> {
  const res = await fetchWithAuth("/api/categories", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ page, pageSize, filters }),
  });

  if (!res.ok) throw new Error("Kategoriler alınamadı");
  return res.json();
}

export async function fetchCategory(categoryId: string): Promise<Category> {
  const res = await fetchWithAuth(`/api/category/${categoryId}`);
  if (!res.ok) throw new Error("Kategori alınamadı");
  return res.json();
}

export async function updateCategory(categoryId: string, payload: any): Promise<Category> {
  const res = await fetchWithAuth(`/api/category/${categoryId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "Kategori güncellenemedi");
  }

  return res.json();
}

export async function deleteCategory(categoryId: string): Promise<void> {
  const res = await fetchWithAuth(`/api/category/${categoryId}`, {
    method: "DELETE",
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "Kategori silinemedi");
  }
}

export async function createCategory(
  payload: Partial<Category> & { _id: string },
): Promise<Category> {
  const res = await fetchWithAuth("/api/categories", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "Kategori oluşturulamadı");
  }

  return res.json();
}
