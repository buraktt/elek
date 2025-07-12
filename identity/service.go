package identity

import (
	"time"

	"github.com/segmentio/ksuid"
)

type Service interface {
	Create(identity, userID, password string) error
	FindByIdentity(identity string) (*Identity, error)
}

type service struct {
	repository Repository
}

func NewService(repository Repository) Service {
	return &service{
		repository: repository,
	}
}

func (s *service) Create(identity, userID, password string) error {
	identityModel := &Identity{
		ID:        ksuid.New().String(),
		Provider:  Email,
		Identity:  identity,
		User:      userID,
		Password:  password, // In a real app, hash this!
		CreatedAt: time.Now(),
		UpdatedAt: time.Now(),
	}
	return s.repository.Create(identityModel)
}

func (s *service) FindByIdentity(identity string) (*Identity, error) {
	return s.repository.FindByIdentity(identity)
}
