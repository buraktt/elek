package identity


import (
	"encoding/base64"
	"fmt"
	"os"
	"time"

	"github.com/golang-jwt/jwt"
)

var accessTokenExpiresIn = time.Minute * 60 * 5

func GenerateAccessToken(userID string) (string, error) {
	privateKeyString := os.Getenv("JWT_PRIVATE_KEY")
	if privateKeyString == "" {
		panic("JWT_PRIVATE_KEY is not set")
	}

	privateKeyData, err := base64.StdEncoding.DecodeString(privateKeyString)
	if err != nil {
		return "", fmt.Errorf("failed to decode private key: %w", err)
	}

	privateKey, err := jwt.ParseRSAPrivateKeyFromPEM(privateKeyData)
	if err != nil {
		return "", fmt.Errorf("failed to parse private key: %w", err)
	}

	token := jwt.NewWithClaims(jwt.SigningMethodRS256, jwt.MapClaims{
		"sub": userID,
		"exp": time.Now().Add(accessTokenExpiresIn).Unix(),
	})

	return token.SignedString(privateKey)
}

func VerifyAccessToken(tokenString string) (string, error) {
	publicKeyString := os.Getenv("JWT_PUBLIC_KEY")
	if publicKeyString == "" {
		panic("JWT_PUBLIC_KEY is not set")
	}

	publicKeyData, err := base64.StdEncoding.DecodeString(publicKeyString)
	if err != nil {
		return "", fmt.Errorf("failed to decode public key: %w", err)
	}

	publicKey, err := jwt.ParseRSAPublicKeyFromPEM(publicKeyData)
	if err != nil {
		return "", fmt.Errorf("failed to parse public key: %w", err)
	}

	token, err := jwt.Parse(tokenString, func(token *jwt.Token) (interface{}, error) {
		if _, ok := token.Method.(*jwt.SigningMethodRSA); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
		}
		return publicKey, nil
	})

	if err != nil {
		return "", err
	}

	if claims, ok := token.Claims.(jwt.MapClaims); ok && token.Valid {
		return claims["sub"].(string), nil
	}

	return "", fmt.Errorf("invalid token")
}
