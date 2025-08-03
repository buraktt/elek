package identity
import "elek/api/pkg/model"


import (
	"context"
	"log"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
)

type IdentityRepository interface {
	Create(identity *model.Identity) error
	FindByIdentity(identity string) (*model.Identity, error)
}

type identityRepository struct {
	collection *mongo.Collection
}

func NewRepository(db *mongo.Database) IdentityRepository {
	return &identityRepository{
		collection: db.Collection("identities"),
	}
}

func (r *identityRepository) Create(identity *model.Identity) error {
	_, err := r.collection.InsertOne(context.Background(), identity)
	return err
}

func (r *identityRepository) FindByIdentity(identityValue string) (*model.Identity, error) {
	var identity model.Identity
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
