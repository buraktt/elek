package data

import (
	"context"
	"elek/api/pkg/model"
	"elek/api/pkg/util/database"
	"errors"
	"sync"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type VoteRepositoryInterface interface {
	SaveVote(userId string, questionId string, choiceId string) error
	GetMyVotes(userId string, before string, limit int) ([]model.MyVote, error)
	FindByUserAndQuestion(userId string, questionId string) (*model.Vote, error)
	GetVoters(userId, choiceId string, before string, after string, limit int) ([]model.VoteWithVoter, error)
	GetDistinctUsers() ([]string, error)
	GetAllUserVotes(userId string) ([]*model.Vote, error)
	GetSimilarity(currentUserId string, userId string) (*model.SimilarityResponse, error)
}

type VoteRepository struct {
	collection *mongo.Collection
	database   mongo.Database
}

const (
	VOTE_COLLECTION_NAME = "votes"
)

var (
	voteRepositoryInstance *VoteRepository
	voteRepositoryOnce     sync.Once
)

func NewVoteRepository(db mongo.Database) VoteRepositoryInterface {
	voteRepositoryOnce.Do(func() {
		collection := db.Collection(VOTE_COLLECTION_NAME)

		indexes := []mongo.IndexModel{
			{
				Keys:    bson.D{{Key: "user", Value: 1}, {Key: "question", Value: 1}},
				Options: options.Index().SetUnique(true),
			},
			{
				Keys: bson.D{{Key: "choice", Value: 1}, {Key: "createdAt", Value: -1}},
			},
		}

		_, err := collection.Indexes().CreateMany(context.Background(), indexes)
		if err != nil {
			panic(err)
		}

		voteRepositoryInstance = &VoteRepository{
			database:   db,
			collection: collection,
		}
	})

	return voteRepositoryInstance
}

func (r *VoteRepository) SaveVote(userId string, questionId string, choiceId string) error {
	session, err := r.database.Client().StartSession()
	if err != nil {
		return err
	}
	defer session.EndSession(context.Background())

	_, err = session.WithTransaction(context.Background(), func(ctx mongo.SessionContext) (interface{}, error) {
		// Find and update vote
		var previousVote model.Vote
		filter := bson.M{"user": userId, "question": questionId}
		update := bson.M{
			"$set": bson.M{"choice": choiceId},
			"$setOnInsert": bson.M{
				"_id":       ksuid.New().String(),
				"question":  questionId,
				"user":      userId,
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

		questionsCollection := r.database.Collection("questions")
		usersCollection := r.database.Collection("users")

		// Helper function to handle label logic
		handleLabelLogic := func() error {
			if choiceId == "" {
				return nil
			}

			var question model.Question
			err := questionsCollection.FindOne(ctx, bson.M{"_id": questionId}).Decode(&question)
			if err != nil {
				return err
			}

			if question.Category == "label" {
				// Find the selected choice
				var selectedChoice *model.Choice
				for _, choice := range question.Choices {
					if choice.ID == choiceId {
						selectedChoice = &choice
						break
					}
				}

				if selectedChoice != nil && selectedChoice.Label != "" {
					// Add label to user's labels using $addToSet to avoid duplicates
					_, err = usersCollection.UpdateOne(ctx,
						bson.M{"_id": userId},
						bson.M{"$addToSet": bson.M{"labels": selectedChoice.Label}},
					)
					if err != nil {
						return err
					}
				}
			}
			return nil
		}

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
			if err != nil {
				return nil, err
			}

			// Handle label logic for changing vote
			err = handleLabelLogic()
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
			if err != nil {
				return nil, err
			}

			// Handle label logic for first time voting after skip
			err = handleLabelLogic()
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
				bson.M{"_id": userId},
				bson.M{"$set": bson.M{"lastQuestionId": questionId}},
			)
			if err != nil {
				return nil, err
			}

			// Handle label logic for first time voting
			err = handleLabelLogic()
			return nil, err
		}

		return nil, nil
	})

	return err
}

func (r *VoteRepository) FindByUserAndQuestion(userId string, questionId string) (*model.Vote, error) {
	var vote model.Vote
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

func (r *VoteRepository) GetMyVotes(userId string, before string, limit int) ([]model.MyVote, error) {
	var votes []model.MyVote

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
			{Key: "question", Value: "$questionInfo.text"},
			{Key: "choice", Value: bson.D{{Key: "$arrayElemAt", Value: bson.A{"$questionInfo.choices.text", bson.M{"$indexOfArray": bson.A{"$questionInfo.choices._id", "$choice"}}}}}},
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

func (r *VoteRepository) GetDistinctUsers() ([]string, error) {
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

func (r *VoteRepository) GetAllUserVotes(userId string) ([]*model.Vote, error) {
	var votes []*model.Vote

	cursor, err := r.collection.Find(context.Background(), bson.M{"user": userId})
	if err != nil {
		return nil, err
	}

	for cursor.Next(context.Background()) {
		var vote model.Vote
		if err := cursor.Decode(&vote); err != nil {
			return nil, err
		}
		votes = append(votes, &vote)
	}

	return votes, nil
}

func (r *VoteRepository) GetVoters(userId, choiceId string, before string, after string, limit int) ([]model.VoteWithVoter, error) {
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
			{Key: "age", Value: database.Age("$user.birthdate")},
		}}},
	)

	cursor, err := r.collection.Aggregate(context.Background(), pipeline)
	if err != nil {
		return nil, err
	}

	var votes []model.VoteWithVoter
	if err = cursor.All(context.Background(), &votes); err != nil {
		return nil, err
	}

	return votes, nil
}

