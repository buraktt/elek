package user

import (
	"elek/api/identity"
	"regexp"
)

type Service interface {
	Register(email, password string) error
	LoginWithEmail(email, password string) error
}

type service struct {
	userRepository     Repository
	identityService    identity.Service
}

func NewService(userRepository Repository, identityService identity.Service) Service {
	return &service{
		userRepository:     userRepository,
		identityService:    identityService,
	}
}

func (s *service) Register(email, password string) error {
	if !isEmailValid(email) {
		return &ErrInvalidEmail{}
	}

	existingIdentity, err := s.identityService.FindByIdentity(email)
	if err != nil {
		return err
	}

	if existingIdentity != nil {
		return nil // User already exists
	}

	userID, err := s.userRepository.Create(&User{IsActive: true})
	if err != nil {
		return err
	}

	return s.identityService.Create(email, userID, password)
}

func (s *service) LoginWithEmail(email, password string) error {
	identity, err := s.identityService.Login(email, password)
	if err != nil {
		return err
	}

	if identity == nil {
		return &ErrInvalidCredentials{}
	}

	return nil
}

func isEmailValid(email string) bool {
	emailRegex := regexp.MustCompile(`^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,4}$`)
	return emailRegex.MatchString(email)
}

type ErrInvalidEmail struct{}

func (e *ErrInvalidEmail) Error() string {
	return "invalid email"
}

type ErrInvalidCredentials struct{}

func (e *ErrInvalidCredentials) Error() string {
	return "invalid credentials"
}
