package identity

import (
	"context"
	"log"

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
	log.Printf("Searching for identity: %s", identityValue)
	err := r.collection.FindOne(context.Background(), bson.M{"identity": identityValue}).Decode(&identity)
	if err != nil {
		if err == mongo.ErrNoDocuments {
			log.Println("Identity not found")
			return nil, nil
		}
		log.Printf("Error finding identity: %v", err)
		return nil, err
	}
	log.Printf("Identity found: %+v", identity)
	return &identity, nil
}
