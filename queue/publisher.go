package queue

import (
	"os"

	"github.com/aws/aws-sdk-go/aws/session"
	"github.com/aws/aws-sdk-go/service/sqs"
)

type Publisher struct {
	sqsSvc   *sqs.SQS
	queueURL string
}

func NewPublisher(sess *session.Session) *Publisher {
	return &Publisher{
		sqsSvc:   sqs.New(sess),
		queueURL: os.Getenv("SQS_QUEUE_URL"),
	}
}

func (p *Publisher) Publish(body string) error {
	_, err := p.sqsSvc.SendMessage(&sqs.SendMessageInput{
		MessageBody: &body,
		QueueUrl:    &p.queueURL,
	})
	return err
}
