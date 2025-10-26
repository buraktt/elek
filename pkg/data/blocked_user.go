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
	BlockUser(ctx context.Context, userID, blockedUserID string) error
	RemoveBlock(ctx context.Context, userID, blockedUserID string) error
	IsBlocked(ctx context.Context, userID, blockedUserID string) (bool, error)
	GetBlockedUsers(ctx context.Context, userID, before, after string, limit int) ([]model.BlockedUserWithUser, error)
}

type BlockedUserRepository struct {
	collection *mongo.Collection
	database   mongo.Database
}

const (
	BLOCKED_USER_COLLECTION_NAME  = "blocked_users"
	BLOCKED_USER_FIELD_USER_ID    = "userId"
	BLOCKED_USER_FIELD_BLOCKED_ID = "blockedUserId"
	BLOCKED_USER_FIELD_CREATED_AT = "createdAt"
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
				{Key: BLOCKED_USER_FIELD_USER_ID, Value: 1},
				{Key: BLOCKED_USER_FIELD_BLOCKED_ID, Value: 1},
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

func (r *BlockedUserRepository) BlockUser(ctx context.Context, userID, blockedUserID string) error {
	_, err := r.collection.InsertOne(ctx, model.BlockedUser{
		ID:            ksuid.New().String(),
		UserID:        userID,
		BlockedUserID: blockedUserID,
		CreatedAt:     time.Now(),
	})
	return err
}

func (r *BlockedUserRepository) RemoveBlock(ctx context.Context, userID, blockedUserID string) error {
	_, err := r.collection.DeleteOne(ctx, bson.M{
		BLOCKED_USER_FIELD_USER_ID:    userID,
		BLOCKED_USER_FIELD_BLOCKED_ID: blockedUserID,
	})
	return err
}

func (r *BlockedUserRepository) IsBlocked(ctx context.Context, userID, blockedUserID string) (bool, error) {
	count, err := r.collection.CountDocuments(ctx, bson.M{
		BLOCKED_USER_FIELD_USER_ID:    userID,
		BLOCKED_USER_FIELD_BLOCKED_ID: blockedUserID,
	})
	if err != nil {
		return false, err
	}
	return count > 0, nil
}

func (r *BlockedUserRepository) GetBlockedUsers(ctx context.Context, userID, before, after string, limit int) ([]model.BlockedUserWithUser, error) {
	pipeline := mongo.Pipeline{
		bson.D{{Key: "$match", Value: bson.D{{Key: BLOCKED_USER_FIELD_USER_ID, Value: userID}}}},
	}

	sortOrder := -1
	if after != "" {
		sortOrder = 1
		pipeline = append(pipeline,
			bson.D{{Key: "$match", Value: bson.D{{Key: model.ID_FIELD_NAME, Value: bson.D{{Key: "$gt", Value: after}}}}}},
		)
	}

	if before != "" {
		pipeline = append(pipeline,
			bson.D{{Key: "$match", Value: bson.D{{Key: model.ID_FIELD_NAME, Value: bson.D{{Key: "$lt", Value: before}}}}}},
		)
	}

	pipeline = append(pipeline,
		bson.D{{Key: "$sort", Value: bson.D{{Key: BLOCKED_USER_FIELD_CREATED_AT, Value: sortOrder}}}},
		bson.D{{Key: "$limit", Value: limit}},
		bson.D{{Key: "$lookup", Value: bson.D{
			{Key: "from", Value: "users"},
			{Key: "localField", Value: BLOCKED_USER_FIELD_BLOCKED_ID},
			{Key: "foreignField", Value: "_id"},
			{Key: "as", Value: "user"},
		}}},
		bson.D{{Key: "$unwind", Value: "$user"}},
		bson.D{{Key: "$project", Value: bson.D{
			{Key: "_id", Value: 1},
			{Key: BLOCKED_USER_FIELD_BLOCKED_ID, Value: "$" + BLOCKED_USER_FIELD_BLOCKED_ID},
			{Key: "name", Value: "$user.name"},
			{Key: "profileImage", Value: database.ProfileImage(userID, "$user._id", "$user.profileImage", "$user.isProfileImageSafe")},
			{Key: "age", Value: database.Age("$user.birthdate")},
		}}},
	)

	cursor, err := r.collection.Aggregate(ctx, pipeline)
	if err != nil {
		return nil, err
	}

	var blockedUsers []model.BlockedUserWithUser
	if err = cursor.All(ctx, &blockedUsers); err != nil {
		return nil, err
	}

	return blockedUsers, nil
}
