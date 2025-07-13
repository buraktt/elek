package main

import (
	"elek/api/auth"
	"elek/api/category"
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
	categoryRepository := category.NewRepository(db)
	questionRepository := question.NewRepository(db)

	identityService := identity.NewService(identityRepository)
	refreshTokenRepository := identity.NewRefreshTokenRepository(db)
	refreshTokenService := identity.NewRefreshTokenService(refreshTokenRepository)
	userService := user.NewService(userRepository, identityService, refreshTokenService)
	categoryService := category.NewService(categoryRepository)
	questionService := question.NewService(questionRepository)

	userHandler := user.NewHandler(userService)
	categoryHandler := category.NewHandler(categoryService)
	questionHandler := question.NewHandler(questionService)

	mux := http.NewServeMux()

	mux.HandleFunc("/user/register", userHandler.Register)
	mux.HandleFunc("/user/loginWithEmail", userHandler.LoginWithEmail)
	mux.HandleFunc("/user/refreshAccessToken", userHandler.RefreshAccessToken)
	mux.Handle("/user/me", auth.WithAuth(http.HandlerFunc(userHandler.Me)))
	mux.Handle("/question/", auth.WithAuth(http.HandlerFunc(questionHandler.GetQuestion)))
	mux.HandleFunc("/category/create", auth.WithAuth(categoryHandler.Create))

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080" // Default port if not set in .env
	}
	fmt.Printf("Server listening on port %s\n", port)
	log.Fatal(http.ListenAndServe(":"+port, mux))
}
