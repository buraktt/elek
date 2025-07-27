package queue

import (
	"encoding/json"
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

func (p *Publisher) Publish(task string, payload map[string]interface{}) error {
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
