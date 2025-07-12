package identity

import (
	"log"
	"time"

	"github.com/segmentio/ksuid"
)

type Service interface {
	Create(identity, userID, password string) error
	FindByIdentity(identity string) (*Identity, error)
	Login(email, password string) (*Identity, error)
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
	hashedPassword, err := HashPassword(password)
	if err != nil {
		return err
	}
	identityModel := &Identity{
		ID:        ksuid.New().String(),
		Provider:  Email,
		Identity:  identity,
		User:      userID,
		Password:  hashedPassword,
		CreatedAt: time.Now(),
		UpdatedAt: time.Now(),
	}
	return s.repository.Create(identityModel)
}

func (s *service) FindByIdentity(identity string) (*Identity, error) {
	return s.repository.FindByIdentity(identity)
}

func (s *service) Login(email, password string) (*Identity, error) {
	identity, err := s.repository.FindByIdentity(email)
	if err != nil {
		return nil, err
	}

	if identity == nil {
		return nil, nil
	}
	log.Printf("Identity found: %s", identity.Identity)
	log.Printf("Password check for identity: %s", identity.Identity)
	log.Println(password, identity.Password)

	if !CheckPasswordHash(password, identity.Password) {
		return nil, nil
	}

	return identity, nil
}
