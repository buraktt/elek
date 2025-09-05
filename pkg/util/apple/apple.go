package apple

import (
	"crypto/ecdsa"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/golang-jwt/jwt"
)

// RevokeAppleAuth revokes Apple authentication for a user using the refresh token
func RevokeAppleAuth(refreshToken string) error {
	log.Printf("Attempting to revoke Apple auth")

	// Generate client secret for Apple API
	clientSecret, err := GenerateAppleClientSecret()
	if err != nil {
		log.Printf("Failed to generate Apple client secret: %v", err)
		return fmt.Errorf("failed to generate client secret: %v", err)
	}

	err = CallAppleRevocationEndpoint(clientSecret, refreshToken, "refresh_token")
	if err != nil {
		log.Printf("Failed to revoke Apple auth: %v", err)
		return fmt.Errorf("failed to revoke Apple auth: %v", err)
	}

	log.Printf("Successfully revoked Apple auth")
	return nil
}

// GenerateAppleClientSecret generates a client secret for Apple API calls
func GenerateAppleClientSecret() (string, error) {
	appleKey := os.Getenv("APPLE_LOGIN_KEY")
	if appleKey == "" {
		return "", fmt.Errorf("APPLE_LOGIN_KEY not set")
	}

	appleKeyId := os.Getenv("APPLE_LOGIN_KEY_ID")
	if appleKeyId == "" {
		return "", fmt.Errorf("APPLE_LOGIN_KEY_ID not set")
	}

	appleTeamId := os.Getenv("APPLE_TEAM_ID")
	if appleTeamId == "" {
		return "", fmt.Errorf("APPLE_TEAM_ID not set")
	}

	appleClientId := os.Getenv("APPLE_CLIENT_ID")
	if appleClientId == "" {
		return "", fmt.Errorf("APPLE_CLIENT_ID not set")
	}

	// Decode the base64 encoded private key
	keyData, err := base64.StdEncoding.DecodeString(appleKey)
	if err != nil {
		return "", fmt.Errorf("failed to decode Apple private key: %v", err)
	}

	// Parse the private key
	block, _ := pem.Decode(keyData)
	if block == nil {
		return "", fmt.Errorf("failed to parse PEM block")
	}

	privateKey, err := x509.ParsePKCS8PrivateKey(block.Bytes)
	if err != nil {
		return "", fmt.Errorf("failed to parse private key: %v", err)
	}

	ecdsaPrivateKey, ok := privateKey.(*ecdsa.PrivateKey)
	if !ok {
		return "", fmt.Errorf("private key is not ECDSA")
	}

	// Create the JWT claims
	now := time.Now()
	claims := jwt.MapClaims{
		"iss": appleTeamId,
		"iat": now.Unix(),
		"exp": now.Add(5 * time.Minute).Unix(),
		"aud": "https://appleid.apple.com",
		"sub": appleClientId,
	}

	// Create the JWT
	token := jwt.NewWithClaims(jwt.SigningMethodES256, claims)
	token.Header["kid"] = appleKeyId

	// Sign the JWT
	clientSecret, err := token.SignedString(ecdsaPrivateKey)
	if err != nil {
		return "", fmt.Errorf("failed to sign JWT: %v", err)
	}

	return clientSecret, nil
}

// CallAppleRevocationEndpoint calls Apple's revocation endpoint
func CallAppleRevocationEndpoint(clientSecret, token, tokenTypeHint string) error {
	appleClientId := os.Getenv("APPLE_CLIENT_ID")

	data := url.Values{}
	data.Set("client_id", appleClientId)
	data.Set("client_secret", clientSecret)
	data.Set("token", token)
	data.Set("token_type_hint", tokenTypeHint)

	req, err := http.NewRequest("POST", "https://appleid.apple.com/auth/revoke", strings.NewReader(data.Encode()))
	if err != nil {
		return fmt.Errorf("failed to create request: %v", err)
	}

	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("failed to call Apple revocation endpoint: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return fmt.Errorf("apple revocation failed with status %d: %s", resp.StatusCode, string(body))
	}
	body, _ := io.ReadAll(resp.Body)
	log.Printf("Apple revocation response: %s", string(body))

	log.Println("Successfully revoked Apple auth")
	return nil
}

// ExchangeAppleAuthorizationCode exchanges Apple's authorization code for access and refresh tokens
func ExchangeAppleAuthorizationCode(clientSecret, authorizationCode string) (map[string]interface{}, error) {
	appleClientId := os.Getenv("APPLE_CLIENT_ID")

	data := url.Values{}
	data.Set("client_id", appleClientId)
	data.Set("client_secret", clientSecret)
	data.Set("code", authorizationCode)
	data.Set("grant_type", "authorization_code")

	req, err := http.NewRequest("POST", "https://appleid.apple.com/auth/token", strings.NewReader(data.Encode()))
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %v", err)
	}

	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("failed to call Apple token endpoint: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("apple token exchange failed with status %d: %s", resp.StatusCode, string(body))
	}

	var result map[string]interface{}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, fmt.Errorf("failed to decode response: %v", err)
	}

	return result, nil
}
