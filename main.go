package main

import (
	"elek/api/user"
	"fmt"
	"net/http"
)

func main() {
	userService := user.NewService()
	userHandler := user.NewHandler(userService)

	http.HandleFunc("/user/register", userHandler.Register)

	fmt.Println("Server listening on port 8080")
	http.ListenAndServe(":8080", nil)
}
