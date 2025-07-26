package feed

import (
	"context"
	"os"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
)

type FeedRepository interface {
	List(userId string, before string, after string, limit int) ([]FeedItemResponse, error)
	Create(feedItem FeedItemDB) error
}

type feedRepository struct {
	collection *mongo.Collection
}

func NewRepository(db *mongo.Database) FeedRepository {
	return &feedRepository{
		collection: db.Collection("feed"),
	}
}

func (r *feedRepository) Create(feedItem FeedItemDB) error {
	if feedItem.ID == "" {
		feedItem.ID = ksuid.New().String()
	}
	feedItem.CreatedAt = time.Now()
	_, err := r.collection.InsertOne(context.Background(), feedItem)
	return err
}

func (r *feedRepository) List(userId string, before string, after string, limit int) ([]FeedItemResponse, error) {
	pipeline := mongo.Pipeline{
		bson.D{{Key: "$match", Value: bson.D{{Key: "entities", Value: userId}}}},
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
			// Remove "choice" from the projection if you don't want it at all when missing
			{Key: "comment", Value: 1},
			{Key: "meta", Value: 1},
			{Key: "data", Value: bson.M{
				"question": "$questionInfo.label",
				"choice": bson.M{
					"$cond": bson.M{
						"if": bson.M{"$and": []interface{}{
							bson.M{"$eq": []interface{}{"$type", "vote"}},
							bson.M{"$in": []interface{}{"$choice", "$questionInfo.choices._id"}},
						}},
						"then": bson.M{
							"$arrayElemAt": []interface{}{
								"$questionInfo.choices.label",
								bson.M{"$indexOfArray": []interface{}{"$questionInfo.choices._id", "$choice"}},
							},
						},
						"else": "$$REMOVE",
					},
				},
				"comment": bson.M{
					"$let": bson.M{
						"vars": bson.M{
							"firstComment": bson.M{"$arrayElemAt": []interface{}{"$commentInfo", 0}},
						},
						"in": "$$firstComment.text",
					},
				},
			}},
			{Key: "users._id", Value: 1},
			{Key: "users.name", Value: 1},
			{Key: "users.profileImage", Value: bson.M{
				"$cond": bson.M{
					"if":   bson.M{"$eq": []interface{}{"$users.isProfileImageSafe", true}},
					"then": bson.M{"$concat": []string{os.Getenv("S3_PUBLIC_URL"), "/", "$users.profileImage"}},
					"else": nil,
				},
			}},
			{Key: "users.age", Value: bson.M{
				"$dateDiff": bson.M{
					"startDate": "$users.birthdate",
					"endDate":   "$$NOW",
					"unit":      "year",
				},
			}},
		}}},
		bson.D{{Key: "$group", Value: bson.D{
			{Key: "_id", Value: "$_id"},
			{Key: "type", Value: bson.M{"$first": "$type"}},
			{Key: "entities", Value: bson.M{"$first": "$entities"}},
			{Key: "createdAt", Value: bson.M{"$first": "$createdAt"}},
			{Key: "data", Value: bson.M{"$first": "$data"}},
			{Key: "users", Value: bson.M{"$push": "$users"}},
			{Key: "question", Value: bson.M{"$first": "$question"}},
			// {Key: "choice", Value: bson.M{"$first": "$choice"}},
			{Key: "comment", Value: bson.M{"$first": "$comment"}},
			{Key: "meta", Value: bson.M{"$first": "$meta"}},
		}}},
		bson.D{{Key: "$sort", Value: bson.D{{Key: "_id", Value: sortOrder}}}},
	)

	cursor, err := r.collection.Aggregate(context.Background(), pipeline)
	if err != nil {
		return nil, err
	}

	var feedItems []FeedItemResponse
	if err = cursor.All(context.Background(), &feedItems); err != nil {
		return nil, err
	}

	return feedItems, nil
}
