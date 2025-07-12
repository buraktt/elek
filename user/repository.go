package user

import (
	"context"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/mongo"
)

type Repository interface {
	Create(user *User) (string, error)
}

type repository struct {
	collection *mongo.Collection
}

func NewRepository(db *mongo.Database) Repository {
	return &repository{
		collection: db.Collection("users"),
	}
}

func (r *repository) Create(user *User) (string, error) {
	user.ID = ksuid.New().String()
	user.CreatedAt = time.Now()
	user.UpdatedAt = time.Now()
	_, err := r.collection.InsertOne(context.Background(), user)
	if err != nil {
		return "", err
	}
	return user.ID, nil
}
