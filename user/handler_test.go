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

func (m *MockUserService) Register(email string) (string, error) {
	args := m.Called(email)
	return args.String(0), args.Error(1)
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

func (m *MockUserService) UpdateCategories(userId string, categories []string) (MeResponse, error) {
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

func (m *MockUserService) FinalizeUploadImage(userId, imageId string) (string, bool, error) {
	args := m.Called(userId, imageId)
	return args.String(0), args.Bool(1), args.Error(2)
}

func (m *MockUserService) RemoveProfileImage(userId string) error {
	args := m.Called(userId)
	return args.Error(0)
}

func (m *MockUserService) GetUser(id string, currentUserId string) (*UserResponse, error) {
	args := m.Called(id, currentUserId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*UserResponse), args.Error(1)
}

func (m *MockUserService) GetSimilarUsers(userId string, limit uint64) ([]*UserResponse, error) {
	args := m.Called(userId, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]*UserResponse), args.Error(1)
}

func (m *MockUserService) GetSimilarity(id string, currentUserId string) (*SimilarityResponse, error) {
	args := m.Called(id, currentUserId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*SimilarityResponse), args.Error(1)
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

	mockService.On("FinalizeUploadImage", "123", "456").Return("http://s3.public.url/user/123/456.jpg", true, nil)

	handler.FinalizeUploadImage(rr, req)

	assert.Equal(t, http.StatusOK, rr.Code)
	assert.JSONEq(t, `{"profileImage":"http://s3.public.url/user/123/456.jpg","isProfileImageSafe":true}`, rr.Body.String())
	mockService.AssertExpectations(t)
}

func TestGetUser(t *testing.T) {
	mockService := new(MockUserService)
	handler := NewHandler(mockService)

	rr := httptest.NewRecorder()
	req, err := http.NewRequest("GET", "/user/456", nil)
	assert.NoError(t, err)

	ctx := context.WithValue(req.Context(), "userId", "123")
	req = req.WithContext(ctx)

	userResponse := &UserResponse{
		ID:                      "456",
		Name:                    "Test User",
		Age:                     25,
		IsFollowing:             true,
		ProfileImage:            "",
		MutualQuestions:         0,
		MutualChoices:           0,
		MutualChoicesPercentage: 0,
	}
	mockService.On("GetUser", "456", "123").Return(userResponse, nil)

	handler.GetUser(rr, req)

	assert.Equal(t, http.StatusOK, rr.Code)
	assert.JSONEq(t, `{"id":"456","name":"Test User","age":25,"comments":0,"likes":0,"dislikes":0,"votes":0,"isFollowing":true, "mutualQuestions":0, "mutualChoices":0, "mutualChoicesPercentage":0}`, rr.Body.String())
	mockService.AssertExpectations(t)
}

func TestGetUserBlocked(t *testing.T) {
	mockService := new(MockUserService)
	handler := NewHandler(mockService)

	rr := httptest.NewRecorder()
	req, err := http.NewRequest("GET", "/user/456", nil)
	assert.NoError(t, err)

	ctx := context.WithValue(req.Context(), "userId", "123")
	req = req.WithContext(ctx)

	mockService.On("GetUser", "456", "123").Return(nil, ErrUserNotFound)

	handler.GetUser(rr, req)

	assert.Equal(t, http.StatusNotFound, rr.Code)
	assert.JSONEq(t, `{"code":"USER_NOT_FOUND","message":"User not found"}`, rr.Body.String())
	mockService.AssertExpectations(t)
}

func TestSimilar(t *testing.T) {
	mockService := new(MockUserService)
	handler := NewHandler(mockService)

	rr := httptest.NewRecorder()
	req, err := http.NewRequest("GET", "/user/similar", nil)
	assert.NoError(t, err)

	ctx := context.WithValue(req.Context(), "userId", "123")
	req = req.WithContext(ctx)

	userResponse := []*UserResponse{
		{
			ID:                      "456",
			Name:                    "Test User",
			Age:                     25,
			IsFollowing:             true,
			ProfileImage:            "",
			MutualQuestions:         0,
			MutualChoices:           0,
			MutualChoicesPercentage: 0,
		},
	}
	mockService.On("GetSimilarUsers", "123", uint64(10)).Return(userResponse, nil)

	handler.Similar(rr, req)

	assert.Equal(t, http.StatusOK, rr.Code)
	assert.JSONEq(t, `[{"id":"456","name":"Test User","age":25,"comments":0,"likes":0,"dislikes":0,"votes":0,"isFollowing":true, "mutualQuestions":0, "mutualChoices":0, "mutualChoicesPercentage":0}]`, rr.Body.String())
	mockService.AssertExpectations(t)
}

func TestSimilarity(t *testing.T) {
	mockService := new(MockUserService)
	handler := NewHandler(mockService)

	rr := httptest.NewRecorder()
	req, err := http.NewRequest("GET", "/user/456/similarity", nil)
	assert.NoError(t, err)

	ctx := context.WithValue(req.Context(), "userId", "123")
	req = req.WithContext(ctx)

	similarityResponse := &SimilarityResponse{
		MutualQuestions:         10,
		MutualAnswers:           5,
		MutualAnswersPercentage: 0.5,
	}
	mockService.On("GetSimilarity", "456", "123").Return(similarityResponse, nil)

	handler.Similarity(rr, req)

	assert.Equal(t, http.StatusOK, rr.Code)
	assert.JSONEq(t, `{"mutualQuestions":10,"mutualAnswers":5,"mutualAnswersPercentage":0.5}`, rr.Body.String())
	mockService.AssertExpectations(t)
}
