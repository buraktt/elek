package jwtutil

import (
	"crypto/rand"
	"crypto/rsa"
	"crypto/x509"
	"encoding/base64"
	"encoding/pem"
	"os"
	"testing"

	"github.com/stretchr/testify/assert"
)

func generateTestKeys(t *testing.T) (privateKeyPEM, publicKeyPEM string) {
	privateKey, err := rsa.GenerateKey(rand.Reader, 2048)
	assert.NoError(t, err)

	privateKeyBytes := x509.MarshalPKCS1PrivateKey(privateKey)
	privateKeyPEM = string(pem.EncodeToMemory(&pem.Block{
		Type:  "RSA PRIVATE KEY",
		Bytes: privateKeyBytes,
	}))

	publicKeyBytes, err := x509.MarshalPKIXPublicKey(&privateKey.PublicKey)
	assert.NoError(t, err)
	publicKeyPEM = string(pem.EncodeToMemory(&pem.Block{
		Type:  "RSA PUBLIC KEY",
		Bytes: publicKeyBytes,
	}))

	return base64.StdEncoding.EncodeToString([]byte(privateKeyPEM)),
		base64.StdEncoding.EncodeToString([]byte(publicKeyPEM))
}

func TestGenerateAccessToken(t *testing.T) {
	privateKeyPEM, publicKeyPEM := generateTestKeys(t)

	os.Setenv("JWT_PRIVATE_KEY", privateKeyPEM)
	os.Setenv("JWT_PUBLIC_KEY", publicKeyPEM)
	defer os.Unsetenv("JWT_PRIVATE_KEY")
	defer os.Unsetenv("JWT_PUBLIC_KEY")

	token, err := GenerateAccessToken("user123")
	assert.NoError(t, err)
	assert.NotEmpty(t, token)
}

func TestVerifyAccessToken(t *testing.T) {
	privateKeyPEM, publicKeyPEM := generateTestKeys(t)

	os.Setenv("JWT_PRIVATE_KEY", privateKeyPEM)
	os.Setenv("JWT_PUBLIC_KEY", publicKeyPEM)
	defer os.Unsetenv("JWT_PRIVATE_KEY")
	defer os.Unsetenv("JWT_PUBLIC_KEY")

	token, err := GenerateAccessToken("user123")
	assert.NoError(t, err)

	userID, err := VerifyAccessToken(token)
	assert.NoError(t, err)
	assert.Equal(t, "user123", userID)
}

func TestGenerateAccessTokenMissingPrivateKey(t *testing.T) {
	os.Unsetenv("JWT_PRIVATE_KEY")

	assert.Panics(t, func() {
		GenerateAccessToken("user123")
	})
}

func TestVerifyAccessTokenMissingPublicKey(t *testing.T) {
	os.Unsetenv("JWT_PUBLIC_KEY")

	assert.Panics(t, func() {
		VerifyAccessToken("invalid")
	})
}
