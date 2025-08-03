package blocked_user

import (
	"context"
	"encoding/json"
	"elek/api/pkg/model"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
)

type MockBlockedUserService struct {
	mock.Mock
}

func (m *MockBlockedUserService) BlockUser(userID, blockedUserID string) error {
	args := m.Called(userID, blockedUserID)
	return args.Error(0)
}

func (m *MockBlockedUserService) RemoveBlock(userID, blockedUserID string) error {
	args := m.Called(userID, blockedUserID)
	return args.Error(0)
}

func (m *MockBlockedUserService) GetBlockedUsers(userID, before, after string, limit int) ([]model.BlockedUserWithUser, error) {
	args := m.Called(userID, before, after, limit)
	return args.Get(0).([]model.BlockedUserWithUser), args.Error(1)
}

func TestListBlockedUsers(t *testing.T) {
	mockService := new(MockBlockedUserService)
	handler := NewHandler(mockService)

	req, err := http.NewRequest("GET", "/user/blocked_users", nil)
	if err != nil {
		t.Fatal(err)
	}

	rr := httptest.NewRecorder()

	blockedUsers := []model.BlockedUserWithUser{
		{ID: "1", Name: "test1", ProfileImage: "test1.jpg", Age: 20},
		{ID: "2", Name: "test2", ProfileImage: "test2.jpg", Age: 21},
	}

	mockService.On("GetBlockedUsers", "test_user_id", "", "", 10).Return(blockedUsers, nil)

	req = req.WithContext(context.WithValue(req.Context(), "userId", "test_user_id"))

	handler.ListBlockedUsers(rr, req)

	assert.Equal(t, http.StatusOK, rr.Code)

	var result []model.BlockedUserWithUser
	json.Unmarshal(rr.Body.Bytes(), &result)

	assert.Equal(t, blockedUsers, result)
}
