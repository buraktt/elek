package blocked_user

import (
	"context"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type BlockedUserRepository interface {
	BlockUser(userID, blockedUserID string) error
	RemoveBlock(userID, blockedUserID string) error
	IsBlocked(userID, blockedUserID string) (bool, error)
}

type blockedUserRepository struct {
	collection *mongo.Collection
}

func NewRepository(db *mongo.Database) BlockedUserRepository {
	collection := db.Collection("blocked_users")
	indexModel := mongo.IndexModel{
		Keys: bson.M{
			"userId":        1,
			"blockedUserId": 1,
		},
		Options: options.Index().SetUnique(true),
	}
	_, _ = collection.Indexes().CreateOne(context.Background(), indexModel)

	return &blockedUserRepository{
		collection: collection,
	}
}

func (r *blockedUserRepository) BlockUser(userID, blockedUserID string) error {
	_, err := r.collection.InsertOne(context.Background(), BlockedUser{
		ID:            ksuid.New().String(),
		UserID:        userID,
		BlockedUserID: blockedUserID,
		CreatedAt:     time.Now(),
	})
	return err
}

func (r *blockedUserRepository) RemoveBlock(userID, blockedUserID string) error {
	_, err := r.collection.DeleteOne(context.Background(), bson.M{
		"userId":        userID,
		"blockedUserId": blockedUserID,
	})
	return err
}

func (r *blockedUserRepository) IsBlocked(userID, blockedUserID string) (bool, error) {
	count, err := r.collection.CountDocuments(context.Background(), bson.M{
		"userId":        userID,
		"blockedUserId": blockedUserID,
	})
	if err != nil {
		return false, err
	}
	return count > 0, nil
}
