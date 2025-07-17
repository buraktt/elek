package main

import (
	"elek/api/aws"
	"elek/api/email"
	"elek/api/queue"
	"log"

	"github.com/joho/godotenv"
)

func main() {
	err := godotenv.Load()
	if err != nil {
		log.Fatal("Error loading .env file")
	}

	awsSession, err := aws.NewSession()
	if err != nil {
		log.Fatal(err)
	}

	emailSvc, err := email.NewSesService()
	if err != nil {
		log.Fatal(err)
	}
	consumer := queue.NewConsumer(awsSession, emailSvc)
	consumer.Consume()
}
