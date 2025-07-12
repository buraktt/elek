package identity

import (
	"context"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
)

type Repository interface {
	Create(identity *Identity) error
	FindByIdentity(identity string) (*Identity, error)
}

type repository struct {
	collection *mongo.Collection
}

func NewRepository(db *mongo.Database) Repository {
	return &repository{
		collection: db.Collection("identities"),
	}
}

func (r *repository) Create(identity *Identity) error {
	_, err := r.collection.InsertOne(context.Background(), identity)
	return err
}

func (r *repository) FindByIdentity(identityValue string) (*Identity, error) {
	var identity Identity
	err := r.collection.FindOne(context.Background(), bson.M{"identity": identityValue}).Decode(&identity)
	if err != nil {
		if err == mongo.ErrNoDocuments {
			return nil, nil
		}
		return nil, err
	}
	return &identity, nil
}
