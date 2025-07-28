package following

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
)

type MockFollowingService struct {
	mock.Mock
}

func (m *MockFollowingService) Follow(ctx context.Context, userId, parent string, aType FollowingType) error {
	args := m.Called(ctx, userId, parent, aType)
	return args.Error(0)
}

func (m *MockFollowingService) Unfollow(ctx context.Context, userId, parent string) error {
	args := m.Called(ctx, userId, parent)
	return args.Error(0)
}

func (m *MockFollowingService) GetFollowed(ctx context.Context, userId string, aType FollowingType, before, after string, limit int) ([]FollowedUser, error) {
	args := m.Called(ctx, userId, aType, before, after, limit)
	return args.Get(0).([]FollowedUser), args.Error(1)
}

func TestGetFollowed(t *testing.T) {
	mockService := new(MockFollowingService)
	handler := NewHandler(mockService)

	req, err := http.NewRequest("GET", "/following/user/list?before=some_id", nil)
	assert.NoError(t, err)

	ctx := context.WithValue(req.Context(), "userId", "user123")
	req = req.WithContext(ctx)
	req.SetPathValue("type", "user")

	expectedFollowed := []FollowedUser{
		{ID: "user1", Name: "User One", ProfileImage: "image1.jpg", Age: 25},
		{ID: "user2", Name: "User Two", ProfileImage: "image2.jpg", Age: 30},
	}

	mockService.On("GetFollowed", mock.Anything, "user123", FollowingTypeUser, "some_id", "", 10).Return(expectedFollowed, nil)

	rr := httptest.NewRecorder()
	http.HandlerFunc(handler.GetFollowed).ServeHTTP(rr, req)

	assert.Equal(t, http.StatusOK, rr.Code)

	var followed []FollowedUser
	err = json.Unmarshal(rr.Body.Bytes(), &followed)
	assert.NoError(t, err)
	assert.Equal(t, expectedFollowed, followed)

	mockService.AssertExpectations(t)
}
