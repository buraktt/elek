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

type BadgeRepositoryInterface interface {
	Create(badge *model.Badge) error
	GetByUser(userID string) ([]*model.Badge, error)
	HasBadges(userID string, mustHave, mustNotHave []string) (bool, error)
}

type BadgeRepository struct {
	collection *mongo.Collection
	database   mongo.Database
}

const (
	BADGE_COLLECTION_NAME = "badges"
)

var (
	badgeRepositoryInstance *BadgeRepository
	badgeRepositoryOnce     sync.Once
)

func NewBadgeRepository(db mongo.Database) BadgeRepositoryInterface {
	badgeRepositoryOnce.Do(func() {
		collection := db.Collection(BADGE_COLLECTION_NAME)

		userIndex := mongo.IndexModel{
			Keys: bson.D{
				{Key: "user", Value: 1},
			},
		}

		_, err := collection.Indexes().CreateOne(context.Background(), userIndex)
		if err != nil {
			panic(err)
		}

		ttlIndex := mongo.IndexModel{
			Keys: bson.D{
				{Key: "expiresAt", Value: 1},
			},
			Options: options.Index().SetExpireAfterSeconds(0).SetSparse(true),
		}
		_, err = collection.Indexes().CreateOne(context.Background(), ttlIndex)
		if err != nil {
			panic(err)
		}

		badgeRepositoryInstance = &BadgeRepository{
			database:   db,
			collection: collection,
		}
	})

	return badgeRepositoryInstance
}

func (r *BadgeRepository) Create(badge *model.Badge) error {
	if badge.ID == "" {
		badge.ID = ksuid.New().String()
	}
	badge.CreatedAt = time.Now()
	_, err := r.collection.InsertOne(context.Background(), badge)
	return err
}

func (r *BadgeRepository) GetByUser(userID string) ([]*model.Badge, error) {
	var badges []*model.Badge
	cursor, err := r.collection.Find(context.Background(), bson.M{"user": userID})
	if err != nil {
		return nil, err
	}
	if err = cursor.All(context.Background(), &badges); err != nil {
		return nil, err
	}
	return badges, nil
}

func (r *BadgeRepository) HasBadges(userID string, mustHave, mustNotHave []string) (bool, error) {
	// If there are badges that the user must have
	if len(mustHave) > 0 {
		// Check if the user has any of the required badges
		query := bson.M{
			"user": userID,
			"badge": bson.M{
				"$in": mustHave,
			},
		}
		count, err := r.collection.CountDocuments(context.Background(), query)
		if err != nil {
			return false, err
		}
		if count == 0 {
			return false, nil
		}
	}

	// If there are badges that the user must not have
	if len(mustNotHave) > 0 {
		// Check if the user has any of the forbidden badges
		query := bson.M{
			"user": userID,
			"badge": bson.M{
				"$in": mustNotHave,
			},
		}
		count, err := r.collection.CountDocuments(context.Background(), query)
		if err != nil {
			return false, err
		}
		if count > 0 {
			return false, nil
		}
	}

	return true, nil
}
