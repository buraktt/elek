package service

import (
	"context"
	"elek/api/pkg/data"
	"elek/api/pkg/model"
	"log"
	"os"
	"time"

	"github.com/segmentio/ksuid"
	"golang.org/x/crypto/bcrypt"
	"google.golang.org/api/idtoken"
)

type IdentityServiceInterface interface {
	SetSvc(svc ServiceInterface)
	Create(ctx context.Context, identity, userID, password string) error
	FindByIdentity(ctx context.Context, identity string) (*model.Identity, error)
	Login(ctx context.Context, email, password string) (*model.Identity, error)
	LoginWithGoogle(ctx context.Context, idToken string) (*model.Identity, error)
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
func (s *IdentityService) SetSvc(svc ServiceInterface) {
	s.svc = svc
}

func (s *IdentityService) Create(ctx context.Context, identity, userID, password string) error {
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

	err = s.data.Identity().Create(ctx, identityModel)
	if err != nil {
		return err
	}

	// from := os.Getenv("MAILJET_DEFAULT_FROM_EMAIL")
	// fromName := os.Getenv("MAILJET_DEFAULT_FROM_NAME")

	// payload := map[string]any{
	// 	"to":       identity,
	// 	"subject":  "Welcome to Elek",
	// 	"body":     "Thank you for registering with Elek! We're excited to have you on board. Here is your password: " + password,
	// 	"from":     from,
	// 	"fromName": fromName,
	// }

	// return s.publisher.Publish("sendEmail", payload)
	return nil
}

func (s *IdentityService) FindByIdentity(ctx context.Context, identity string) (*model.Identity, error) {
	return s.data.Identity().FindByIdentity(ctx, identity)
}

func (s *IdentityService) Login(ctx context.Context, email, password string) (*model.Identity, error) {
	identity, err := s.data.Identity().FindByIdentity(ctx, email)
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

func (s *IdentityService) LoginWithGoogle(ctx context.Context, idToken string) (*model.Identity, error) {
	// Verify the ID token with Google
	payload, err := idtoken.Validate(ctx, idToken, os.Getenv("GOOGLE_CLIENT_ID"))
	if err != nil {
		return nil, err
	}

	// Use the sub (subject) as the identity
	googleID := payload.Subject

	// Find existing identity
	identity, err := s.data.Identity().FindByIdentity(ctx, googleID)
	if err != nil {
		return nil, err
	}

	if identity != nil {
		return identity, nil
	}

	// Extract user information from claims
	name := ""
	if n, ok := payload.Claims["name"].(string); ok {
		name = n
	}

	// If not found, create new user and identity
	userID, err := s.data.User().Create(ctx, &model.User{
		IsActive:              true,
		RegistrationCompleted: false,
		SetupCompleted:        false,
		Name:                  name,
	})
	if err != nil {
		return nil, err
	}

	// Create identity with Google provider
	identityModel := &model.Identity{
		ID:        ksuid.New().String(),
		Provider:  model.Google,
		Identity:  googleID,
		User:      userID,
		Password:  "", // No password for Google
		Data:      payload.Claims,
		CreatedAt: time.Now(),
		UpdatedAt: time.Now(),
	}
	err = s.data.Identity().Create(ctx, identityModel)
	if err != nil {
		return nil, err
	}

	// Return the newly created identity
	return s.data.Identity().FindByIdentity(ctx, googleID)
}

func hashPassword(password string) (string, error) {
	bytes, err := bcrypt.GenerateFromPassword([]byte(password), 14)
	return string(bytes), err
}

func checkPasswordHash(password, hash string) bool {
	err := bcrypt.CompareHashAndPassword([]byte(hash), []byte(password))
	return err == nil
}
