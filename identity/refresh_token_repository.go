package identity


import (
	"context"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type RefreshTokenRepository interface {
	Create(token *RefreshToken) error
	FindByToken(token string) (*RefreshToken, error)
}

type refreshTokenRepository struct {
	collection *mongo.Collection
}

func NewRefreshTokenRepository(db *mongo.Database) RefreshTokenRepository {
	collection := db.Collection("refresh_tokens")
	ensureIndexes(collection)
	return &refreshTokenRepository{
		collection: collection,
	}
}

func (r *refreshTokenRepository) Create(token *RefreshToken) error {
	token.ID = ksuid.New().String()
	token.CreatedAt = time.Now()
	_, err := r.collection.InsertOne(context.Background(), token)
	return err
}

func (r *refreshTokenRepository) FindByToken(token string) (*RefreshToken, error) {
	var refreshToken RefreshToken
	err := r.collection.FindOne(context.Background(), bson.M{"token": token}).Decode(&refreshToken)
	if err != nil {
		if err == mongo.ErrNoDocuments {
			return nil, nil
		}
		return nil, err
	}
	return &refreshToken, nil
}

func ensureIndexes(collection *mongo.Collection) {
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
}
