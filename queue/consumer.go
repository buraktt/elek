package queue

import (
	"fmt"
	"os"

	"github.com/aws/aws-sdk-go/aws/session"
	"github.com/aws/aws-sdk-go/service/sqs"
)

type Consumer struct {
	sqsSvc   *sqs.SQS
	queueURL string
}

func NewConsumer(sess *session.Session) *Consumer {
	return &Consumer{
		sqsSvc:   sqs.New(sess),
		queueURL: os.Getenv("SQS_QUEUE_URL"),
	}
}

func (c *Consumer) Consume() {
	for {
		output, err := c.sqsSvc.ReceiveMessage(&sqs.ReceiveMessageInput{
			QueueUrl: &c.queueURL,
		})
		if err != nil {
			fmt.Println("Error receiving message:", err)
			continue
		}

		for _, message := range output.Messages {
			fmt.Println("Received message:", *message.Body)

			_, err := c.sqsSvc.DeleteMessage(&sqs.DeleteMessageInput{
				QueueUrl:      &c.queueURL,
				ReceiptHandle: message.ReceiptHandle,
			})
			if err != nil {
				fmt.Println("Error deleting message:", err)
			}
		}
	}
}
