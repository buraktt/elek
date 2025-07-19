package chat_test

import (
	"bytes"
	"context"
	"elek/api/chat"
	"elek/api/error_response"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
)

type MockChatService struct {
	mock.Mock
}

var _ chat.Service = (*MockChatService)(nil)

func (m *MockChatService) CreateChat(ctx context.Context, participants []string) (*chat.Chat, error) {
	args := m.Called(ctx, participants)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*chat.Chat), args.Error(1)
}

func (m *MockChatService) GetChat(ctx context.Context, id string, userID string) (*chat.Chat, error) {
	args := m.Called(ctx, id, userID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*chat.Chat), args.Error(1)
}

func (m *MockChatService) UpdateLastViewed(ctx context.Context, chatID string, userID string) error {
	args := m.Called(ctx, chatID, userID)
	return args.Error(0)
}

func (m *MockChatService) GetChats(ctx context.Context, userID string) ([]chat.Chat, error) {
	args := m.Called(ctx, userID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]chat.Chat), args.Error(1)
}

func (m *MockChatService) GetMessages(ctx context.Context, chatID string) ([]chat.Message, error) {
	args := m.Called(ctx, chatID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]chat.Message), args.Error(1)
}

func (m *MockChatService) CreateMessage(ctx context.Context, chatID, senderID, content string) (*chat.Message, error) {
	args := m.Called(ctx, chatID, senderID, content)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*chat.Message), args.Error(1)
}


func TestGetChat_NotFound(t *testing.T) {
	service := new(MockChatService)
	handler := chat.NewHandler(service)

	req, err := http.NewRequest("GET", "/chat/123", nil)
	assert.NoError(t, err)

	ctx := context.WithValue(req.Context(), "userId", "user1")
	req = req.WithContext(ctx)

	service.On("GetChat", mock.Anything, "123", "user1").Return(nil, assert.AnError)

	rr := httptest.NewRecorder()
	handler.GetChat(rr, req)

	assert.Equal(t, http.StatusNotFound, rr.Code)

	var resp error_response.ErrorResponse
	err = json.NewDecoder(rr.Body).Decode(&resp)
	assert.NoError(t, err)
	assert.Equal(t, "not_found", resp.Code)
}

func TestGetMessages_NotFound(t *testing.T) {
	service := new(MockChatService)
	handler := chat.NewHandler(service)

	req, err := http.NewRequest("GET", "/chat/123/messages", nil)
	assert.NoError(t, err)

	ctx := context.WithValue(req.Context(), "userId", "user1")
	req = req.WithContext(ctx)

	service.On("GetChat", mock.Anything, "123", "user1").Return(nil, assert.AnError)

	rr := httptest.NewRecorder()
	handler.GetMessages(rr, req)

	assert.Equal(t, http.StatusNotFound, rr.Code)

	var resp error_response.ErrorResponse
	err = json.NewDecoder(rr.Body).Decode(&resp)
	assert.NoError(t, err)
	assert.Equal(t, "not_found", resp.Code)
}

func TestGetChats(t *testing.T) {
	service := new(MockChatService)
	handler := chat.NewHandler(service)

	req, err := http.NewRequest("GET", "/chats", nil)
	assert.NoError(t, err)

	ctx := context.WithValue(req.Context(), "userId", "user1")
	req = req.WithContext(ctx)

	chats := []chat.Chat{{ID: "123"}, {ID: "456"}}
	service.On("GetChats", mock.Anything, "user1").Return(chats, nil)

	rr := httptest.NewRecorder()
	handler.GetChats(rr, req)

	assert.Equal(t, http.StatusOK, rr.Code)

	var resp []chat.Chat
	err = json.NewDecoder(rr.Body).Decode(&resp)
	assert.NoError(t, err)
	assert.Equal(t, chats, resp)
}

func TestUpdateLastViewed(t *testing.T) {
	service := new(MockChatService)
	handler := chat.NewHandler(service)

	req, err := http.NewRequest("PUT", "/chat/123/view", nil)
	assert.NoError(t, err)

	ctx := context.WithValue(req.Context(), "userId", "user1")
	req = req.WithContext(ctx)

	service.On("UpdateLastViewed", mock.Anything, "123", "user1").Return(nil)

	rr := httptest.NewRecorder()
	handler.UpdateLastViewed(rr, req)

	assert.Equal(t, http.StatusNoContent, rr.Code)
}

func TestCreateMessage_NotFound(t *testing.T) {
	service := new(MockChatService)
	handler := chat.NewHandler(service)

	body, _ := json.Marshal(chat.CreateMessageRequest{Content: "hello"})
	req, err := http.NewRequest("POST", "/chat/123/messages/create", bytes.NewBuffer(body))
	assert.NoError(t, err)

	ctx := context.WithValue(req.Context(), "userId", "user1")
	req = req.WithContext(ctx)

	service.On("GetChat", mock.Anything, "123", "user1").Return(nil, assert.AnError)

	rr := httptest.NewRecorder()
	handler.CreateMessage(rr, req)

	assert.Equal(t, http.StatusNotFound, rr.Code)

	var resp error_response.ErrorResponse
	err = json.NewDecoder(rr.Body).Decode(&resp)
	assert.NoError(t, err)
	assert.Equal(t, "not_found", resp.Code)
}
