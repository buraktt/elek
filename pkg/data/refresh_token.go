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

type RefreshTokenRepositoryInterface interface {
	Create(token *model.RefreshToken) error
	FindByToken(token string) (*model.RefreshToken, error)
}

type RefreshTokenRepository struct {
	collection *mongo.Collection
	database   mongo.Database
}

const (
	REFRESH_TOKEN_COLLECTION_NAME = "refresh_tokens"
)

var (
	refreshTokenRepositoryInstance *RefreshTokenRepository
	refreshTokenRepositoryOnce     sync.Once
)

func NewRefreshTokenRepository(db mongo.Database) RefreshTokenRepositoryInterface {
	refreshTokenRepositoryOnce.Do(func() {
		collection := db.Collection(REFRESH_TOKEN_COLLECTION_NAME)
		indexes := []mongo.IndexModel{
			// {
			// 	Keys:    bson.D{{Key: "createdAt", Value: 1}},
			// 	Options: options.Index().SetExpireAfterSeconds(86400),
			// },
			{
				Keys:    bson.D{{Key: "token", Value: 1}, {Key: "user", Value: 1}},
				Options: options.Index().SetUnique(true),
			},
		}

		_, err := collection.Indexes().CreateMany(context.Background(), indexes)
		if err != nil {
			panic(err)
		}

		refreshTokenRepositoryInstance = &RefreshTokenRepository{
			database:   db,
			collection: collection,
		}
	})

	return refreshTokenRepositoryInstance
}

func (r *RefreshTokenRepository) Create(token *model.RefreshToken) error {
	token.ID = ksuid.New().String()
	token.CreatedAt = time.Now()
	_, err := r.collection.InsertOne(context.Background(), token)
	return err
}

func (r *RefreshTokenRepository) FindByToken(token string) (*model.RefreshToken, error) {
	var refreshToken model.RefreshToken
	err := r.collection.FindOne(context.Background(), bson.M{"token": token}).Decode(&refreshToken)
	if err != nil {
		if err == mongo.ErrNoDocuments {
			return nil, nil
		}
		return nil, err
	}
	return &refreshToken, nil
}
