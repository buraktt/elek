package main

import (
	"context"
	"elek/api/aws"
	"elek/api/blocked_user"
	"elek/api/category"
	"elek/api/chat"
	"elek/api/comment"
	"elek/api/database"
	"elek/api/feed"
	"elek/api/following"
	"elek/api/identity"
	"elek/api/image"
	"elek/api/question"
	"elek/api/queue"
	"elek/api/reaction"
	"elek/api/s3"
	"elek/api/user"
	"elek/api/vote"
	"flag"
	"fmt"
	"log"
	"os"

	"elek/api/badge"
)

func init() {
	os.Setenv("MONGODB_URI", "mongodb://localhost:27017")
	os.Setenv("S3_ENDPOINT", "http://localhost:9000")
	os.Setenv("S3_ACCESS_KEY_ID", "minioadmin")
	os.Setenv("S3_SECRET_ACCESS_KEY", "minioadmin")
	os.Setenv("S3_REGION", "auto")
	os.Setenv("S3_BUCKET_NAME", "elek-staging")
	os.Setenv("AWS_ACCESS_KEY_ID", "dummy")
	os.Setenv("AWS_SECRET_ACCESS_KEY", "dummy")
	os.Setenv("AWS_REGION", "dummy")
}

func main() {
	email := flag.String("email", "", "User's email address")
	votes := flag.Int("votes", 0, "Number of votes to create")
	flag.Parse()

	if *email == "" {
		log.Fatal("Email is required")
	}

	s3Session, err := aws.NewSession(os.Getenv("S3_ENDPOINT"), os.Getenv("S3_ACCESS_KEY_ID"), os.Getenv("S3_SECRET_ACCESS_KEY"), os.Getenv("S3_REGION"))
	if err != nil {
		log.Fatal(err)
	}

	client, err := database.Connect()
	if err != nil {
		log.Fatal(err)
	}

	db := client.Database("elek_api")

	userRepository := user.NewRepository(db)
	identityRepository := identity.NewRepository(db)
	categoryRepository := category.NewRepository(db)
	questionRepository := question.NewRepository(db)
	voteRepository := vote.NewRepository(db)
	reactionRepository := reaction.NewRepository(db)
	chatRepository := chat.NewRepository(db)
	blockedUserRepository := blocked_user.NewRepository(db)
	imageRepository := image.NewRepository(db)
	feedRepository := feed.NewRepository(db)
	followingRepository := following.NewRepository(db)
	badgeRepository := badge.NewRepository(db)

	awsSession, err := aws.NewSession("", os.Getenv("AWS_ACCESS_KEY_ID"), os.Getenv("AWS_SECRET_ACCESS_KEY"), os.Getenv("AWS_REGION"))
	if err != nil {
		log.Fatal(err)
	}

	publisher := queue.NewPublisher(awsSession)

	identityService := identity.NewService(identityRepository, publisher)
	refreshTokenRepository := identity.NewRefreshTokenRepository(db)
	refreshTokenService := identity.NewRefreshTokenService(refreshTokenRepository)
	s3Service := s3.NewService(s3Session, os.Getenv("S3_BUCKET_NAME"))
	imageService := image.NewService(imageRepository)
	feedService := feed.NewService(feedRepository)
	followingService := following.NewService(followingRepository, feedService)
	userService := user.NewService(userRepository, categoryRepository, identityService, refreshTokenService, imageService, s3Service, followingService, blockedUserRepository, publisher)
	categoryService := category.NewService(categoryRepository)
	voteService := vote.NewService(voteRepository, feedService)
	questionService := question.NewService(questionRepository, userRepository)
	_ = comment.NewService(comment.NewRepository(db), voteRepository, userRepository, feedService)
	_ = reaction.NewService(reactionRepository, userService, questionService, comment.NewService(comment.NewRepository(db), voteRepository, userRepository, feedService))
	_ = chat.NewService(chatRepository)
	_ = blocked_user.NewService(blockedUserRepository)
	_ = badge.NewService(badgeRepository, feedService)

	// Create user
	userId, err := userService.Register(*email)
	if err != nil {
		log.Fatalf("Error creating user: %v", err)
	}
	fmt.Printf("User created with ID: %s\n", userId)

	// Activate all categories
	categories, err := categoryService.ListAllActive()
	if err != nil {
		log.Fatalf("Error getting categories: %v", err)
	}

	var userCategories []user.UserCategoryInput
	for _, c := range categories {
		userCategories = append(userCategories, user.UserCategoryInput{
			UserCategoryBase: user.UserCategoryBase{
				ID:       c.ID,
				IsActive: true,
			},
		})
	}

	_, err = userService.UpdateCategories(userId, userCategories)
	if err != nil {
		log.Fatalf("Error updating categories: %v", err)
	}

	fmt.Printf("Activated %d categories for user %s\n", len(categories), userId)

	// Create votes
	for i := 0; i < *votes; i++ {
		question, err := questionService.GetNextQuestion(context.Background(), userId)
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

		choiceId := question.Choices[0].ID
		err = voteService.SaveVote(userId, question.ID, question.Category, choiceId)
		if err != nil {
			log.Printf("Error saving vote: %v", err)
		} else {
			fmt.Printf("Vote %d created for question %s\n", i+1, question.ID)
		}
	}

	fmt.Println("Done!")

}
