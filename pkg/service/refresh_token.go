package service

import (
	"crypto/rand"
	"elek/api/pkg/data"
	"elek/api/pkg/model"
	"encoding/hex"
)

type RefreshTokenServiceInterface interface {
	setSvc(svc ServiceInterface)
	Create(userID string) (string, error)
	Validate(token string) (string, error)
}

type RefreshTokenService struct {
	data data.DataInterface
	svc  ServiceInterface
}

func NewRefreshTokenService(data data.DataInterface) RefreshTokenServiceInterface {
	return &RefreshTokenService{
		data: data,
	}
}
func (s *RefreshTokenService) setSvc(svc ServiceInterface) {
	s.svc = svc
}

func (s *RefreshTokenService) Create(userID string) (string, error) {
	token, err := generateRandomToken()
	if err != nil {
		return "", err
	}

	refreshToken := &model.RefreshToken{
		Token:  token,
		UserID: userID,
	}

	err = s.data.RefreshToken().Create(refreshToken)
	if err != nil {
		return "", err
	}

	return token, nil
}

func (s *RefreshTokenService) Validate(token string) (string, error) {
	refreshToken, err := s.data.RefreshToken().FindByToken(token)
	if err != nil {
		return "", err
	}

	if refreshToken == nil {
		return "", &ErrInvalidRefreshToken{}
	}

	return refreshToken.UserID, nil
}

func generateRandomToken() (string, error) {
	bytes := make([]byte, 32)
	if _, err := rand.Read(bytes); err != nil {
		return "", err
	}
	return hex.EncodeToString(bytes), nil
}

type ErrInvalidRefreshToken struct{}

func (e *ErrInvalidRefreshToken) Error() string {
	return "invalid refresh token"
}
