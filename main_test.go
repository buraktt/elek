package main

import (
	"bytes"
	"context"
	"elek/api/database"
	"elek/api/identity"
	"elek/api/user"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestRegisterHandler(t *testing.T) {
	t.Log("Starting TestRegisterHandler")
	client, err := database.Connect()
	if err != nil {
		t.Fatal(err)
	}
	db := client.Database("elek-test")
	t.Cleanup(func() {
		db.Drop(context.Background())
	})
	userRepository := user.NewRepository(db)
	identityRepository := identity.NewRepository(db)
	identityService := identity.NewService(identityRepository)
	userService := user.NewService(userRepository, identityService)
	userHandler := user.NewHandler(userService)
	// Test case with a valid email
	validEmail := `{"email": "test@example.com"}`
	req, err := http.NewRequest("POST", "/user/register", bytes.NewBuffer([]byte(validEmail)))
	if err != nil {
		t.Fatal(err)
	}

	rr := httptest.NewRecorder()
	handler := http.HandlerFunc(userHandler.Register)
	handler.ServeHTTP(rr, req)

	if status := rr.Code; status != http.StatusOK {
		t.Errorf("handler returned wrong status code: got %v want %v",
			status, http.StatusOK)
	}
}
