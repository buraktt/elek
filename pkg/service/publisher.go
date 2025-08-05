package service

import (
	"elek/api/pkg/data"
	"encoding/json"

	"github.com/aws/aws-sdk-go/aws/session"
	"github.com/aws/aws-sdk-go/service/sqs"
)

type PublisherServiceInterface interface {
	SetSvc(svc ServiceInterface)
	Publish(task string, payload map[string]interface{}) error
}

type PublisherService struct {
	data     data.DataInterface
	svc      ServiceInterface
	sqsSvc   *sqs.SQS
	queueURL string
}

func NewPublisherService(sess *session.Session, queueURL string) PublisherServiceInterface {
	return &PublisherService{
		sqsSvc:   sqs.New(sess),
		queueURL: queueURL,
	}
}

func (s *PublisherService) SetSvc(svc ServiceInterface) {
	s.svc = svc
}

func (p *PublisherService) Publish(task string, payload map[string]interface{}) error {
	message := map[string]interface{}{
		"task":    task,
		"payload": payload,
	}

	body, err := json.Marshal(message)
	if err != nil {
		return err
	}

	stringBody := string(body)

	_, err = p.sqsSvc.SendMessage(&sqs.SendMessageInput{
		MessageBody: &stringBody,
		QueueUrl:    &p.queueURL,
	})
	return err
}
