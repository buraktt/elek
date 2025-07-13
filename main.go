package main

import (
	"elek/api/auth"
	"elek/api/database"
	"elek/api/identity"
	"elek/api/question"
	"elek/api/user"
	"fmt"
	"log"
	"net/http"
	"os"

	"github.com/joho/godotenv"
)

func main() {
	err := godotenv.Load()
	if err != nil {
		log.Fatal("Error loading .env file")
	}

	client, err := database.Connect()
	if err != nil {
		log.Fatal(err)
	}

	db := client.Database("elek_api")

	userRepository := user.NewRepository(db)
	identityRepository := identity.NewRepository(db)
	questionRepository := question.NewRepository(db)

	identityService := identity.NewService(identityRepository)
	refreshTokenRepository := identity.NewRefreshTokenRepository(db)
	refreshTokenService := identity.NewRefreshTokenService(refreshTokenRepository)
	userService := user.NewService(userRepository, identityService, refreshTokenService)
	questionService := question.NewService(questionRepository)

	userHandler := user.NewHandler(userService)
	questionHandler := question.NewHandler(questionService)

	http.HandleFunc("/user/register", userHandler.Register)
	http.HandleFunc("/user/loginWithEmail", userHandler.LoginWithEmail)
	http.HandleFunc("/user/refreshAccessToken", userHandler.RefreshAccessToken)
	http.HandleFunc("/user/me", auth.WithAuth(userHandler.Me))
	http.HandleFunc("/questions/", questionHandler.GetQuestion)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080" // Default port if not set in .env
	}
	fmt.Printf("Server listening on port %s\n", port)
	log.Fatal(http.ListenAndServe(":"+port, nil))
}
