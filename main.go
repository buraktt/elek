package main

import (
	"elek/api/database"
	"elek/api/identity"
	"elek/api/user"
	"fmt"
	"log"
	"net/http"
)

func main() {
	client, err := database.Connect()
	if err != nil {
		log.Fatal(err)
	}

	db := client.Database("elek_api")

	userRepository := user.NewRepository(db)
	identityRepository := identity.NewRepository(db)

	identityService := identity.NewService(identityRepository)
	userService := user.NewService(userRepository, identityService)

	userHandler := user.NewHandler(userService)

	http.HandleFunc("/user/register", userHandler.Register)
	http.HandleFunc("/user/loginWithEmail", userHandler.LoginWithEmail)

	fmt.Println("Server listening on port 8080")
	http.ListenAndServe(":8080", nil)
}
