package service

import (
	"elek/api/pkg/data"
	"elek/api/pkg/model"
	"log"
	"time"

	"github.com/segmentio/ksuid"
	"golang.org/x/crypto/bcrypt"
)

type IdentityServiceInterface interface {
	setSvc(svc ServiceInterface)
	Create(identity, userID, password string) error
	FindByIdentity(identity string) (*model.Identity, error)
	Login(email, password string) (*model.Identity, error)
}

type IdentityService struct {
	data data.DataInterface
	svc  ServiceInterface
}

func NewIdentityService(data data.DataInterface) IdentityServiceInterface {
	return &IdentityService{
		data: data,
	}
}
func (s *IdentityService) setSvc(svc ServiceInterface) {
	s.svc = svc
}

func (s *IdentityService) Create(identity, userID, password string) error {
	hashedPassword, err := hashPassword(password)
	if err != nil {
		return err
	}
	identityModel := &model.Identity{
		ID:        ksuid.New().String(),
		Provider:  model.Email,
		Identity:  identity,
		User:      userID,
		Password:  hashedPassword,
		CreatedAt: time.Now(),
		UpdatedAt: time.Now(),
	}

	err = s.data.Identity().Create(identityModel)
	if err != nil {
		return err
	}

	// from := os.Getenv("MAILJET_DEFAULT_FROM_EMAIL")
	// fromName := os.Getenv("MAILJET_DEFAULT_FROM_NAME")

	// payload := map[string]interface{}{
	// 	"to":       identity,
	// 	"subject":  "Welcome to Elek",
	// 	"body":     "Thank you for registering with Elek! We're excited to have you on board. Here is your password: " + password,
	// 	"from":     from,
	// 	"fromName": fromName,
	// }

	// return s.publisher.Publish("sendEmail", payload)
	return nil
}

func (s *IdentityService) FindByIdentity(identity string) (*model.Identity, error) {
	return s.data.Identity().FindByIdentity(identity)
}

func (s *IdentityService) Login(email, password string) (*model.Identity, error) {
	identity, err := s.data.Identity().FindByIdentity(email)
	if err != nil {
		return nil, err
	}

	if identity == nil {
		return nil, nil
	}
	log.Printf("Identity found: %s", identity.Identity)
	log.Printf("Password check for identity: %s", identity.Identity)
	log.Println(password, identity.Password)

	if !checkPasswordHash(password, identity.Password) {
		return nil, nil
	}

	return identity, nil
}

func hashPassword(password string) (string, error) {
	bytes, err := bcrypt.GenerateFromPassword([]byte(password), 14)
	return string(bytes), err
}

func checkPasswordHash(password, hash string) bool {
	err := bcrypt.CompareHashAndPassword([]byte(hash), []byte(password))
	return err == nil
}
