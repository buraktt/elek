package user

import (
	"elek/api/identity"
	"regexp"
)

type Service interface {
	Register(email string) error
	LoginWithEmail(email, password string) (string, string, error)
	RefreshAccessToken(refreshToken string) (string, error)
	GetMe(id string) (*User, error)
}

type service struct {
	userRepository      Repository
	identityService     identity.Service
	refreshTokenService identity.RefreshTokenService
}

func NewService(userRepository Repository, identityService identity.Service, refreshTokenService identity.RefreshTokenService) Service {
	return &service{
		userRepository:      userRepository,
		identityService:     identityService,
		refreshTokenService: refreshTokenService,
	}
}

func (s *service) Register(email string) error {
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

	return s.identityService.Create(email, userID, "123456")
}

func (s *service) LoginWithEmail(email, password string) (string, string, error) {
	identityResult, err := s.identityService.Login(email, password)
	if err != nil {
		return "", "", err
	}

	if identityResult == nil {
		return "", "", &ErrInvalidCredentials{}
	}

	accessToken, err := identity.GenerateAccessToken(identityResult.User)
	if err != nil {
		return "", "", err
	}

	refreshToken, err := s.refreshTokenService.Create(identityResult.User)
	if err != nil {
		return "", "", err
	}

	return accessToken, refreshToken, nil
}

func (s *service) RefreshAccessToken(refreshToken string) (string, error) {
	userID, err := s.refreshTokenService.Validate(refreshToken)
	if err != nil {
		return "", err
	}

	return identity.GenerateAccessToken(userID)
}

func (s *service) GetMe(id string) (*User, error) {
	return s.userRepository.FindByID(id)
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
