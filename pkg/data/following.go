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
	"go.mongodb.org/mongo-driver/mongo/options"
)

type FollowingRepositoryInterface interface {
	Follow(ctx context.Context, following *model.Following) error
	Unfollow(ctx context.Context, user, parent string) error
	GetFollowedUsers(ctx context.Context, userId string, before, after string, limit int) ([]model.FollowedUser, error)
	GetFollowedQuestions(ctx context.Context, userId string, before, after string, limit int) ([]model.FollowedQuestion, error)
	GetFollowedIds(ctx context.Context, userId string) ([]string, error)
}

type FollowingRepository struct {
	collection *mongo.Collection
	database   mongo.Database
}

const (
	FOLLOWING_COLLECTION_NAME = "followings"
)

var (
	followingRepositoryInstance *FollowingRepository
	followingRepositoryOnce     sync.Once
)

func NewFollowingRepository(db mongo.Database) FollowingRepositoryInterface {
	followingRepositoryOnce.Do(func() {
		collection := db.Collection(FOLLOWING_COLLECTION_NAME)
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
		followingRepositoryInstance = &FollowingRepository{
			database:   db,
			collection: collection,
		}
	})

	return followingRepositoryInstance
}

func (r *FollowingRepository) Follow(ctx context.Context, following *model.Following) error {
	following.ID = ksuid.New().String()
	following.CreatedAt = time.Now()
	_, err := r.collection.InsertOne(ctx, following)
	return err
}

func (r *FollowingRepository) Unfollow(ctx context.Context, user, parent string) error {
	_, err := r.collection.DeleteOne(ctx, bson.M{"user": user, "parent": parent})
	return err
}

func (r *FollowingRepository) GetFollowedUsers(ctx context.Context, userId string, before, after string, limit int) ([]model.FollowedUser, error) {
	pipeline := mongo.Pipeline{
		bson.D{{Key: "$match", Value: bson.D{{Key: "user", Value: userId}, {Key: "type", Value: model.FollowingTypeUser}}}},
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
			{Key: "profileImage", Value: database.ProfileImage(userId, "$user._id", "$user.profileImage", "$user.isProfileImageSafe")},
			{Key: "age", Value: database.Age("$user.birthdate")},
		}}},
	)

	cursor, err := r.collection.Aggregate(ctx, pipeline)
	if err != nil {
		return nil, err
	}

	var followed []model.FollowedUser
	if err = cursor.All(ctx, &followed); err != nil {
		return nil, err
	}

	return followed, nil
}

func (r *FollowingRepository) GetFollowedQuestions(ctx context.Context, userId string, before, after string, limit int) ([]model.FollowedQuestion, error) {
	pipeline := mongo.Pipeline{
		bson.D{{Key: "$match", Value: bson.D{{Key: "user", Value: userId}, {Key: "type", Value: model.FollowingTypeQuestion}}}},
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
			{Key: "text", Value: "$question.text"},
		}}},
	)

	cursor, err := r.collection.Aggregate(ctx, pipeline)
	if err != nil {
		return nil, err
	}

	var followed []model.FollowedQuestion
	if err = cursor.All(ctx, &followed); err != nil {
		return nil, err
	}

	return followed, nil
}

func (r *FollowingRepository) GetFollowedIds(ctx context.Context, userId string) ([]string, error) {
	cursor, err := r.collection.Find(ctx, bson.M{"user": userId})
	if err != nil {
		return nil, err
	}
	defer cursor.Close(ctx)

	var followings []model.Following
	if err = cursor.All(ctx, &followings); err != nil {
		return nil, err
	}

	ids := make([]string, 0, len(followings))
	for _, f := range followings {
		ids = append(ids, f.Parent)
	}

	return ids, nil
}
