import { CategoryListItem } from "@/lib/api/categories";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface QuestionListFilters {
  search?: string;
  category?: string;
  isActive?: boolean | "all";
  createdBy?: string;
}

export interface QuestionListItem {
  _id: string;
  text: string;
  category: string;
  isActive: boolean;
  votes: number;
  createdAt: string;
  createdBy: string;
}

export interface QuestionListResponse {
  questions: QuestionListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface Choice {
  _id: string;
  text: string;
  votes: number;
  label?: string;
}

export interface Question {
  _id: string;
  text: string;
  choices: Choice[];
  category: string;
  isActive: boolean;
  votes: number;
  skips: number;
  likes: number;
  dislikes: number;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  moderationLabels?: string[];
}

export async function fetchQuestionsList(
  page = 1,
  pageSize = 20,
  filters?: QuestionListFilters,
): Promise<QuestionListResponse> {
  const res = await fetchWithAuth("/api/questions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ page, pageSize, filters }),
  });

  if (!res.ok) throw new Error("Failed to fetch questions");
  return res.json();
}

export async function fetchAvailableCategories(): Promise<CategoryListItem[]> {
  const res = await fetchWithAuth("/api/categories", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ page: 1, pageSize: 1000 }), // Get all categories
  });

  if (!res.ok) throw new Error("Failed to fetch categories");
  const response = await res.json();
  return response.categories;
}

export async function fetchQuestion(questionId: string): Promise<Question> {
  const res = await fetchWithAuth(`/api/question/${questionId}`);
  if (!res.ok) throw new Error("Failed to fetch question");
  return res.json();
}

export async function updateQuestion(questionId: string, payload: any): Promise<Question> {
  const res = await fetchWithAuth(`/api/question/${questionId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "Failed to update question");
  }

  return res.json();
}

export async function deleteQuestion(questionId: string): Promise<void> {
  const res = await fetchWithAuth(`/api/question/${questionId}`, {
    method: "DELETE",
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "Failed to delete question");
  }
}

export async function createQuestion(payload: Partial<Question>): Promise<Question> {
  const res = await fetchWithAuth("/api/questions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "Failed to create question");
  }

  return res.json();
}

export async function fetchUnmoderatedQuestion(): Promise<Question | null> {
  const res = await fetchWithAuth("/api/questions/unmoderated");
  if (!res.ok) {
    if (res.status === 404) return null;
    throw new Error("Failed to fetch unmoderated question");
  }
  return res.json();
}

export async function updateQuestionModeration(
  questionId: string,
  moderationData: {
    isTransferModerated: boolean;
    moderationLabels: string[];
    transferModeratedAt: string;
    transferModeratedBy: string;
  },
): Promise<Question> {
  const res = await fetchWithAuth(`/api/question/${questionId}/moderate`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(moderationData),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "Failed to update question moderation");
  }

  return res.json();
}

export async function fetchUnmoderatedQuestionsCount(): Promise<number> {
  const res = await fetchWithAuth("/api/questions/unmoderated-count");
  if (!res.ok) throw new Error("Failed to fetch unmoderated questions count");
  const data = await res.json();
  return data.count;
}

export interface SimilarQuestion {
  id: string;
  score: number;
  payload: {
    questionId: string;
    text: string;
    choices: Choice[];
    category: string;
    moderationLabels?: string[];
  };
}

export async function fetchSimilarQuestions(questionId: string): Promise<SimilarQuestion[]> {
  const res = await fetchWithAuth(`/api/questions/similar/${questionId}`);
  if (!res.ok) {
    const body: unknown = await res.json().catch(() => null);
    const detail =
      body !== null && typeof body === "object" && "error" in body && typeof body.error === "string"
        ? `: ${body.error}`
        : "";
    throw new Error(`Failed to fetch similar questions${detail}`);
  }
  return res.json();
}
