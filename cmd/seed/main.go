package main

import (
	"context"
	"elek/api/pkg/data"
	"elek/api/pkg/service"
	"elek/api/pkg/util/database"
	"flag"
	"fmt"
	"log"
	"math/rand"
	"os"
	"time"

	"github.com/joho/godotenv"
)

func main() {
	godotenv.Load("../../.env")
	email := flag.String("email", "", "User's email address")
	votes := flag.Int("votes", 0, "Number of votes to create")
	flag.Parse()

	if *email == "" {
		log.Fatal("Email is required")
	}

	client, err := database.Connect(os.Getenv("MONGO_URI"))
	if err != nil {
		log.Fatal(err)
	}

	db := client.Database("elek_api")
	data := data.New(db)
	svc := service.New(data)

	// Create user
	userId, err := svc.User().Register(context.Background(), *email)
	if err != nil {
		log.Fatalf("Error creating user: %v", err)
	}
	fmt.Printf("User created with ID: %s\n", userId)

	// Activate all categories
	categories, err := svc.Category().ListAllActive(context.Background())
	if err != nil {
		log.Fatalf("Error getting categories: %v", err)
	}

	var userCategoryIDs []string
	for _, c := range categories {
		userCategoryIDs = append(userCategoryIDs, c.ID)
	}

	if _, err = svc.User().UpdateCategories(context.Background(), userId, userCategoryIDs, false); err != nil {
		log.Fatalf("Error updating categories: %v", err)
	}

	fmt.Printf("Activated %d categories for user %s\n", len(categories), userId)

	// Create votes
	rand.Seed(time.Now().UnixNano())
	for i := 0; i < *votes; i++ {
		question, err := svc.Question().GetNextQuestion(context.Background(), userId)
		if err != nil {
			log.Printf("Error getting next question: %v", err)
			continue
		}

		if question == nil {
			log.Println("No more questions available")
			break
		}

		if len(question.Choices) == 0 {
			log.Printf("Question %s has no choices, skipping", question.ID)
			continue
		}

		choiceId := question.Choices[rand.Intn(len(question.Choices))].ID
		err = svc.Vote().SaveVote(context.Background(), userId, question.ID, choiceId)
		if err != nil {
			log.Printf("Error saving vote: %v", err)
		} else {
			fmt.Printf("Vote %d created for question %s\n", i+1, question.ID)
		}
	}

	fmt.Println("Done!")

}
