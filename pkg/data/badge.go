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
	Create(ctx context.Context, badge *model.Badge) error
	GetByUser(ctx context.Context, userID string) ([]*model.UserBadgeResponse, error)
}

type BadgeRepository struct {
	collection *mongo.Collection
	database   mongo.Database
}

const (
	BADGE_COLLECTION_NAME = "badges"
	BADGE_FIELD_EXPIRESAT = "expiresAt"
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
				{Key: model.USER_FIELD_NAME, Value: 1},
			},
		}

		_, err := collection.Indexes().CreateOne(context.Background(), userIndex)
		if err != nil {
			panic(err)
		}

		ttlIndex := mongo.IndexModel{
			Keys: bson.D{
				{Key: BADGE_FIELD_EXPIRESAT, Value: 1},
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

func (r *BadgeRepository) Create(ctx context.Context, badge *model.Badge) error {
	if badge.ID == "" {
		badge.ID = ksuid.New().String()
	}
	badge.CreatedAt = time.Now()
	_, err := r.collection.InsertOne(ctx, badge)
	return err
}

func (r *BadgeRepository) GetByUser(ctx context.Context, userID string) ([]*model.UserBadgeResponse, error) {
	var badges []*model.UserBadgeResponse
	cursor, err := r.collection.Find(ctx, bson.M{model.USER_FIELD_NAME: userID})
	if err != nil {
		return nil, err
	}
	if err = cursor.All(ctx, &badges); err != nil {
		return nil, err
	}
	return badges, nil
}
