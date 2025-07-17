package queue

import (
	"elek/api/email"
	"encoding/json"
	"fmt"
	"log"
	"os"

	"github.com/aws/aws-sdk-go/aws"
	"github.com/aws/aws-sdk-go/aws/session"
	"github.com/aws/aws-sdk-go/service/sqs"
)

type Consumer struct {
	sqsSvc      *sqs.SQS
	queueURL    string
	emailSvc    email.Service
	taskHandlers map[string]func(message map[string]interface{}) error
}

func NewConsumer(sess *session.Session, emailSvc email.Service) *Consumer {
	c := &Consumer{
		sqsSvc:   sqs.New(sess),
		queueURL: os.Getenv("SQS_QUEUE_URL"),
		emailSvc: emailSvc,
	}
	c.taskHandlers = map[string]func(message map[string]interface{}) error{
		"sendEmail": c.sendEmail,
	}
	return c
}

func (c *Consumer) Consume() {
	log.Println("Starting consumer...")
	for {
		log.Println("Waiting for messages...")
		output, err := c.sqsSvc.ReceiveMessage(&sqs.ReceiveMessageInput{
			QueueUrl:        &c.queueURL,
			WaitTimeSeconds: aws.Int64(20),
		})
		if err != nil {
			log.Println("Error receiving message:", err)
			continue
		}

		if len(output.Messages) == 0 {
			log.Println("No messages received.")
			continue
		}

		for _, message := range output.Messages {
			log.Println("Received message:", *message.Body)
			var messageBody map[string]interface{}
			err := json.Unmarshal([]byte(*message.Body), &messageBody)
			if err != nil {
				log.Println("Error unmarshalling message:", err)
				continue
			}

			task, ok := messageBody["task"].(string)
			if !ok {
				log.Println("Task not found in message")
				continue
			}

			handler, ok := c.taskHandlers[task]
			if !ok {
				log.Println("No handler for task:", task)
				continue
			}

			err = handler(messageBody)
			if err != nil {
				log.Println("Error handling message:", err)
				continue
			}

			_, err = c.sqsSvc.DeleteMessage(&sqs.DeleteMessageInput{
				QueueUrl:      &c.queueURL,
				ReceiptHandle: message.ReceiptHandle,
			})
			if err != nil {
				fmt.Println("Error deleting message:", err)
			}
		}
	}
}

func (c *Consumer) sendEmail(message map[string]interface{}) error {
	to, _ := message["to"].(string)
	subject, _ := message["subject"].(string)
	body, _ := message["body"].(string)
	from, _ := message["from"].(string)
	fromName, _ := message["fromName"].(string)

	log.Printf("Sending email to %s", to)

	return c.emailSvc.Send(to, subject, body, from, fromName)
}
