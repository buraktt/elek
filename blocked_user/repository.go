package blocked_user

import (
	"context"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
)

type Repository interface {
	BlockUser(userID, blockedUserID string) error
	RemoveBlock(userID, blockedUserID string) error
	IsBlocked(userID, blockedUserID string) (bool, error)
}

type repository struct {
	collection *mongo.Collection
}

func NewRepository(db *mongo.Database) Repository {
	return &repository{
		collection: db.Collection("blocked_users"),
	}
}

func (r *repository) BlockUser(userID, blockedUserID string) error {
	_, err := r.collection.InsertOne(context.Background(), BlockedUser{
		ID:            ksuid.New().String(),
		UserID:        userID,
		BlockedUserID: blockedUserID,
	})
	return err
}

func (r *repository) RemoveBlock(userID, blockedUserID string) error {
	_, err := r.collection.DeleteOne(context.Background(), bson.M{
		"userId":        userID,
		"blockedUserId": blockedUserID,
	})
	return err
}

func (r *repository) IsBlocked(userID, blockedUserID string) (bool, error) {
	count, err := r.collection.CountDocuments(context.Background(), bson.M{
		"userId":        userID,
		"blockedUserId": blockedUserID,
	})
	if err != nil {
		return false, err
	}
	return count > 0, nil
}
