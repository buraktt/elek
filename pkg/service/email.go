package service

import (
	"context"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/sesv2"
	"github.com/aws/aws-sdk-go-v2/service/sesv2/types"
)

type EmailServiceInterface interface {
	setSvc(svc ServiceInterface)
	Send(to, subject, body, from, fromName string) error
}

type EmailService struct {
	svc    ServiceInterface
	client *sesv2.Client
}

func NewEmailService(region string) EmailServiceInterface {
	cfg, err := config.LoadDefaultConfig(context.TODO(), config.WithRegion(region))
	if err != nil {
		return nil
	}

	return &EmailService{
		client: sesv2.NewFromConfig(cfg),
	}

}
func (s *EmailService) setSvc(svc ServiceInterface) {
	s.svc = svc
}

func (s *EmailService) Send(to, subject, body, from, fromName string) error {
	input := &sesv2.SendEmailInput{
		FromEmailAddress: aws.String(from),
		Destination: &types.Destination{
			ToAddresses: []string{to},
		},
		Content: &types.EmailContent{
			Simple: &types.Message{
				Subject: &types.Content{
					Data: aws.String(subject),
				},
				Body: &types.Body{
					Html: &types.Content{
						Data: aws.String(body),
					},
				},
			},
		},
	}

	_, err := s.client.SendEmail(context.TODO(), input)
	return err
}
