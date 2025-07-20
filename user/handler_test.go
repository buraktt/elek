package user

import (
	"bytes"
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
)

type MockUserService struct {
	mock.Mock
}

func (m *MockUserService) Register(email string) error {
	args := m.Called(email)
	return args.Error(0)
}

func (m *MockUserService) LoginWithEmail(email, password string) (string, string, error) {
	args := m.Called(email, password)
	return args.String(0), args.String(1), args.Error(2)
}

func (m *MockUserService) RefreshAccessToken(refreshToken string) (string, error) {
	args := m.Called(refreshToken)
	return args.String(0), args.Error(1)
}

func (m *MockUserService) GetMe(id string) (*User, error) {
	args := m.Called(id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*User), args.Error(1)
}

func (m *MockUserService) UpdateCategories(userId string, categories []UserCategoryInput) (MeResponse, error) {
	args := m.Called(userId, categories)
	return args.Get(0).(MeResponse), args.Error(1)
}

func (m *MockUserService) UpdateInfo(userId, name string, birthdate time.Time, orientation Orientation) (MeResponse, error) {
	args := m.Called(userId, name, birthdate, orientation)
	return args.Get(0).(MeResponse), args.Error(1)
}

func (m *MockUserService) IncrementLikes(id string) (*User, error) {
	args := m.Called(id)
	return args.Get(0).(*User), args.Error(1)
}

func (m *MockUserService) DecrementLikes(id string) (*User, error) {
	args := m.Called(id)
	return args.Get(0).(*User), args.Error(1)
}

func (m *MockUserService) IncrementDislikes(id string) (*User, error) {
	args := m.Called(id)
	return args.Get(0).(*User), args.Error(1)
}

func (m *MockUserService) DecrementDislikes(id string) (*User, error) {
	args := m.Called(id)
	return args.Get(0).(*User), args.Error(1)
}

func (m *MockUserService) UploadImage(userId string) (string, string, error) {
	args := m.Called(userId)
	return args.String(0), args.String(1), args.Error(2)
}

func (m *MockUserService) FinalizeUploadImage(imageId string) (string, error) {
	args := m.Called(imageId)
	return args.String(0), args.Error(1)
}

func TestUploadImage(t *testing.T) {
	mockService := new(MockUserService)
	handler := NewHandler(mockService)

	rr := httptest.NewRecorder()
	req, err := http.NewRequest("POST", "/user/uploadImage", nil)
	assert.NoError(t, err)

	ctx := context.WithValue(req.Context(), "userId", "123")
	req = req.WithContext(ctx)

	mockService.On("UploadImage", "123").Return("456", "http://signed.url", nil)

	handler.UploadImage(rr, req)

	assert.Equal(t, http.StatusOK, rr.Code)
	assert.JSONEq(t, `{"id":"456","signedUrl":"http://signed.url"}`, rr.Body.String())
	mockService.AssertExpectations(t)
}

func TestFinalizeUploadImage(t *testing.T) {
	mockService := new(MockUserService)
	handler := NewHandler(mockService)

	rr := httptest.NewRecorder()
	reqBody := []byte(`{"imageId":"456"}`)
	req, err := http.NewRequest("POST", "/user/finalizeUploadImage", bytes.NewBuffer(reqBody))
	assert.NoError(t, err)

	ctx := context.WithValue(req.Context(), "userId", "123")
	req = req.WithContext(ctx)

	mockService.On("FinalizeUploadImage", "456").Return("http://signed.download.url", nil)

	handler.FinalizeUploadImage(rr, req)

	assert.Equal(t, http.StatusOK, rr.Code)
	assert.JSONEq(t, `{"signedUrl":"http://signed.download.url"}`, rr.Body.String())
	mockService.AssertExpectations(t)
}
