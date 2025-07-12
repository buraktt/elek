package main

import (
	"bytes"
	"elek/api/user"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestIdentifyHandler(t *testing.T) {
	userService := user.NewService()
	userHandler := user.NewHandler(userService)

	// Test case with a valid email
	validEmail := `{"email": "test@example.com"}`
	req, err := http.NewRequest("POST", "/user/identify", bytes.NewBuffer([]byte(validEmail)))
	if err != nil {
		t.Fatal(err)
	}

	rr := httptest.NewRecorder()
	handler := http.HandlerFunc(userHandler.Identify)
	handler.ServeHTTP(rr, req)

	if status := rr.Code; status != http.StatusOK {
		t.Errorf("handler returned wrong status code: got %v want %v",
			status, http.StatusOK)
	}

	// Test case with an invalid email
	invalidEmail := `{"email": "invalid-email"}`
	req, err = http.NewRequest("POST", "/user/identify", bytes.NewBuffer([]byte(invalidEmail)))
	if err != nil {
		t.Fatal(err)
	}

	rr = httptest.NewRecorder()
	handler.ServeHTTP(rr, req)

	if status := rr.Code; status != http.StatusBadRequest {
		t.Errorf("handler returned wrong status code: got %v want %v",
			status, http.StatusBadRequest)
	}

	// Test case with an invalid request body
	invalidBody := `{"email": "test@example.com"`
	req, err = http.NewRequest("POST", "/user/identify", bytes.NewBuffer([]byte(invalidBody)))
	if err != nil {
		t.Fatal(err)
	}

	rr = httptest.NewRecorder()
	handler.ServeHTTP(rr, req)

	if status := rr.Code; status != http.StatusBadRequest {
		t.Errorf("handler returned wrong status code: got %v want %v",
			status, http.StatusBadRequest)
	}

	// Test case with a non-POST request
	req, err = http.NewRequest("GET", "/user/identify", nil)
	if err != nil {
		t.Fatal(err)
	}

	rr = httptest.NewRecorder()
	handler.ServeHTTP(rr, req)

	if status := rr.Code; status != http.StatusMethodNotAllowed {
		t.Errorf("handler returned wrong status code: got %v want %v",
			status, http.StatusMethodNotAllowed)
	}
}
