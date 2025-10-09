package notification

import (
	"context"
	"fmt"
	"log"

	firebase "firebase.google.com/go/v4"
	"firebase.google.com/go/v4/messaging"
	"google.golang.org/api/option"
)

type MessagingClient interface {
	Send(ctx context.Context, message *messaging.Message) (string, error)
	SendEach(ctx context.Context, messages []*messaging.Message) (*messaging.BatchResponse, error)
}

type NotificationService struct {
	client MessagingClient
}

func NewNotificationService(ctx context.Context, serviceAccountKey string) (*NotificationService, error) {
	opt := option.WithCredentialsJSON([]byte(serviceAccountKey))
	app, err := firebase.NewApp(ctx, nil, opt)
	if err != nil {
		return nil, fmt.Errorf("error initializing firebase app: %v", err)
	}

	client, err := app.Messaging(ctx)
	if err != nil {
		return nil, fmt.Errorf("error getting messaging client: %v", err)
	}

	return &NotificationService{
		client: client,
	}, nil
}

func (n *NotificationService) SendNotification(ctx context.Context, token, title, body string, data map[string]string) error {
	message := &messaging.Message{
		Token: token,
		Notification: &messaging.Notification{
			Title: title,
			Body:  body,
		},
		Data: data,
	}

	response, err := n.client.Send(ctx, message)
	if err != nil {
		log.Printf("Error sending notification: %v", err)
		return err
	}

	log.Printf("Successfully sent notification: %s", response)
	return nil
}

func (n *NotificationService) SendMulticastNotification(ctx context.Context, tokens []string, title, body string, data map[string]string) (*messaging.BatchResponse, error) {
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

	response, err := n.client.SendEach(ctx, messages)
	if err != nil {
		log.Printf("Error sending multicast notification: %v", err)
		return nil, err
	}

	log.Printf("Successfully sent multicast notification: %d success, %d failure", response.SuccessCount, response.FailureCount)
	return response, nil
}
