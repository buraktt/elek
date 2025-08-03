package identity


import (
	"crypto/rand"
	"encoding/hex"
)

type RefreshTokenService interface {
	Create(userID string) (string, error)
	Validate(token string) (string, error)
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

func (s *refreshTokenService) Validate(token string) (string, error) {
	refreshToken, err := s.repository.FindByToken(token)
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
