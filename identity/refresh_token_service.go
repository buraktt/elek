package identity

import (
	"crypto/rand"
	"encoding/hex"
)

type RefreshTokenService interface {
	Create(userID string) (string, error)
}

type refreshTokenService struct {
	repository RefreshTokenRepository
}

func NewRefreshTokenService(repository RefreshTokenRepository) RefreshTokenService {
	return &refreshTokenService{
		repository: repository,
	}
}

func (s *refreshTokenService) Create(userID string) (string, error) {
	token, err := generateRandomToken()
	if err != nil {
		return "", err
	}

	refreshToken := &RefreshToken{
		Token:  token,
		UserID: userID,
	}

	err = s.repository.Create(refreshToken)
	if err != nil {
		return "", err
	}

	return token, nil
}

func generateRandomToken() (string, error) {
	bytes := make([]byte, 32)
	if _, err := rand.Read(bytes); err != nil {
		return "", err
	}
	return hex.EncodeToString(bytes), nil
}
