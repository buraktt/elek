import { db } from "./db";

export interface VoteListFilters {
  search?: string;
  user?: string;
  question?: string;
  category?: string;
}

export interface VoteListResponse {
  votes: any[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function getVotesList(
  page: number = 1,
  pageSize: number = 20,
  filters: VoteListFilters = {}
): Promise<VoteListResponse> {
  try {
    const match: any = {};

    if (filters.search) {
      // search on question text or user name or choice text
      match.$or = [
        { "questionDoc.text": { $regex: filters.search, $options: "i" } },
        { "userDoc.name": { $regex: filters.search, $options: "i" } },
        { "choice.text": { $regex: filters.search, $options: "i" } },
      ];
    }

    if (filters.user) {
      match.user = filters.user;
    }

    if (filters.question) {
      match.question = filters.question;
    }

    if (filters.category) {
      match.category = filters.category;
    }

    const skip = (page - 1) * pageSize;

    // Build aggregation pipeline to populate relations
    const pipeline: any[] = [];

    if (Object.keys(match).length) pipeline.push({ $match: match });

    // sort by createdAt desc
    pipeline.push({ $sort: { createdAt: -1 } });

    // For total count, run a separate count pipeline
    const countPipeline = [...pipeline, { $count: "count" }];

    // pagination
    pipeline.push({ $skip: skip }, { $limit: pageSize });

    // lookup question
    pipeline.push(
      {
        $lookup: {
          from: "questions",
          localField: "question",
          foreignField: "_id",
          as: "questionDoc",
        },
      },
      {
        $unwind: { path: "$questionDoc", preserveNullAndEmptyArrays: true },
      }
    );

    // lookup user
    pipeline.push(
      {
        $lookup: {
          from: "users",
          localField: "user",
          foreignField: "_id",
          as: "userDoc",
        },
      },
      {
        $unwind: { path: "$userDoc", preserveNullAndEmptyArrays: true },
      }
    );

    // lookup choice within question's choices by matching _id
    pipeline.push(
      {
        $addFields: {
          choiceId: "$choice",
        },
      },
      {
        $addFields: {
          choice: {
            $let: {
              vars: {
                choices: "$questionDoc.choices",
                choiceId: "$choiceId",
              },
              in: {
                $arrayElemAt: [
                  {
                    $filter: {
                      input: "$$choices",
                      cond: { $eq: ["$$this._id", "$$choiceId"] },
                    },
                  },
                  0,
                ],
              },
            },
          },
        },
      }
    );

    // project fields
    pipeline.push({
      $project: {
        question: { _id: "$questionDoc._id", text: "$questionDoc.text" },
        user: { _id: "$userDoc._id", name: "$userDoc.name" },
        category: "$category",
        choice: { _id: "$choice._id", text: "$choice.text" },
        createdAt: 1,
      },
    });

    // run count and aggregation
    const countResult = await db
      .collection("votes")
      .aggregate(countPipeline)
      .toArray();

    const total = countResult[0]?.count || 0;
    const totalPages = Math.ceil(total / pageSize);

    const votes = await db.collection("votes").aggregate(pipeline).toArray();

    return {
      votes: votes.map((vote: any) => ({
        _id: vote._id?.toString?.() || vote._id,
        question: vote.question || { _id: vote.question, text: undefined },
        user: vote.user || { _id: vote.user, name: undefined },
        category: vote.category,
        choice: vote.choice || { _id: vote.choice?._id || vote.choice, text: vote.choice?.text },
        createdAt: vote.createdAt?.toISOString?.() || new Date().toISOString(),
      })),
      total,
      page,
      pageSize,
      totalPages,
    };
  } catch (error) {
    console.error("Error fetching votes list:", error);
    throw new Error("Failed to fetch votes list");
  }
}
