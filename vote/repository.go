package vote

import (
	"context"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/mongo"
)

type Repository interface {
	Create(vote *Vote) (string, error)
}

type repository struct {
	collection *mongo.Collection
}

func NewRepository(db *mongo.Database) Repository {
	return &repository{
		collection: db.Collection("votes"),
	}
}

func (r *repository) Create(vote *Vote) (string, error) {
	vote.ID = ksuid.New().String()
	vote.CreatedAt = time.Now()
	vote.UpdatedAt = time.Now()
	_, err := r.collection.InsertOne(context.Background(), vote)
	if err != nil {
		return "", err
	}
	return vote.ID, nil
}
