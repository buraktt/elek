package vote

import (
	"context"
	"errors"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type Repository interface {
	Create(vote *Vote) (string, error)
	SaveVote(userId string, questionId string, categoryId string, choiceId string) error
}

type repository struct {
	collection *mongo.Collection
	db         *mongo.Database
}

func NewRepository(db *mongo.Database) Repository {
	return &repository{
		collection: db.Collection("votes"),
		db:         db,
	}
}

func (r *repository) SaveVote(userId string, questionId string, categoryId string, choiceId string) error {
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
			return nil, err
		}

		if previousVote.ID == "" {
			// User is voting for the first time for this question
			var update bson.M
			if choiceId != "" {
				update = bson.M{"$inc": bson.M{"votes": 1, "choices.$[choice].votes": 1}}
			} else {
				update = bson.M{"$inc": bson.M{"skips": 1}}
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

func (r *repository) Create(vote *Vote) (string, error) {
	vote.ID = ksuid.New().String()
	vote.CreatedAt = time.Now()
	vote.UpdatedAt = time.Now()
	_, err := r.collection.InsertOne(context.Background(), vote)
	if err != nil {
		return "", err
	}
	return vote.ID, nil
}
