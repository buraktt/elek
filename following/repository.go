package following

import (
	"context"
	"os"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type FollowingRepository interface {
	Follow(ctx context.Context, following *Following) error
	Unfollow(ctx context.Context, user, parent string) error
	GetFollowedUsers(ctx context.Context, userId string, before, after string, limit int) ([]FollowedUser, error)
	GetFollowedQuestions(ctx context.Context, userId string, before, after string, limit int) ([]FollowedQuestion, error)
}

type followingRepository struct {
	collection *mongo.Collection
}

func NewRepository(db *mongo.Database) FollowingRepository {
	index := mongo.IndexModel{
		Keys: bson.D{
			{Key: "user", Value: 1},
			{Key: "parent", Value: 1},
		},
		Options: options.Index().SetUnique(true),
	}
	_, err := db.Collection("followings").Indexes().CreateOne(context.Background(), index)
	if err != nil {
		panic(err)
	}
	return &followingRepository{
		collection: db.Collection("followings"),
	}
}

func (r *followingRepository) Follow(ctx context.Context, following *Following) error {
	following.ID = ksuid.New().String()
	following.CreatedAt = time.Now()
	_, err := r.collection.InsertOne(ctx, following)
	return err
}

func (r *followingRepository) Unfollow(ctx context.Context, user, parent string) error {
	_, err := r.collection.DeleteOne(ctx, bson.M{"user": user, "parent": parent})
	return err
}

func (r *followingRepository) GetFollowedUsers(ctx context.Context, userId string, before, after string, limit int) ([]FollowedUser, error) {
	pipeline := mongo.Pipeline{
		bson.D{{Key: "$match", Value: bson.D{{Key: "user", Value: userId}, {Key: "type", Value: FollowingTypeUser}}}},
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
			{Key: "localField", Value: "parent"},
			{Key: "foreignField", Value: "_id"},
			{Key: "as", Value: "user"},
		}}},
		bson.D{{Key: "$unwind", Value: "$user"}},
		bson.D{{Key: "$project", Value: bson.D{
			{Key: "_id", Value: 1},
			{Key: "userId", Value: "$user._id"},
			{Key: "name", Value: "$user.name"},
			{Key: "profileImage", Value: bson.M{
				"$cond": bson.M{
					"if": bson.M{
						"$eq": []any{"$user._id", userId},
					},
					"then": bson.M{"$concat": []string{os.Getenv("S3_PUBLIC_URL"), "/", "$user.profileImage"}},
					"else": bson.M{
						"$cond": bson.M{
							"if": bson.M{
								"$and": []bson.M{
									{"$ne": []any{"$user._id", userId}},
									{"$eq": []any{"$user.isProfileImageSafe", true}},
								},
							},
							"then": bson.M{"$concat": []string{os.Getenv("S3_PUBLIC_URL"), "/", "$user.profileImage"}},
							"else": nil,
						},
					},
				},
			}},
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

	var followed []FollowedUser
	if err = cursor.All(context.Background(), &followed); err != nil {
		return nil, err
	}

	return followed, nil
}

func (r *followingRepository) GetFollowedQuestions(ctx context.Context, userId string, before, after string, limit int) ([]FollowedQuestion, error) {
	pipeline := mongo.Pipeline{
		bson.D{{Key: "$match", Value: bson.D{{Key: "user", Value: userId}, {Key: "type", Value: FollowingTypeQuestion}}}},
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
			{Key: "from", Value: "questions"},
			{Key: "localField", Value: "parent"},
			{Key: "foreignField", Value: "_id"},
			{Key: "as", Value: "question"},
		}}},
		bson.D{{Key: "$unwind", Value: "$question"}},
		bson.D{{Key: "$project", Value: bson.D{
			{Key: "_id", Value: 1},
			{Key: "questionId", Value: "$question._id"},
			{Key: "label", Value: "$question.label"},
		}}},
	)

	cursor, err := r.collection.Aggregate(context.Background(), pipeline)
	if err != nil {
		return nil, err
	}

	var followed []FollowedQuestion
	if err = cursor.All(context.Background(), &followed); err != nil {
		return nil, err
	}

	return followed, nil
}
