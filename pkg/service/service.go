package service

import (
	"os"
	"sync"

	"go.mongodb.org/mongo-driver/mongo"
)

type ServiceInterface interface {
	Qdrant() QdrantServiceInterface
}

type Service struct {
	qdrant QdrantServiceInterface
}

var serviceInstance *Service
var serviceOnce = &sync.Once{}

func New(db *mongo.Database) ServiceInterface {
	serviceOnce.Do(func() {
		serviceInstance = &Service{
			qdrant: NewQdrantService(os.Getenv("QDRANT_HOSTNAME"), os.Getenv("QDRANT_TLS_ENABLED"), os.Getenv("QDRANT_API_KEY")),
		}

		serviceInstance.qdrant.setSvc(serviceInstance)
	})

	return serviceInstance
}

func (s *Service) Qdrant() QdrantServiceInterface {
	return s.qdrant
}
