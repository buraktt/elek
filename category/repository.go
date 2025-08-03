package category

import "elek/api/pkg/model"

import (
	"context"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type Repository interface {
	Create(category *model.Category) (string, error)
	ListAllActive() ([]model.ListCategory, error)
}

type repository struct {
	collection *mongo.Collection
}

func NewRepository(db *mongo.Database) Repository {
	return &repository{
		collection: db.Collection("categories"),
	}
}

func (r *repository) Create(category *model.Category) (string, error) {
	category.ID = ksuid.New().String()
	category.CreatedAt = time.Now()
	category.UpdatedAt = time.Now()
	_, err := r.collection.InsertOne(context.Background(), category)
	if err != nil {
		return "", err
	}
	return category.ID, nil
}

func (r *repository) ListAllActive() ([]model.ListCategory, error) {
	filter := bson.M{"isActive": true}
	projection := bson.M{"_id": 1, "label": 1}
	findOptions := options.Find().SetProjection(projection)

	cursor, err := r.collection.Find(context.Background(), filter, findOptions)
	if err != nil {
		return nil, err
	}
	defer cursor.Close(context.Background())

	var categories []model.ListCategory
	if err = cursor.All(context.Background(), &categories); err != nil {
		return nil, err
	}

	return categories, nil
}
