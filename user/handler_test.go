package user

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"testing"
)

type mockUserService struct {
	RegisterFunc       func(email, password string) error
	LoginWithEmailFunc func(email, password string) error
}

func (m *mockUserService) Register(email, password string) error {
	return m.RegisterFunc(email, password)
}

func (m *mockUserService) LoginWithEmail(email, password string) error {
	return m.LoginWithEmailFunc(email, password)
}

func TestRegisterHandler(t *testing.T) {
	mockService := &mockUserService{
		RegisterFunc: func(email, password string) error {
			return nil
		},
	}
	handler := NewHandler(mockService)

	// Test case with a valid request
	validRequest := `{"email": "test@example.com", "password": "password"}`
	req, err := http.NewRequest("POST", "/user/register", bytes.NewBuffer([]byte(validRequest)))
	if err != nil {
		t.Fatal(err)
	}

	rr := httptest.NewRecorder()
	httpHandler := http.HandlerFunc(handler.Register)
	httpHandler.ServeHTTP(rr, req)

	if status := rr.Code; status != http.StatusOK {
		t.Errorf("handler returned wrong status code: got %v want %v",
			status, http.StatusOK)
	}
}

func TestLoginWithEmailHandler(t *testing.T) {
	mockService := &mockUserService{
		LoginWithEmailFunc: func(email, password string) error {
			return nil
		},
	}
	handler := NewHandler(mockService)

	// Test case with a valid request
	validRequest := `{"email": "test@example.com", "password": "password"}`
	req, err := http.NewRequest("POST", "/user/loginWithEmail", bytes.NewBuffer([]byte(validRequest)))
	if err != nil {
		t.Fatal(err)
	}

	rr := httptest.NewRecorder()
	httpHandler := http.HandlerFunc(handler.LoginWithEmail)
	httpHandler.ServeHTTP(rr, req)

	if status := rr.Code; status != http.StatusOK {
		t.Errorf("handler returned wrong status code: got %v want %v",
			status, http.StatusOK)
	}
}
