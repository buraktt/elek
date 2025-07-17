package email

import (
	"context"
	"os"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/sesv2"
	"github.com/aws/aws-sdk-go-v2/service/sesv2/types"
)

type sesService struct {
	client *sesv2.Client
}

func NewSesService() (Service, error) {
	cfg, err := config.LoadDefaultConfig(context.TODO(), config.WithRegion(os.Getenv("AWS_REGION")))
	if err != nil {
		return nil, err
	}

	return &sesService{
		client: sesv2.NewFromConfig(cfg),
	}, nil
}

func (s *sesService) Send(to, subject, body, from, fromName string) error {
	input := &sesv2.SendEmailInput{
		FromEmailAddress: aws.String(from),
		Destination: &types.Destination{
			ToAddresses: []string{to},
		},
		Content: &types.EmailContent{
			Simple: &types.SimpleEmail{
				Subject: &types.EmailContent{
					Data: aws.String(subject),
				},
				Body: &types.EmailBody{
					Html: &types.EmailContent{
						Data: aws.String(body),
					},
				},
			},
		},
	}

	_, err := s.client.SendEmail(context.TODO(), input)
	return err
}
