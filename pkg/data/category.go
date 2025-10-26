package data

import (
	"context"
	"elek/api/pkg/model"
	"sync"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type CategoryRepositoryInterface interface {
	Create(ctx context.Context, category *model.Category) (string, error)
	ListAllActive(ctx context.Context) ([]model.ListCategory, error)
}

type CategoryRepository struct {
	collection *mongo.Collection
	database   mongo.Database
}

const (
	CATEGORY_COLLECTION_NAME = "categories"
	CATEGORY_FIELD_IS_ACTIVE = "isActive"
	CATEGORY_FIELD_LABEL     = "label"
)

var (
	categoryRepositoryInstance *CategoryRepository
	categoryRepositoryOnce     sync.Once
)

func NewCategoryRepository(db mongo.Database) CategoryRepositoryInterface {
	categoryRepositoryOnce.Do(func() {
		collection := db.Collection(CATEGORY_COLLECTION_NAME)
		index := mongo.IndexModel{
			Keys: bson.D{
				{Key: CATEGORY_FIELD_IS_ACTIVE, Value: 1},
			},
		}
		_, err := collection.Indexes().CreateOne(context.Background(), index)
		if err != nil {
			panic(err)
		}
		categoryRepositoryInstance = &CategoryRepository{
			database:   db,
			collection: collection,
		}
	})

	return categoryRepositoryInstance
}

func (r *CategoryRepository) Create(ctx context.Context, category *model.Category) (string, error) {
	category.ID = ksuid.New().String()
	category.CreatedAt = time.Now()
	category.UpdatedAt = time.Now()
	_, err := r.collection.InsertOne(ctx, category)
	if err != nil {
		return "", err
	}
	return category.ID, nil
}

func (r *CategoryRepository) ListAllActive(ctx context.Context) ([]model.ListCategory, error) {
	filter := bson.M{CATEGORY_FIELD_IS_ACTIVE: true}
	projection := bson.M{model.ID_FIELD_NAME: 1, CATEGORY_FIELD_LABEL: 1}
	findOptions := options.Find().SetProjection(projection)

	cursor, err := r.collection.Find(ctx, filter, findOptions)
	if err != nil {
		return nil, err
	}
	defer cursor.Close(ctx)

	var categories []model.ListCategory
	if err = cursor.All(ctx, &categories); err != nil {
		return nil, err
	}

	return categories, nil
}