func (r *VoteRepository) GetSimilarity(currentUserId string, userId string) (*model.SimilarityResponse, error) {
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
			bson.E{Key: "$match", Value: bson.D{
				bson.E{Key: "user", Value: bson.D{
					bson.E{Key: "$in", Value: bson.A{currentUserId, userId}},
				}},
				bson.E{Key: "choice", Value: bson.D{
					bson.E{Key: "$ne", Value: ""},
				}},
			}},
		},
		bson.D{
			bson.E{Key: "$facet", Value: bson.D{
				bson.E{Key: "mutualQuestions", Value: bson.A{
					bson.D{bson.E{Key: "$unwind", Value: "$question"}},
					bson.D{bson.E{Key: "$sortByCount", Value: "$question"}},
					bson.D{bson.E{Key: "$match", Value: bson.D{bson.E{Key: "count", Value: 2}}}},
					bson.D{bson.E{Key: "$count", Value: "count"}},
				}},
				bson.E{Key: "mutualChoices", Value: bson.A{
					bson.D{bson.E{Key: "$unwind", Value: "$choice"}},
					bson.D{bson.E{Key: "$sortByCount", Value: "$choice"}},
					bson.D{bson.E{Key: "$match", Value: bson.D{bson.E{Key: "count", Value: 2}}}},
					bson.D{bson.E{Key: "$count", Value: "count"}},
				}},
			}},
		},
		bson.D{
			bson.E{Key: "$project", Value: bson.D{
				bson.E{Key: "mutualQuestionsCount", Value: bson.D{
					bson.E{Key: "$ifNull", Value: bson.A{
						bson.D{bson.E{Key: "$arrayElemAt", Value: bson.A{"$mutualQuestions.count", 0}}},
						0,
					}},
				}},
				bson.E{Key: "mutualChoicesCount", Value: bson.D{
					bson.E{Key: "$ifNull", Value: bson.A{
						bson.D{bson.E{Key: "$arrayElemAt", Value: bson.A{"$mutualChoices.count", 0}}},
						0,
					}},
				}},
			}},
		},
		bson.D{
			bson.E{Key: "$addFields", Value: bson.D{
				bson.E{Key: "percentage", Value: bson.D{
					bson.E{Key: "$cond", Value: bson.A{
						bson.D{bson.E{Key: "$eq", Value: bson.A{"$mutualQuestionsCount", 0}}},
						0,
						bson.D{bson.E{Key: "$multiply", Value: bson.A{
							bson.D{bson.E{Key: "$divide", Value: bson.A{"$mutualChoicesCount", "$mutualQuestionsCount"}}},
							100,
						}}},
					}},
				}},
			}},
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
		return &model.SimilarityResponse{}, nil
	}
	similarity := &model.SimilarityResponse{
		Similarity: percentage,
	}
	return similarity, nil
}
