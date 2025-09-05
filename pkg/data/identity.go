package data

import (
	"context"
	"elek/api/pkg/model"
	"log"
	"sync"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type IdentityRepositoryInterface interface {
	Create(ctx context.Context, identity *model.Identity) error
	FindByIdentity(ctx context.Context, identity string) (*model.Identity, error)
}

type IdentityRepository struct {
	collection *mongo.Collection
	database   mongo.Database
}

const (
	IDENTITY_COLLECTION_NAME = "identities"
)

var (
	identityRepositoryInstance *IdentityRepository
	identityRepositoryOnce     sync.Once
)

func NewIdentityRepository(db mongo.Database) IdentityRepositoryInterface {
	identityRepositoryOnce.Do(func() {
		collection := db.Collection(IDENTITY_COLLECTION_NAME)
		index := mongo.IndexModel{
			Keys:    bson.D{{Key: "identity", Value: 1}},
			Options: options.Index().SetUnique(true),
		}
		_, err := collection.Indexes().CreateOne(context.Background(), index)
		if err != nil {
			panic(err)
		}
		identityRepositoryInstance = &IdentityRepository{
			database:   db,
			collection: collection,
		}
	})

	return identityRepositoryInstance
}

func (r *IdentityRepository) Create(ctx context.Context, identity *model.Identity) error {
	if identity.ID == "" {
		identity.ID = ksuid.New().String()
	}
	if identity.CreatedAt.IsZero() {
		identity.CreatedAt = time.Now()
	}
	identity.UpdatedAt = time.Now()
	_, err := r.collection.InsertOne(ctx, identity)
	return err
}

func (r *IdentityRepository) FindByIdentity(ctx context.Context, identityValue string) (*model.Identity, error) {
	var identity model.Identity
	log.Printf("Searching for identity: %s", identityValue)
	err := r.collection.FindOne(ctx, bson.M{"identity": identityValue}).Decode(&identity)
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
