import { db } from "./db";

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

export interface QuestionListFilters {
  search?: string;
  category?: string;
  isActive?: boolean | "all";
  createdBy?: string;
}

export interface QuestionListResponse {
  questions: QuestionListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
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

export async function getQuestionsList(
  page: number = 1,
  pageSize: number = 20,
  filters?: QuestionListFilters
): Promise<QuestionListResponse> {
  try {
    // Build filter query
    const filterQuery: Record<string, any> = {};

    if (filters?.search) {
      filterQuery.text = {
        $regex: filters.search,
        $options: "i", // case-insensitive
      };
    }

    if (filters?.isActive !== undefined) {
      filterQuery.isActive = filters.isActive;
    }

    if (filters?.category && filters.category !== "all") {
      filterQuery.category = filters.category;
    }

    if (filters?.createdBy) {
      filterQuery.createdBy = filters.createdBy;
    }

    // Calculate pagination
    const skip = (page - 1) * pageSize;

    // Get total count
    const total = await db.collection("questions").countDocuments(filterQuery);
    const totalPages = Math.ceil(total / pageSize);

    // Fetch paginated results
    const questions = await db
      .collection("questions")
      .find(filterQuery)
      .sort({ _id: -1 })
      .skip(skip)
      .limit(pageSize)
      .toArray();

    // Format questions for response
    const formattedQuestions: QuestionListItem[] = questions.map(
      (question: any) => ({
        _id: question._id?.toString() || "",
        text: question.text || "",
        category: question.category || "",
        isActive: question.isActive ?? true,
        votes: question.votes || 0,
        createdAt: question.createdAt?.toISOString?.() || undefined,
        createdBy: question.createdBy || "",
      })
    );

    return {
      questions: formattedQuestions,
      total,
      page,
      pageSize,
      totalPages,
    };
  } catch (error) {
    console.error("Error fetching questions list:", error);
    throw new Error("Failed to fetch questions list");
  }
}

export async function getQuestion(
  questionId: string
): Promise<Question | null> {
  try {
    const question = await db.collection("questions").findOne({
      _id: questionId,
    } as any);

    if (!question) {
      return null;
    }

    // Format the response
    return {
      _id: question._id?.toString() || "",
      text: question.text || "",
      choices: question.choices || [],
      category: question.category || "",
      isActive: question.isActive ?? true,
      votes: question.votes || 0,
      skips: question.skips || 0,
      likes: question.likes || 0,
      dislikes: question.dislikes || 0,
      createdAt:
        question.createdAt?.toISOString?.() || new Date().toISOString(),
      createdBy: question.createdBy || "",
      updatedAt:
        question.updatedAt?.toISOString?.() || new Date().toISOString(),
    };
  } catch (error) {
    console.error("Error fetching question:", error);
    throw new Error("Failed to fetch question");
  }
}

export async function createQuestion(
  data: Partial<Question>
): Promise<Question> {
  try {
    const now = new Date();
    const questionData = {
      text: data.text || "",
      choices: data.choices || [],
      category: data.category || "",
      isActive: data.isActive ?? true,
      votes: data.votes || 0,
      skips: data.skips || 0,
      likes: data.likes || 0,
      dislikes: data.dislikes || 0,
      createdAt: now,
      createdBy: data.createdBy || "",
      updatedAt: now,
    };

    const result = await db.collection("questions").insertOne(questionData);

    return {
      _id: result.insertedId.toString(),
      ...questionData,
      createdAt: questionData.createdAt.toISOString(),
      updatedAt: questionData.updatedAt.toISOString(),
    };
  } catch (error) {
    console.error("Error creating question:", error);
    throw new Error("Failed to create question");
  }
}

export async function updateQuestion(
  questionId: string,
  data: Partial<Question>
): Promise<Question | null> {
  try {
    // Only allow updating specific fields
    const updateData: Record<string, any> = {};

    if (data.text !== undefined) {
      updateData.text = data.text;
    }

    if (data.choices !== undefined) {
      updateData.choices = data.choices;
    }

    if (data.category !== undefined) {
      updateData.category = data.category;
    }

    if (data.isActive !== undefined) {
      updateData.isActive = data.isActive;
    }

    if (data.votes !== undefined) {
      updateData.votes = data.votes;
    }

    if (data.skips !== undefined) {
      updateData.skips = data.skips;
    }

    if (data.likes !== undefined) {
      updateData.likes = data.likes;
    }

    if (data.dislikes !== undefined) {
      updateData.dislikes = data.dislikes;
    }

    updateData.updatedAt = new Date();

    const question = await db
      .collection("questions")
      .findOneAndUpdate(
        { _id: questionId } as any,
        { $set: updateData },
        { returnDocument: "after" }
      );

    if (!question) {
      return null;
    }

    // Format the response
    return {
      _id: question._id?.toString() || "",
      text: question.text || "",
      choices: question.choices || [],
      category: question.category || "",
      isActive: question.isActive ?? true,
      votes: question.votes || 0,
      skips: question.skips || 0,
      likes: question.likes || 0,
      dislikes: question.dislikes || 0,
      createdAt:
        question.createdAt?.toISOString?.() || new Date().toISOString(),
      createdBy: question.createdBy || "",
      updatedAt:
        question.updatedAt?.toISOString?.() || new Date().toISOString(),
    };
  } catch (error) {
    console.error("Error updating question:", error);
    throw new Error("Failed to update question");
  }
}

export async function deleteQuestion(questionId: string): Promise<boolean> {
  try {
    const result = await db.collection("questions").deleteOne({
      _id: questionId,
    } as any);

    return result.deletedCount > 0;
  } catch (error) {
    console.error("Error deleting question:", error);
    throw new Error("Failed to delete question");
  }
}

export async function getActiveQuestionsCount(): Promise<number> {
  try {
    return await db.collection("questions").countDocuments({ isActive: true });
  } catch (error) {
    console.error("Error fetching active questions count:", error);
    return 0;
  }
}

export async function getUnmoderatedQuestion(): Promise<Question | null> {
  try {
    // Find one question where isTransferModerated does not exist, sorted by _id ascending
    const question = await db
      .collection("questions")
      .findOne(
        { isTransferModerated: { $exists: false } },
        { sort: { _id: 1 } }
      );

    if (!question) {
      return null;
    }

    // Format the response
    return {
      _id: question._id?.toString() || "",
      text: question.text || "",
      choices: question.choices || [],
      category: question.category || "",
      isActive: question.isActive ?? true,
      votes: question.votes || 0,
      skips: question.skips || 0,
      likes: question.likes || 0,
      dislikes: question.dislikes || 0,
      createdAt:
        question.createdAt?.toISOString?.() || new Date().toISOString(),
      createdBy: question.createdBy || "",
      updatedAt:
        question.updatedAt?.toISOString?.() || new Date().toISOString(),
      moderationLabels: question.moderationLabels || [],
    };
  } catch (error) {
    console.error("Error fetching unmoderated question:", error);
    throw new Error("Failed to fetch unmoderated question");
  }
}

export async function updateQuestionModeration(
  questionId: string,
  moderationData: {
    isTransferModerated: boolean;
    moderationLabels: string[];
    transferModeratedAt: string;
    transferModeratedBy: string;
  }
): Promise<Question | null> {
  try {
    const updateData = {
      ...moderationData,
      updatedAt: new Date().toISOString(),
    };

    const result = await db
      .collection("questions")
      .findOneAndUpdate(
        { _id: questionId } as any,
        { $set: updateData },
        { returnDocument: "after" }
      );

    if (!result) {
      return null;
    }

    // Format the response
    return {
      _id: result._id?.toString() || "",
      text: result.text || "",
      choices: result.choices || [],
      category: result.category || "",
      isActive: result.isActive ?? true,
      votes: result.votes || 0,
      skips: result.skips || 0,
      likes: result.likes || 0,
      dislikes: result.dislikes || 0,
      createdAt: result.createdAt?.toISOString?.() || new Date().toISOString(),
      createdBy: result.createdBy || "",
      updatedAt: result.updatedAt?.toISOString?.() || new Date().toISOString(),
    };
  } catch (error) {
    console.error("Error updating question moderation:", error);
    throw new Error("Failed to update question moderation");
  }
}

export async function getUnmoderatedQuestionsCount(): Promise<number> {
  try {
    const count = await db
      .collection("questions")
      .countDocuments({ isTransferModerated: { $exists: false } });

    return count;
  } catch (error) {
    console.error("Error counting unmoderated questions:", error);
    throw new Error("Failed to count unmoderated questions");
  }
}

export async function getRandomQuestion(): Promise<Question | null> {
  try {
    // Use MongoDB aggregation to get a random question
    const questions = await db
      .collection("questions")
      .aggregate([{ $sample: { size: 1 } }])
      .toArray();

    if (questions.length === 0) {
      return null;
    }

    const question = questions[0];

    // Format the response
    return {
      _id: question._id?.toString() || "",
      text: question.text || "",
      choices: question.choices || [],
      category: question.category || "",
      isActive: question.isActive ?? true,
      votes: question.votes || 0,
      skips: question.skips || 0,
      likes: question.likes || 0,
      dislikes: question.dislikes || 0,
      createdAt:
        question.createdAt?.toISOString?.() || new Date().toISOString(),
      createdBy: question.createdBy || "",
      updatedAt:
        question.updatedAt?.toISOString?.() || new Date().toISOString(),
    };
  } catch (error) {
    console.error("Error fetching random question:", error);
    throw new Error("Failed to fetch random question");
  }
}
