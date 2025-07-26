package badge

import (
	"context"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
)

type Repository interface {
	Create(badge *Badge) error
	GetByUser(userID string) ([]*Badge, error)
}

type repository struct {
	collection *mongo.Collection
}

func NewRepository(db *mongo.Database) Repository {
	return &repository{
		collection: db.Collection("badges"),
	}
}

func (r *repository) Create(badge *Badge) error {
	if badge.ID == "" {
		badge.ID = ksuid.New().String()
	}
	badge.CreatedAt = time.Now()
	_, err := r.collection.InsertOne(context.Background(), badge)
	return err
}

func (r *repository) GetByUser(userID string) ([]*Badge, error) {
	var badges []*Badge
	cursor, err := r.collection.Find(context.Background(), bson.M{"user": userID})
	if err != nil {
		return nil, err
	}
	if err = cursor.All(context.Background(), &badges); err != nil {
		return nil, err
	}
	return badges, nil
}
