package service

import (
	"os"
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestNotificationService_SendChatNotification(t *testing.T) {
	// This test would require mocking the entire service stack
	// For now, we'll skip the full integration test
	t.Skip("Requires full service mocking")
}

func TestNotificationService_NewNotificationService(t *testing.T) {
	// Test with empty firebase key
	svc := NewNotificationService("")
	assert.NotNil(t, svc)
}

func TestNotificationService_NewNotificationService_InvalidBase64(t *testing.T) {
	// Test with invalid base64
	svc := NewNotificationService("invalid-base64!")
	assert.NotNil(t, svc)
	// Should return a service with nil client due to decoding error
}

func TestNotificationService_NewNotificationService_WithProjectID(t *testing.T) {
	// Test with FIREBASE_PROJECT_ID environment variable set
	originalValue := os.Getenv("FIREBASE_PROJECT_ID")
	defer os.Setenv("FIREBASE_PROJECT_ID", originalValue)

	os.Setenv("FIREBASE_PROJECT_ID", "test-project-id")

	// Test with empty firebase key but project ID set
	svc := NewNotificationService("")
	assert.NotNil(t, svc)
}

func TestValidateServiceAccountJSON(t *testing.T) {
	// Test valid service account JSON
	validJSON := `{
		"type": "service_account",
		"project_id": "test-project",
		"private_key": "-----BEGIN PRIVATE KEY-----\ntest\n-----END PRIVATE KEY-----\n",
		"client_email": "test@test-project.iam.gserviceaccount.com"
	}`

	sa, err := validateServiceAccountJSON([]byte(validJSON))
	assert.NoError(t, err)
	assert.NotNil(t, sa)
	assert.Equal(t, "test-project", sa.ProjectID)

	// Test invalid JSON
	_, err = validateServiceAccountJSON([]byte("invalid json"))
	assert.Error(t, err)

	// Test missing required fields
	invalidJSON := `{"type": "service_account"}`
	_, err = validateServiceAccountJSON([]byte(invalidJSON))
	assert.Error(t, err)
}
