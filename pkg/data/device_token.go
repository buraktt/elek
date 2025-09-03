package data

import (
	"context"
	"elek/api/pkg/model"
	"fmt"
	"log"
	"sync"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type DeviceTokenRepositoryInterface interface {
	Upsert(ctx context.Context, user, device, token, platform string) error
	FindByUser(ctx context.Context, user string) ([]*model.DeviceToken, error)
	FindByUserAndDevice(ctx context.Context, user, device string) (*model.DeviceToken, error)
	DeleteByUserAndDevice(ctx context.Context, user, device string) error
	DeleteByUser(ctx context.Context, user string) error
}

type DeviceTokenRepository struct {
	collection *mongo.Collection
	database   mongo.Database
}

const (
	DEVICE_TOKEN_COLLECTION_NAME = "device_tokens"
)

var (
	deviceTokenRepositoryInstance *DeviceTokenRepository
	deviceTokenRepositoryOnce     sync.Once
)

func NewDeviceTokenRepository(db mongo.Database) DeviceTokenRepositoryInterface {
	deviceTokenRepositoryOnce.Do(func() {
		collection := db.Collection(DEVICE_TOKEN_COLLECTION_NAME)

		// Drop old index on userId if it exists
		_, err := collection.Indexes().DropOne(context.Background(), "userId_1")
		if err != nil {
			// Index might not exist, which is fine
			log.Printf("Note: Could not drop old userId index: %v", err)
		}

		// Create new compound index on (user, device)
		userDeviceIndex := mongo.IndexModel{
			Keys: bson.D{
				{Key: "user", Value: 1},
				{Key: "device", Value: 1},
			},
			Options: options.Index().SetUnique(true).SetName("user_device_unique"),
		}

		_, err = collection.Indexes().CreateOne(context.Background(), userDeviceIndex)
		if err != nil {

			panic(fmt.Sprintf("Failed to create user_device index: %v", err))

		}

		deviceTokenRepositoryInstance = &DeviceTokenRepository{
			collection: collection,
			database:   db,
		}
	})

	return deviceTokenRepositoryInstance
}

func (r *DeviceTokenRepository) Upsert(ctx context.Context, user, device, token, platform string) error {
	filter := bson.M{"user": user, "device": device}
	update := bson.M{
		"$set": bson.M{
			"user":      user,
			"device":    device,
			"token":     token,
			"platform":  platform,
			"updatedAt": time.Now(),
		},
		"$setOnInsert": bson.M{
			"_id":       ksuid.New().String(),
			"createdAt": time.Now(),
		},
	}
	opts := options.Update().SetUpsert(true)

	_, err := r.collection.UpdateOne(ctx, filter, update, opts)
	return err
}

func (r *DeviceTokenRepository) FindByUser(ctx context.Context, user string) ([]*model.DeviceToken, error) {
	cursor, err := r.collection.Find(ctx, bson.M{"user": user})
	if err != nil {
		return nil, err
	}
	defer cursor.Close(ctx)

	var deviceTokens []*model.DeviceToken
	if err = cursor.All(ctx, &deviceTokens); err != nil {
		return nil, err
	}
	return deviceTokens, nil
}

func (r *DeviceTokenRepository) FindByUserAndDevice(ctx context.Context, user, device string) (*model.DeviceToken, error) {
	var deviceToken model.DeviceToken
	err := r.collection.FindOne(ctx, bson.M{"user": user, "device": device}).Decode(&deviceToken)
	if err != nil {
		return nil, err
	}
	return &deviceToken, nil
}

func (r *DeviceTokenRepository) DeleteByUserAndDevice(ctx context.Context, user, device string) error {
	_, err := r.collection.DeleteOne(ctx, bson.M{"user": user, "device": device})
	return err
}

func (r *DeviceTokenRepository) DeleteByUser(ctx context.Context, user string) error {
	_, err := r.collection.DeleteMany(ctx, bson.M{"user": user})
	return err
}
