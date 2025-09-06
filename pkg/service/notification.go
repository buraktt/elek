package service

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"strings"

	firebase "firebase.google.com/go/v4"
	"firebase.google.com/go/v4/messaging"
	"google.golang.org/api/option"
)

type serviceAccountJSON struct {
	Type        string `json:"type"`
	ProjectID   string `json:"project_id"`
	PrivateKey  string `json:"private_key"`
	ClientEmail string `json:"client_email"`
}

func validateServiceAccountJSON(data []byte) (*serviceAccountJSON, error) {
	var sa serviceAccountJSON
	if err := json.Unmarshal(data, &sa); err != nil {
		return nil, fmt.Errorf("invalid JSON format: %v", err)
	}

	if sa.Type != "service_account" {
		return nil, fmt.Errorf("invalid type: expected 'service_account', got '%s'", sa.Type)
	}

	if sa.ProjectID == "" {
		return nil, fmt.Errorf("missing project_id field")
	}

	if sa.PrivateKey == "" {
		return nil, fmt.Errorf("missing private_key field")
	}

	if sa.ClientEmail == "" {
		return nil, fmt.Errorf("missing client_email field")
	}

	log.Printf("Service account validation successful for project: %s", sa.ProjectID)
	return &sa, nil
}

type NotificationServiceInterface interface {
	SetSvc(svc ServiceInterface)
	SendChatNotification(ctx context.Context, chatID, senderID, messageContent string) error
}

type NotificationService struct {
	svc    ServiceInterface
	client *messaging.Client
}

func NewNotificationService(firebaseKey string) NotificationServiceInterface {
	if firebaseKey == "" {
		log.Println("Firebase service account key not provided, notifications will be disabled")
		return &NotificationService{}
	}

	// Decode base64 encoded service account key
	decodedKey, err := base64.StdEncoding.DecodeString(firebaseKey)
	if err != nil {
		log.Printf("Error decoding Firebase service account key: %v", err)
		log.Println("Notifications will be disabled. Please ensure FIREBASE_SERVICE_ACCOUNT_KEY is properly base64 encoded")
		return &NotificationService{}
	}

	// Validate service account JSON structure and extract project ID
	sa, err := validateServiceAccountJSON(decodedKey)
	if err != nil {
		log.Printf("Invalid service account JSON: %v", err)
		log.Println("Notifications will be disabled. Please check your service account JSON")
		return &NotificationService{}
	}

	ctx := context.Background()
	opt := option.WithCredentialsJSON(decodedKey)

	// Configure Firebase app with project ID from service account
	config := &firebase.Config{
		ProjectID: sa.ProjectID,
	}
	log.Printf("Using Firebase project ID from service account: %s", sa.ProjectID)

	// Check if environment variable is also set and warn if different
	if envProjectID := os.Getenv("FIREBASE_PROJECT_ID"); envProjectID != "" {
		if sa.ProjectID != envProjectID {
			log.Printf("Warning: FIREBASE_PROJECT_ID environment variable (%s) differs from service account project_id (%s). Using service account value.", envProjectID, sa.ProjectID)
		}
	}

	// Try to initialize Firebase app
	app, err := firebase.NewApp(ctx, config, opt)
	if err != nil {
		log.Printf("Error initializing Firebase app: %v", err)
		log.Println("Notifications will be disabled. Please check:")
		log.Println("1. FIREBASE_SERVICE_ACCOUNT_KEY contains valid service account JSON")
		log.Println("2. FIREBASE_PROJECT_ID matches the project_id in your service account JSON")
		log.Println("3. Your Firebase project exists and is accessible")
		return &NotificationService{}
	}

	client, err := app.Messaging(ctx)
	if err != nil {
		log.Printf("Error getting Firebase messaging client: %v", err)
		log.Println("Notifications will be disabled. Please ensure:")
		log.Println("1. Your Firebase project has FCM (Cloud Messaging) enabled")
		log.Println("2. Your service account has FCM permissions")
		log.Println("3. The project ID is correct")
		return &NotificationService{}
	}

	log.Println("Firebase notifications initialized successfully")
	return &NotificationService{
		client: client,
	}
}

func (s *NotificationService) SetSvc(svc ServiceInterface) {
	s.svc = svc
}

func (s *NotificationService) SendNotification(ctx context.Context, token, title, body string, data map[string]string) error {
	if s.client == nil {
		return nil // Firebase not configured
	}

	message := &messaging.Message{
		Token: token,
		Notification: &messaging.Notification{
			Title: title,
			Body:  body,
		},
		Data: data,
	}

	response, err := s.client.Send(ctx, message)
	if err != nil {
		log.Printf("Error sending notification: %v", err)
		return err
	}

	log.Printf("Successfully sent notification: %s", response)
	return nil
}

