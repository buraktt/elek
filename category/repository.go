package category

import (
	"context"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/mongo"
)

type Repository interface {
	Create(category *Category) (string, error)
}

type repository struct {
	collection *mongo.Collection
}

func NewRepository(db *mongo.Database) Repository {
	return &repository{
		collection: db.Collection("categories"),
	}
}

func (r *repository) Create(category *Category) (string, error) {
	category.ID = ksuid.New().String()
	category.CreatedAt = time.Now()
	category.UpdatedAt = time.Now()
	_, err := r.collection.InsertOne(context.Background(), category)
	if err != nil {
		return "", err
	}
	return category.ID, nil
}
