package image

import (
	"context"
	"time"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type ImageRepository interface {
	Create(image *Image) (*Image, error)
	FindByID(id string) (*Image, error)
	Update(userId, id string, isUploaded bool, uploadedAt *time.Time, thumbnailPath *string) (*Image, error)
}

type imageRepository struct {
	collection *mongo.Collection
}

func NewRepository(db *mongo.Database) ImageRepository {
	return &imageRepository{
		collection: db.Collection("images"),
	}
}

func (r *imageRepository) Create(image *Image) (*Image, error) {
	image.CreatedAt = time.Now()
	_, err := r.collection.InsertOne(context.Background(), image)
	if err != nil {
		return nil, err
	}
	return image, nil
}

func (r *imageRepository) FindByID(id string) (*Image, error) {
	var image Image
	err := r.collection.FindOne(context.Background(), bson.M{"_id": id}).Decode(&image)
	if err != nil {
		if err == mongo.ErrNoDocuments {
			return nil, nil
		}
		return nil, err
	}
	return &image, nil
}

func (r *imageRepository) Update(userId, id string, isUploaded bool, uploadedAt *time.Time, thumbnailPath *string) (*Image, error) {
	var updatedImage Image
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
		context.Background(),
		bson.M{"_id": id, "createdBy": userId},
		update,
		opts,
	).Decode(&updatedImage)
	if err != nil {
		return nil, err
	}
	return &updatedImage, nil
}
