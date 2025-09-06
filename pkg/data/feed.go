package data

import (
	"context"
	"elek/api/pkg/model"
	"elek/api/pkg/util/database"
	"sync"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
)

type FeedRepositoryInterface interface {
	List(ctx context.Context, userId string, entities []string, before string, after string, limit int) ([]model.FeedItemResponse, error)
	Count(ctx context.Context, entities []string, after string) (int64, error)
	Create(ctx context.Context, feedItem model.FeedItemDB) error
}

type FeedRepository struct {
	collection *mongo.Collection
	database   mongo.Database
}

const (
	FEED_COLLECTION_NAME = "feed"
)

var (
	feedRepositoryInstance *FeedRepository
	feedRepositoryOnce     sync.Once
)

func NewFeedRepository(db mongo.Database) FeedRepositoryInterface {
	feedRepositoryOnce.Do(func() {
		collection := db.Collection(FEED_COLLECTION_NAME)

		index := mongo.IndexModel{
			Keys: bson.D{
				{Key: "entities", Value: 1},
				{Key: "_id", Value: -1},
			},
		}

		_, err := collection.Indexes().CreateOne(context.Background(), index)
		if err != nil {
			panic(err)
		}

		feedRepositoryInstance = &FeedRepository{
			database:   db,
			collection: collection,
		}
	})

	return feedRepositoryInstance
}

func (r *FeedRepository) Create(ctx context.Context, feedItem model.FeedItemDB) error {
	if feedItem.ID == "" {
		feedItem.ID = ksuid.New().String()
	}
	feedItem.CreatedAt = time.Now()
	_, err := r.collection.InsertOne(ctx, feedItem)
	return err
}

func (r *FeedRepository) List(ctx context.Context, userId string, entities []string, before string, after string, limit int) ([]model.FeedItemResponse, error) {
	pipeline := mongo.Pipeline{
		bson.D{{Key: "$match", Value: bson.D{
			{Key: "entities", Value: bson.D{{Key: "$in", Value: entities}}},
			{Key: "_id", Value: bson.D{{Key: "$ne", Value: ""}}}, // TODO: remove at some point
		}}},
	}

	if after != "" {
		pipeline = append(pipeline,
			bson.D{{Key: "$match", Value: bson.D{{Key: "_id", Value: bson.D{{Key: "$gt", Value: after}}}}}},
		)
	}

	if before != "" {
		pipeline = append(pipeline,
			bson.D{{Key: "$match", Value: bson.D{{Key: "_id", Value: bson.D{{Key: "$lt", Value: before}}}}}},
		)
	}

	sortOrder := -1
	if after != "" {
		sortOrder = 1
	}

	pipeline = append(pipeline,
		bson.D{{Key: "$sort", Value: bson.D{{Key: "_id", Value: sortOrder}}}},
		bson.D{{Key: "$limit", Value: limit}},
		bson.D{{Key: "$lookup", Value: bson.D{
			{Key: "from", Value: "users"},
			{Key: "localField", Value: "users"},
			{Key: "foreignField", Value: "_id"},
			{Key: "as", Value: "users"},
		}}},
		bson.D{{Key: "$lookup", Value: bson.D{
			{Key: "from", Value: "questions"},
			{Key: "localField", Value: "question"},
			{Key: "foreignField", Value: "_id"},
			{Key: "as", Value: "questionInfo"},
		}}},
		bson.D{{Key: "$lookup", Value: bson.D{
			{Key: "from", Value: "comments"},
			{Key: "localField", Value: "comment"},
			{Key: "foreignField", Value: "_id"},
			{Key: "as", Value: "commentInfo"},
		}}},
		bson.D{{Key: "$unwind", Value: bson.D{
			{Key: "path", Value: "$questionInfo"},
			{Key: "preserveNullAndEmptyArrays", Value: true},
		}}},
		bson.D{{Key: "$unwind", Value: bson.D{
			{Key: "path", Value: "$users"},
			{Key: "preserveNullAndEmptyArrays", Value: true},
		}}},
		bson.D{{Key: "$project", Value: bson.D{
			{Key: "_id", Value: 1},
			{Key: "type", Value: 1},
			{Key: "entities", Value: 1},
			{Key: "createdAt", Value: 1},
			{Key: "question", Value: 1},
			{Key: "choice", Value: 1},
			{Key: "comment", Value: 1},
			{Key: "meta", Value: 1},
			{Key: "data", Value: bson.M{
				"question": "$questionInfo.text",
				"choice": bson.M{
					"$cond": bson.M{
						"if": bson.M{"$and": []any{
							bson.M{"$eq": []any{"$type", "vote"}},
							bson.M{"$in": []any{"$choice", "$questionInfo.choices._id"}},
						}},
						"then": bson.M{
							"$arrayElemAt": []any{
								"$questionInfo.choices.text",
								bson.M{"$indexOfArray": []any{"$questionInfo.choices._id", "$choice"}},
							},
						},
						"else": "$$REMOVE",
					},
				},
				"comment": bson.M{
					"$let": bson.M{
						"vars": bson.M{
							"firstComment": bson.M{"$arrayElemAt": []any{"$commentInfo", 0}},
						},
						"in": "$$firstComment.text",
					},
				},
			}},
			{Key: "users._id", Value: 1},
			{Key: "users.name", Value: 1},
			{Key: "users.profileImage", Value: database.ProfileImage(userId, "$users._id", "$users.profileImage", "$users.isProfileImageSafe")},
			{Key: "users.age", Value: database.Age("$users.birthdate")},
		}}},
		bson.D{{Key: "$group", Value: bson.D{
			{Key: "_id", Value: "$_id"},
			{Key: "type", Value: bson.M{"$first": "$type"}},
			{Key: "entities", Value: bson.M{"$first": "$entities"}},
			{Key: "createdAt", Value: bson.M{"$first": "$createdAt"}},
			{Key: "data", Value: bson.M{"$first": "$data"}},
			{Key: "users", Value: bson.M{"$push": "$users"}},
			{Key: "question", Value: bson.M{"$first": "$question"}},
			{Key: "choice", Value: bson.M{"$first": "$choice"}},
			{Key: "comment", Value: bson.M{"$first": "$comment"}},
			{Key: "meta", Value: bson.M{"$first": "$meta"}},
		}}},
		bson.D{{Key: "$sort", Value: bson.D{{Key: "_id", Value: sortOrder}}}},
	)

	cursor, err := r.collection.Aggregate(ctx, pipeline)
	if err != nil {
		return nil, err
	}

	var feedItems []model.FeedItemResponse
	if err = cursor.All(ctx, &feedItems); err != nil {
		return nil, err
	}

	return feedItems, nil
}

func (r *FeedRepository) Count(ctx context.Context, entities []string, after string) (int64, error) {
	filter := bson.D{
		{Key: "entities", Value: bson.D{{Key: "$in", Value: entities}}},
		{Key: "_id", Value: bson.D{{Key: "$ne", Value: ""}}}, // TODO: remove at some point
	}

	if after != "" {
		filter = append(filter, bson.E{Key: "_id", Value: bson.D{{Key: "$gt", Value: after}}})
	}

	return r.collection.CountDocuments(ctx, filter)
}
