package email

import (
	"os"

	"github.com/mailjet/mailjet-apiv3-go/v3"
)

type mailjetService struct {
	client *mailjet.Client
}

func NewMailjetService() Service {
	apiKey := os.Getenv("MAILJET_API_KEY")
	apiSecret := os.Getenv("MAILJET_API_SECRET")
	return &mailjetService{
		client: mailjet.NewMailjetClient(apiKey, apiSecret),
	}
}

func (s *mailjetService) Send(to, subject, body, from, fromName string) error {
	messages := &mailjet.MessagesV31{Info: []mailjet.InfoMessagesV31{
		{
			From: &mailjet.RecipientV31{
				Email: from,
				Name:  fromName,
			},
			To: &mailjet.RecipientsV31{
				mailjet.RecipientV31{
					Email: to,
				},
			},
			Subject:  subject,
			HTMLPart: body,
		},
	},
	}
	_, err := s.client.SendMailV31(messages)
	return err
}
