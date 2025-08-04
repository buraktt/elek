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

type BlockedUserRepositoryInterface interface {
	BlockUser(userID, blockedUserID string) error
	RemoveBlock(userID, blockedUserID string) error
	IsBlocked(userID, blockedUserID string) (bool, error)
	GetBlockedUsers(userID, before, after string, limit int) ([]model.BlockedUserWithUser, error)
}

type BlockedUserRepository struct {
	collection *mongo.Collection
	database   mongo.Database
}

const (
	BLOCKED_USER_COLLECTION_NAME = "blocked_users"
)

var (
	blockedUserRepositoryInstance *BlockedUserRepository
	blockedUserRepositoryOnce     sync.Once
)

func NewBlockedUserRepository(db mongo.Database) BlockedUserRepositoryInterface {
	blockedUserRepositoryOnce.Do(func() {
		collection := db.Collection(BLOCKED_USER_COLLECTION_NAME)
		indexModel := mongo.IndexModel{
			Keys: bson.D{
				{Key: "userId", Value: 1},
				{Key: "blockedUserId", Value: 1},
			},
			Options: options.Index().SetUnique(true),
		}
		_, err := collection.Indexes().CreateOne(context.Background(), indexModel)
		if err != nil {
			panic(err)
		}

		blockedUserRepositoryInstance = &BlockedUserRepository{
			database:   db,
			collection: collection,
		}
	})

	return blockedUserRepositoryInstance
}

func (r *BlockedUserRepository) BlockUser(userID, blockedUserID string) error {
	_, err := r.collection.InsertOne(context.Background(), model.BlockedUser{
		ID:            ksuid.New().String(),
		UserID:        userID,
		BlockedUserID: blockedUserID,
		CreatedAt:     time.Now(),
	})
	return err
}

func (r *BlockedUserRepository) RemoveBlock(userID, blockedUserID string) error {
	_, err := r.collection.DeleteOne(context.Background(), bson.M{
		"userId":        userID,
		"blockedUserId": blockedUserID,
	})
	return err
}

func (r *BlockedUserRepository) IsBlocked(userID, blockedUserID string) (bool, error) {
	count, err := r.collection.CountDocuments(context.Background(), bson.M{
		"userId":        userID,
		"blockedUserId": blockedUserID,
	})
	if err != nil {
		return false, err
	}
	return count > 0, nil
}

func (r *BlockedUserRepository) GetBlockedUsers(userID, before, after string, limit int) ([]model.BlockedUserWithUser, error) {
	pipeline := mongo.Pipeline{
		bson.D{{Key: "$match", Value: bson.D{{Key: "userId", Value: userID}}}},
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
			{Key: "localField", Value: "blockedUserId"},
			{Key: "foreignField", Value: "_id"},
			{Key: "as", Value: "user"},
		}}},
		bson.D{{Key: "$unwind", Value: "$user"}},
		bson.D{{Key: "$project", Value: bson.D{
			{Key: "_id", Value: 1},
			{Key: "blockedUserId", Value: "$blockedUserId"},
			{Key: "name", Value: "$user.name"},
			{Key: "profileImage", Value: database.ProfileImage(userID, "$user._id", "$user.profileImage", "$user.isProfileImageSafe")},
			{Key: "age", Value: database.Age("$user.birthdate")},
		}}},
	)

	cursor, err := r.collection.Aggregate(context.Background(), pipeline)
	if err != nil {
		return nil, err
	}

	var blockedUsers []model.BlockedUserWithUser
	if err = cursor.All(context.Background(), &blockedUsers); err != nil {
		return nil, err
	}

	return blockedUsers, nil
}
