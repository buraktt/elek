package queue

import (
	"bytes"
	"elek/api/email"
	elekimage "elek/api/image"
	"elek/api/s3"
	"encoding/json"
	"fmt"
	"image"
	imagejpeg "image/jpeg"
	"log"
	"os"
	"path/filepath"
	"strings"

	"github.com/aws/aws-sdk-go/aws"
	"github.com/aws/aws-sdk-go/aws/session"
	"github.com/aws/aws-sdk-go/service/sqs"
	"github.com/nfnt/resize"
)

type Consumer struct {
	sqsSvc       *sqs.SQS
	queueURL     string
	emailSvc     email.Service
	s3Svc        *s3.Service
	imageSvc     elekimage.ImageService
	taskHandlers map[string]func(message map[string]interface{}) error
}

func NewConsumer(sess *session.Session, emailSvc email.Service, s3Svc *s3.Service, imageSvc elekimage.ImageService) *Consumer {
	c := &Consumer{
		sqsSvc:   sqs.New(sess),
		queueURL: os.Getenv("SQS_QUEUE_URL"),
		emailSvc: emailSvc,
		s3Svc:    s3Svc,
		imageSvc: imageSvc,
	}
	c.taskHandlers = map[string]func(message map[string]interface{}) error{
		"sendEmail":       c.sendEmail,
		"createThumbnail": c.createThumbnail,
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

func (c *Consumer) createThumbnail(message map[string]interface{}) error {
	payload, ok := message["payload"].(map[string]interface{})
	if !ok {
		log.Println("Payload not found in message")
		return nil
	}

	imageId, ok := payload["imageId"].(string)
	if !ok {
		log.Println("Image ID not found in message")
		return nil
	}

	log.Printf("Creating thumbnail for image %s", imageId)

	// Get image from DB
	img, err := c.imageSvc.GetImage(imageId)
	if err != nil {
		log.Printf("Error getting image %s: %v", imageId, err)
		return err
	}

	// Download image from S3
	file, err := c.s3Svc.DownloadFile(img.Path)
	if err != nil {
		log.Printf("Error downloading image %s from S3: %v", img.Path, err)
		return err
	}

	// Decode image
	originalImage, _, err := image.Decode(bytes.NewReader(file))
	if err != nil {
		log.Printf("Error decoding image %s: %v", imageId, err)
		return err
	}

	// Resize image
	thumbnail := resize.Thumbnail(128, 128, originalImage, resize.Lanczos3)

	// Encode image to buffer
	buf := new(bytes.Buffer)
	err = imagejpeg.Encode(buf, thumbnail, nil)
	if err != nil {
		log.Printf("Error encoding thumbnail for image %s: %v", imageId, err)
		return err
	}

	// Upload thumbnail to S3
	thumbnailPath := strings.TrimSuffix(img.Path, filepath.Ext(img.Path)) + "_t" + filepath.Ext(img.Path)
	_, err = c.s3Svc.UploadFile(thumbnailPath, "image/jpeg", bytes.NewReader(buf.Bytes()))
	if err != nil {
		log.Printf("Error uploading thumbnail for image %s to S3: %v", imageId, err)
		return err
	}

	// Update image in DB
	_, err = c.imageSvc.UpdateImage(img.CreatedBy, img.ID, true, *img.UploadedAt, &thumbnailPath)
	if err != nil {
		log.Printf("Error updating image %s with thumbnail path: %v", imageId, err)
		return err
	}

	log.Printf("Thumbnail created for image %s", imageId)

	return nil
}
