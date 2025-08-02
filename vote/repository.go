package vote

import (
	"context"
	"elek/api/database"
	"errors"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type VoteRepository interface {
	SaveVote(userId string, questionId string, categoryId string, choiceId string) error
	GetMyVotes(userId string, before string, limit int) ([]MyVote, error)
	FindByUserAndQuestion(userId string, questionId string) (*Vote, error)
	GetVoters(userId, choiceId string, before string, after string, limit int) ([]VoteWithVoter, error)
	GetDistinctUsers() ([]string, error)
	GetAllUserVotes(userId string) ([]*Vote, error)
	GetSimilarity(currentUserId string, userId string) (*SimilarityResponse, error)
}

type voteRepository struct {
	collection *mongo.Collection
	db         *mongo.Database
}

func NewRepository(db *mongo.Database) VoteRepository {
	return &voteRepository{
		collection: db.Collection("votes"),
		db:         db,
	}
}

func (r *voteRepository) SaveVote(userId string, questionId string, categoryId string, choiceId string) error {
	session, err := r.db.Client().StartSession()
	if err != nil {
		return err
	}
	defer session.EndSession(context.Background())

	_, err = session.WithTransaction(context.Background(), func(ctx mongo.SessionContext) (interface{}, error) {
		// Find and update vote
		var previousVote Vote
		filter := bson.M{"user": userId, "question": questionId}
		update := bson.M{
			"$set": bson.M{"choice": choiceId},
			"$setOnInsert": bson.M{
				"_id":       ksuid.New().String(),
				"question":  questionId,
				"user":      userId,
				"category":  categoryId,
				"createdAt": time.Now(),
			},
		}
		opts := options.FindOneAndUpdate().SetUpsert(true).SetReturnDocument(options.Before)

		err := r.collection.FindOneAndUpdate(ctx, filter, update, opts).Decode(&previousVote)
		if err != nil && err != mongo.ErrNoDocuments {
			return nil, err
		}

		// Business logic from typescript
		if previousVote.ID != "" && previousVote.Choice != "" && choiceId == "" {
			return nil, errors.New("user cannot skip a question after voting for a choice")
		}
		if previousVote.ID != "" && (previousVote.Choice == choiceId || (choiceId == "" && previousVote.Choice == "")) {
			return nil, nil // User has already voted for this choice
		}

		questionsCollection := r.db.Collection("questions")
		usersCollection := r.db.Collection("users")

		if previousVote.ID != "" && previousVote.Choice != "" && previousVote.Choice != choiceId {
			// User has already voted for a different choice, updating vote
			update := bson.M{
				"$inc": bson.M{
					"choices.$[choiceOld].votes": -1,
					"choices.$[choiceNew].votes": 1,
				},
			}
			arrayFilters := options.Update().SetArrayFilters(options.ArrayFilters{
				Filters: []interface{}{
					bson.M{"choiceOld._id": previousVote.Choice},
					bson.M{"choiceNew._id": choiceId},
				},
			})
			_, err := questionsCollection.UpdateOne(ctx, bson.M{"_id": questionId}, update, arrayFilters)
			return nil, err
		}

		if previousVote.ID != "" && previousVote.Choice == "" {
			// User has skipped the question before, updating vote
			update := bson.M{"$inc": bson.M{"skips": -1, "votes": 1, "choices.$[choice].votes": 1}}
			arrayFilters := options.Update().SetArrayFilters(options.ArrayFilters{
				Filters: []interface{}{bson.M{"choice._id": choiceId}},
			})
			_, err := questionsCollection.UpdateOne(ctx, bson.M{"_id": questionId}, update, arrayFilters)
			if err != nil {
				return nil, err
			}
			_, err = usersCollection.UpdateOne(ctx, bson.M{"_id": userId}, bson.M{"$inc": bson.M{"skips": -1, "votes": 1}})
			return nil, err
		}

		if previousVote.ID == "" {
			// User is voting for the first time for this question
			var update bson.M
			if choiceId != "" {
				update = bson.M{"$inc": bson.M{"votes": 1, "choices.$[choice].votes": 1}}
			} else {
				update = bson.M{"$inc": bson.M{"skips": 1, "choices.$[choice].skips": 1}}
			}
			arrayFilters := options.Update().SetArrayFilters(options.ArrayFilters{
				Filters: []interface{}{bson.M{"choice._id": choiceId}},
			})
			_, err := questionsCollection.UpdateOne(ctx, bson.M{"_id": questionId}, update, arrayFilters)
			if err != nil {
				return nil, err
			}

			userIncrement := bson.M{"$inc": bson.M{"votes": 1}}
			if choiceId == "" {
				userIncrement = bson.M{"$inc": bson.M{"skips": 1}}
			}
			_, err = usersCollection.UpdateOne(ctx, bson.M{"_id": userId}, userIncrement)
			if err != nil {
				return nil, err
			}

			// Update lastQuestionId
			_, err = usersCollection.UpdateOne(ctx,
				bson.M{"_id": userId, "categories._id": categoryId},
				bson.M{"$set": bson.M{"categories.$.lastQuestionId": questionId}},
			)
			return nil, err
		}

		return nil, nil
	})

	return err
}

func (r *voteRepository) FindByUserAndQuestion(userId string, questionId string) (*Vote, error) {
	var vote Vote
	filter := bson.M{"user": userId, "question": questionId}
	err := r.collection.FindOne(context.Background(), filter).Decode(&vote)
	if err != nil {
		if err == mongo.ErrNoDocuments {
			return nil, nil
		}
		return nil, err
	}
	return &vote, nil
}

func (r *voteRepository) GetMyVotes(userId string, before string, limit int) ([]MyVote, error) {
	var votes []MyVote

	// build pipeline ensuring each stage has exactly one field
	pipeline := mongo.Pipeline{
		bson.D{{Key: "$match", Value: bson.D{
			{Key: "user", Value: userId},
			{Key: "choice", Value: bson.D{{Key: "$ne", Value: ""}}},
		}}},
	}
	if before != "" {
		pipeline = append(pipeline,
			bson.D{{Key: "$match", Value: bson.D{{Key: "_id", Value: bson.D{{Key: "$lt", Value: before}}}}}},
		)
	}
	pipeline = append(pipeline,
		bson.D{{Key: "$sort", Value: bson.D{{Key: "createdAt", Value: -1}}}},
		bson.D{{Key: "$limit", Value: limit}},
		bson.D{{Key: "$lookup", Value: bson.D{
			{Key: "from", Value: "questions"},
			{Key: "localField", Value: "question"},
			{Key: "foreignField", Value: "_id"},
			{Key: "as", Value: "questionInfo"},
		}}},
		bson.D{{Key: "$unwind", Value: "$questionInfo"}},
		bson.D{{Key: "$project", Value: bson.D{
			{Key: "_id", Value: 1},
			{Key: "user", Value: 1},
			{Key: "questionId", Value: "$question"},
			{Key: "choiceId", Value: "$choice"},
			{Key: "createdAt", Value: 1},
			{Key: "question", Value: "$questionInfo.label"},
			{Key: "category", Value: "$questionInfo.category"},
			{Key: "choice", Value: bson.D{{Key: "$arrayElemAt", Value: bson.A{"$questionInfo.choices.label", bson.M{"$indexOfArray": bson.A{"$questionInfo.choices._id", "$choice"}}}}}},
		}}},
	)

	cursor, err := r.collection.Aggregate(context.Background(), pipeline)
	if err != nil {
		return nil, err
	}

	if err = cursor.All(context.Background(), &votes); err != nil {
		return nil, err
	}

	return votes, nil
}

func (r *voteRepository) GetDistinctUsers() ([]string, error) {
	results, err := r.collection.Distinct(context.Background(), "user", bson.D{})
	if err != nil {
		return nil, err
	}

	var users []string
	for _, result := range results {
		users = append(users, result.(string))
	}

	return users, nil
}

func (r *voteRepository) GetAllUserVotes(userId string) ([]*Vote, error) {
	var votes []*Vote

	cursor, err := r.collection.Find(context.Background(), bson.M{"user": userId})
	if err != nil {
		return nil, err
	}

	for cursor.Next(context.Background()) {
		var vote Vote
		if err := cursor.Decode(&vote); err != nil {
			return nil, err
		}
		votes = append(votes, &vote)
	}

	return votes, nil
}

func (r *voteRepository) GetVoters(userId, choiceId string, before string, after string, limit int) ([]VoteWithVoter, error) {
	pipeline := mongo.Pipeline{
		bson.D{{Key: "$match", Value: bson.D{{Key: "choice", Value: choiceId}}}},
	}

	sortOrder := -1
	if after != "" {
		sortOrder = 1
		pipeline = append(pipeline,
			bson.D{{Key: "$match", Value: bson.D{{Key: "_id", Value: bson.D{{Key: "$gt", Value: after}}}}}},
		)
	}

	if before != "" {
		pipeline = append(pipeline,
			bson.D{{Key: "$match", Value: bson.D{{Key: "_id", Value: bson.D{{Key: "$lt", Value: before}}}}}},
		)
	}

	pipeline = append(pipeline,
		bson.D{{Key: "$sort", Value: bson.D{{Key: "createdAt", Value: sortOrder}}}},
		bson.D{{Key: "$limit", Value: limit}},
		bson.D{{Key: "$lookup", Value: bson.D{
			{Key: "from", Value: "users"},
			{Key: "localField", Value: "user"},
			{Key: "foreignField", Value: "_id"},
			{Key: "as", Value: "user"},
		}}},
		bson.D{{Key: "$unwind", Value: "$user"}},
		bson.D{{Key: "$project", Value: bson.D{
			{Key: "_id", Value: "$user._id"},
			{Key: "name", Value: "$user.name"},
			{Key: "profileImage", Value: database.ProfileImage(userId, "$user._id", "$user.profileImage", "$user.isProfileImageSafe")},
			{Key: "age", Value: bson.M{
				"$dateDiff": bson.M{
					"startDate": "$user.birthdate",
					"endDate":   "$$NOW",
					"unit":      "year",
				},
			}},
		}}},
	)

	cursor, err := r.collection.Aggregate(context.Background(), pipeline)
	if err != nil {
		return nil, err
	}

	var votes []VoteWithVoter
	if err = cursor.All(context.Background(), &votes); err != nil {
		return nil, err
	}

	return votes, nil
}

func (r *voteRepository) GetSimilarity(currentUserId string, userId string) (*SimilarityResponse, error) {
	// [
	//   {
	//     $match: {
	//       user: {
	//         $in: [
	//           "2zzLmveiD4jP0lJvYc4rvIq6Eeg",
	//           "2zmgpvg9eJzOOrYYK49T4qqIBTo"
	//         ]
	//       },
	//       choice: {
	//         $ne: ""
	//       }
	//     }
	//   },
	//   {
	//     $facet: {
	//       mutualQuestions: [
	//         { $unwind: "$question" },
	//         { $sortByCount: "$question" },
	//         { $match: { count: 2 } },
	//         { $count: "count" }
	//       ],
	//       mutualChoices: [
	//         { $unwind: "$choice" },
	//         { $sortByCount: "$choice" },
	//         { $match: { count: 2 } },
	//         { $count: "count" }
	//       ]
	//     }
	//   },
	//   {
	//     $project: {
	//       mutualQuestionsCount: {
	//         $ifNull: [{ $arrayElemAt: ["$mutualQuestions.count", 0] }, 0]
	//       },
	//       mutualChoicesCount: {
	//         $ifNull: [{ $arrayElemAt: ["$mutualChoices.count", 0] }, 0]
	//       }
	//     }
	//   },
	//   {
	//     $addFields: {
	//       percentage: {
	//         $cond: [
	//           { $eq: ["$mutualQuestionsCount", 0] },
	//           0,
	//           {
	//             $multiply: [
	//               { $divide: ["$mutualChoicesCount", "$mutualQuestionsCount"] },
	//               100
	//             ]
	//           }
	//         ]
	//       }
	//     }
	//   }
	// ]

	pipeline := mongo.Pipeline{
		bson.D{
			{"$match",
				bson.D{
					{"user",
						bson.D{
							{"$in",
								bson.A{
									currentUserId,
									userId,
								},
							},
						},
					},
					{"choice", bson.D{{"$ne", ""}}},
				},
			},
		},
		bson.D{
			{"$facet",
				bson.D{
					{"mutualQuestions",
						bson.A{
							bson.D{{"$unwind", "$question"}},
							bson.D{{"$sortByCount", "$question"}},
							bson.D{{"$match", bson.D{{"count", 2}}}},
							bson.D{{"$count", "count"}},
						},
					},
					{"mutualChoices",
						bson.A{
							bson.D{{"$unwind", "$choice"}},
							bson.D{{"$sortByCount", "$choice"}},
							bson.D{{"$match", bson.D{{"count", 2}}}},
							bson.D{{"$count", "count"}},
						},
					},
				},
			},
		},
		bson.D{
			{"$project",
				bson.D{
					{"mutualQuestionsCount",
						bson.D{
							{"$ifNull",
								bson.A{
									bson.D{
										{"$arrayElemAt",
											bson.A{
												"$mutualQuestions.count",
												0,
											},
										},
									},
									0,
								},
							},
						},
					},
					{"mutualChoicesCount",
						bson.D{
							{"$ifNull",
								bson.A{
									bson.D{
										{"$arrayElemAt",
											bson.A{
												"$mutualChoices.count",
												0,
											},
										},
									},
									0,
								},
							},
						},
					},
				},
			},
		},
		bson.D{
			{"$addFields",
				bson.D{
					{"percentage",
						bson.D{
							{"$cond",
								bson.A{
									bson.D{
										{"$eq",
											bson.A{
												"$mutualQuestionsCount",
												0,
											},
										},
									},
									0,
									bson.D{
										{"$multiply",
											bson.A{
												bson.D{
													{"$divide",
														bson.A{
															"$mutualChoicesCount",
															"$mutualQuestionsCount",
														},
													},
												},
												100,
											},
										},
									},
								},
							},
						},
					},
				},
			},
		},
	}
	cursor, err := r.collection.Aggregate(context.Background(), pipeline)
	if err != nil {
		return nil, err
	}
	defer cursor.Close(context.Background())
	var results []bson.M
	if err = cursor.All(context.Background(), &results); err != nil {
		return nil, err
	}
	if len(results) == 0 {
		return nil, nil
	}
	result := results[0]
	percentage, ok := result["percentage"].(float64)
	if !ok {
		return &SimilarityResponse{}, nil
	}
	similarity := &SimilarityResponse{
		Similarity: percentage,
	}
	return similarity, nil
}
