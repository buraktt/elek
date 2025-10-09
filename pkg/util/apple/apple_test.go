package apple

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/x509"
	"encoding/base64"
	"encoding/pem"
	"os"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/suite"
)

type AppleTestSuite struct {
	suite.Suite
	testPrivateKey    *ecdsa.PrivateKey
	testPrivateKeyB64 string
}

func (suite *AppleTestSuite) SetupTest() {
	// Generate a test ECDSA private key
	privateKey, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	suite.Require().NoError(err)
	suite.testPrivateKey = privateKey

	// Encode to PEM
	keyBytes, err := x509.MarshalPKCS8PrivateKey(privateKey)
	suite.Require().NoError(err)
	pemBlock := &pem.Block{
		Type:  "PRIVATE KEY",
		Bytes: keyBytes,
	}
	pemData := pem.EncodeToMemory(pemBlock)
	suite.testPrivateKeyB64 = base64.StdEncoding.EncodeToString(pemData)

	// Set environment variables
	os.Setenv("APPLE_LOGIN_KEY", suite.testPrivateKeyB64)
	os.Setenv("APPLE_LOGIN_KEY_ID", "test_key_id")
	os.Setenv("APPLE_TEAM_ID", "test_team_id")
	os.Setenv("APPLE_CLIENT_ID", "test_client_id")
}

func (suite *AppleTestSuite) TearDownTest() {
	os.Unsetenv("APPLE_LOGIN_KEY")
	os.Unsetenv("APPLE_LOGIN_KEY_ID")
	os.Unsetenv("APPLE_TEAM_ID")
	os.Unsetenv("APPLE_CLIENT_ID")
}

func (suite *AppleTestSuite) TestGenerateAppleClientSecret_MissingEnv() {
	// Test missing APPLE_LOGIN_KEY
	os.Unsetenv("APPLE_LOGIN_KEY")
	_, err := GenerateAppleClientSecret()
	assert.Error(suite.T(), err)
	assert.Contains(suite.T(), err.Error(), "APPLE_LOGIN_KEY not set")

	// Reset
	os.Setenv("APPLE_LOGIN_KEY", suite.testPrivateKeyB64)

	// Test missing APPLE_LOGIN_KEY_ID
	os.Unsetenv("APPLE_LOGIN_KEY_ID")
	_, err = GenerateAppleClientSecret()
	assert.Error(suite.T(), err)
	assert.Contains(suite.T(), err.Error(), "APPLE_LOGIN_KEY_ID not set")

	// Reset
	os.Setenv("APPLE_LOGIN_KEY_ID", "test_key_id")

	// Test missing APPLE_TEAM_ID
	os.Unsetenv("APPLE_TEAM_ID")
	_, err = GenerateAppleClientSecret()
	assert.Error(suite.T(), err)
	assert.Contains(suite.T(), err.Error(), "APPLE_TEAM_ID not set")

	// Reset
	os.Setenv("APPLE_TEAM_ID", "test_team_id")

	// Test missing APPLE_CLIENT_ID
	os.Unsetenv("APPLE_CLIENT_ID")
	_, err = GenerateAppleClientSecret()
	assert.Error(suite.T(), err)
	assert.Contains(suite.T(), err.Error(), "APPLE_CLIENT_ID not set")

	// Reset
	os.Setenv("APPLE_CLIENT_ID", "test_client_id")
}

func (suite *AppleTestSuite) TestGenerateAppleClientSecret_InvalidKey() {
	os.Setenv("APPLE_LOGIN_KEY", "invalid_base64")
	_, err := GenerateAppleClientSecret()
	assert.Error(suite.T(), err)
	assert.Contains(suite.T(), err.Error(), "failed to decode Apple private key")

	// Reset
	os.Setenv("APPLE_LOGIN_KEY", suite.testPrivateKeyB64)
}

func (suite *AppleTestSuite) TestGenerateAppleClientSecret_InvalidPEM() {
	// Set invalid PEM
	os.Setenv("APPLE_LOGIN_KEY", base64.StdEncoding.EncodeToString([]byte("invalid pem")))
	_, err := GenerateAppleClientSecret()
	assert.Error(suite.T(), err)
	assert.Contains(suite.T(), err.Error(), "failed to parse PEM block")

	// Reset
	os.Setenv("APPLE_LOGIN_KEY", suite.testPrivateKeyB64)
}

func (suite *AppleTestSuite) TestGenerateAppleClientSecret_InvalidPrivateKey() {
	// Create valid PEM with invalid PKCS8 content
	invalidKey := []byte("-----BEGIN PRIVATE KEY-----\naW52YWxpZA==\n-----END PRIVATE KEY-----")
	os.Setenv("APPLE_LOGIN_KEY", base64.StdEncoding.EncodeToString(invalidKey))
	_, err := GenerateAppleClientSecret()
	assert.Error(suite.T(), err)
	assert.Contains(suite.T(), err.Error(), "failed to parse private key")

	// Reset
	os.Setenv("APPLE_LOGIN_KEY", suite.testPrivateKeyB64)
}

func (suite *AppleTestSuite) TestGenerateAppleClientSecret_Success() {
	clientSecret, err := GenerateAppleClientSecret()
	assert.NoError(suite.T(), err)
	assert.NotEmpty(suite.T(), clientSecret)

	// The JWT should be valid for a short time
	// Since we can't easily verify the signature without the public key, just check it's a JWT
	parts := strings.Split(clientSecret, ".")
	assert.Len(suite.T(), parts, 3)
}

func TestApple(t *testing.T) {
	suite.Run(t, new(AppleTestSuite))
}
