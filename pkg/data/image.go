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

type ImageRepositoryInterface interface {
	Create(ctx context.Context, image *model.Image) (*model.Image, error)
	FindByID(ctx context.Context, id string) (*model.Image, error)
	Update(ctx context.Context, userId, id string, isUploaded bool, uploadedAt *time.Time, thumbnailPath *string) (*model.Image, error)
}

type ImageRepository struct {
	collection *mongo.Collection
	database   mongo.Database
}

const (
	IMAGE_COLLECTION_NAME = "images"
)

var (
	imageRepositoryInstance *ImageRepository
	imageRepositoryOnce     sync.Once
)

func NewImageRepository(db mongo.Database) ImageRepositoryInterface {
	imageRepositoryOnce.Do(func() {
		collection := db.Collection(IMAGE_COLLECTION_NAME)
		imageRepositoryInstance = &ImageRepository{
			database:   db,
			collection: collection,
		}
	})

	return imageRepositoryInstance
}

func (r *ImageRepository) Create(ctx context.Context, image *model.Image) (*model.Image, error) {
	if image.ID == "" {
		image.ID = ksuid.New().String()
	}
	image.CreatedAt = time.Now()
	_, err := r.collection.InsertOne(ctx, image)
	if err != nil {
		return nil, err
	}
	return image, nil
}

func (r *ImageRepository) FindByID(ctx context.Context, id string) (*model.Image, error) {
	var image model.Image
	err := r.collection.FindOne(ctx, bson.M{"_id": id}).Decode(&image)
	if err != nil {
		if err == mongo.ErrNoDocuments {
			return nil, nil
		}
		return nil, err
	}
	return &image, nil
}

func (r *ImageRepository) Update(ctx context.Context, userId, id string, isUploaded bool, uploadedAt *time.Time, thumbnailPath *string) (*model.Image, error) {
	var updatedImage model.Image
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)

	update := bson.M{
		"$set": bson.M{
			"isUploaded": isUploaded,
			"uploadedAt": uploadedAt,
		},
	}

	if thumbnailPath != nil {
		update["$set"].(bson.M)["thumbnailPath"] = thumbnailPath
	}

	err := r.collection.FindOneAndUpdate(
		ctx,
		bson.M{"_id": id, "createdBy": userId},
		update,
		opts,
	).Decode(&updatedImage)
	if err != nil {
		return nil, err
	}
	return &updatedImage, nil
}