func (s *NotificationService) SendMulticastNotification(ctx context.Context, tokens []string, title, body string, data map[string]string) (*messaging.BatchResponse, error) {
	if s.client == nil {
		log.Println("Firebase client not configured - notifications are disabled")
		return nil, fmt.Errorf("firebase client not configured")
	}
	log.Printf("Sending multicast notification to %d tokens with title: %s, body: %s, data: %v", len(tokens), title, body, data)

	messages := make([]*messaging.Message, len(tokens))
	for i, token := range tokens {
		messages[i] = &messaging.Message{
			Token: token,
			Notification: &messaging.Notification{
				Title: title,
				Body:  body,
			},
			Data: data,
		}
	}

	response, err := s.client.SendEach(ctx, messages)
	if err != nil {
		log.Printf("Error sending multicast notification: %v", err)
		// Check for specific Firebase errors
		if strings.Contains(err.Error(), "404") {
			log.Println("Firebase 404 error - please check:")
			log.Println("1. FIREBASE_PROJECT_ID is set correctly")
			log.Println("2. FIREBASE_SERVICE_ACCOUNT_KEY contains valid service account JSON")
			log.Println("3. Firebase project has FCM enabled")
			log.Println("4. Service account has FCM permissions")
		}
		return nil, err
	}

	log.Printf("Successfully sent multicast notification: %d success, %d failure", response.SuccessCount, response.FailureCount)
	return response, nil
}

func (s *NotificationService) getProfileImageURL(ctx context.Context, profileImagePath string) (string, error) {
	// Extract image ID from path (format: user/{userId}/{imageId}.jpg)
	parts := strings.Split(profileImagePath, "/")
	if len(parts) < 3 {
		return "", fmt.Errorf("invalid profile image path format")
	}
	imageID := strings.TrimSuffix(parts[2], ".jpg")

	// Get image record
	image, err := s.svc.Image().GetImage(ctx, imageID)
	if err != nil {
		return "", err
	}
	if image == nil {
		return "", fmt.Errorf("image not found")
	}

	// Use thumbnail if available, otherwise use original
	imagePath := profileImagePath
	if image.ThumbnailPath != nil && *image.ThumbnailPath != "" {
		imagePath = *image.ThumbnailPath
	}

	return os.Getenv("S3_PUBLIC_URL") + "/" + imagePath, nil
}

func (s *NotificationService) SendChatNotification(ctx context.Context, chatID, senderID, messageContent string) error {
	if s.client == nil {
		log.Println("Firebase client not configured - skipping chat notification")
		return nil // Don't return error, just skip notifications
	}

	// Get chat participants
	chat, err := s.svc.Chat().GetChat(ctx, chatID, senderID)
	if err != nil {
		return err
	}

	// Get sender info
	sender, err := s.svc.User().GetUserByID(ctx, senderID)
	if err != nil {
		return err
	}

	// Send to all participants except sender
	for _, participant := range chat.Participants {
		if participant.UserID == senderID {
			continue
		}

		// Get user's device tokens
		tokens, err := s.svc.DeviceToken().GetUserTokens(ctx, participant.UserID)
		if err != nil {
			continue
		}

		if len(tokens) == 0 {
			continue
		}

		tokenStrings := make([]string, len(tokens))
		for i, token := range tokens {
			tokenStrings[i] = token.Token
		}

		// Send notification
		title := sender.Name
		body := messageContent

		// Prepare profile image URL if safe
		senderProfileImage := ""
		if sender.IsProfileImageSafe && sender.ProfileImage != "" {
			// Try to get thumbnail for profile image
			profileImageURL, err := s.getProfileImageURL(ctx, sender.ProfileImage)
			if err != nil {
				log.Printf("Error getting profile image URL for user %s: %v", senderID, err)
				// Fallback to original image
				profileImageURL = os.Getenv("S3_PUBLIC_URL") + "/" + sender.ProfileImage
			}
			senderProfileImage = profileImageURL
		}

		data := map[string]string{
			"chatId":             chatID,
			"type":               "chat_message",
			"senderProfileImage": senderProfileImage,
		}

		log.Printf("Sending chat notification to user %s: title=%q, body=%q, data=%v, tokens=%v", participant.UserID, title, body, data, tokenStrings)

		response, err := s.SendMulticastNotification(ctx, tokenStrings, title, body, data)
		if err != nil {
			continue
		}

		// Handle invalid tokens
		for i, result := range response.Responses {
			if result.Error != nil && (result.Error.Error() == "INVALID_ARGUMENT" || result.Error.Error() == "UNREGISTERED") {
				// Delete invalid token
				err := s.svc.DeviceToken().UnregisterDevice(ctx, tokens[i].User, tokens[i].Device)
				if err != nil {
					// Log error
				}
			}
		}
	}

	return nil
}
