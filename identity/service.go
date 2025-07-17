package identity

import (
	"elek/api/queue"
	"encoding/json"
	"log"
	"os"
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
	publisher  *queue.Publisher
}

func NewService(repository Repository, publisher *queue.Publisher) Service {
	return &service{
		repository: repository,
		publisher:  publisher,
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

	err = s.repository.Create(identityModel)
	if err != nil {
		return err
	}

	from := os.Getenv("MAILJET_DEFAULT_FROM_EMAIL")
	fromName := os.Getenv("MAILJET_DEFAULT_FROM_NAME")

	message := map[string]string{
		"task":     "sendEmail",
		"to":       identity,
		"subject":  "Welcome to Elek",
		"body":     "Thank you for registering with Elek! We're excited to have you on board. Here is your password: " + password,
		"from":     from,
		"fromName": fromName,
	}

	messageBytes, err := json.Marshal(message)
	if err != nil {
		return err
	}

	return s.publisher.Publish(string(messageBytes))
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
