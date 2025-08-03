package chat

import "elek/api/pkg/model"

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sort"
	"testing"
	"time"

	"elek/api/error_response"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
)

type MockChatService struct {
	mock.Mock
}

var _ ChatService = (*MockChatService)(nil)

func (m *MockChatService) CreateChat(ctx context.Context, participantIDs []string) (*model.Chat, error) {
	args := m.Called(ctx, participantIDs)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Chat), args.Error(1)
}

func (m *MockChatService) GetChat(ctx context.Context, id string, userID string) (*model.Chat, error) {
	args := m.Called(ctx, id, userID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Chat), args.Error(1)
}

func (m *MockChatService) GetChats(ctx context.Context, userID string, before *string) ([]model.Chat, error) {
	args := m.Called(ctx, userID, before)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.Chat), args.Error(1)
}

func (m *MockChatService) GetMessages(ctx context.Context, chatID string, before *string) ([]model.Message, error) {
	args := m.Called(ctx, chatID, before)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.Message), args.Error(1)
}

func (m *MockChatService) CreateMessage(ctx context.Context, chatID, senderID, content string) (*model.Message, error) {
	args := m.Called(ctx, chatID, senderID, content)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Message), args.Error(1)
}

func (m *MockChatService) UpdateLastViewedAt(ctx context.Context, chatID string, userID string) error {
	args := m.Called(ctx, chatID, userID)
	return args.Error(0)
}

func TestGetChat_NotFound(t *testing.T) {
	service := new(MockChatService)
	handler := NewHandler(service)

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
	handler := NewHandler(service)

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
	handler := NewHandler(service)

	req, err := http.NewRequest("GET", "/chats", nil)
	assert.NoError(t, err)

	ctx := context.WithValue(req.Context(), "userId", "user1")
	req = req.WithContext(ctx)

	chats := []model.Chat{{ID: "123"}, {ID: "456"}}
	service.On("GetChats", mock.Anything, "user1", (*string)(nil)).Return(chats, nil)

	rr := httptest.NewRecorder()
	handler.GetChats(rr, req)

	assert.Equal(t, http.StatusOK, rr.Code)

	var resp []model.Chat
	err = json.NewDecoder(rr.Body).Decode(&resp)
	assert.NoError(t, err)
	assert.Equal(t, chats, resp)
}

func TestUpdateLastViewedAt(t *testing.T) {
	service := new(MockChatService)
	handler := NewHandler(service)

	req, err := http.NewRequest("PUT", "/chat/123/view", nil)
	assert.NoError(t, err)

	ctx := context.WithValue(req.Context(), "userId", "user1")
	req = req.WithContext(ctx)

	service.On("UpdateLastViewedAt", mock.Anything, "123", "user1").Return(nil)

	rr := httptest.NewRecorder()
	handler.UpdateLastViewedAt(rr, req)

	assert.Equal(t, http.StatusNoContent, rr.Code)
}

func TestCreateChat(t *testing.T) {
	service := new(MockChatService)
	handler := NewHandler(service)

	body, _ := json.Marshal(CreateChatRequest{Participants: []string{"user2"}})
	req, err := http.NewRequest("POST", "/chat/create", bytes.NewBuffer(body))
	assert.NoError(t, err)

	ctx := context.WithValue(req.Context(), "userId", "user1")
	req = req.WithContext(ctx)

	now := time.Now()
	chat := &model.Chat{
		ID: "123",
		Participants: []model.Participant{
			{UserID: "user1", LastViewedAt: &now},
			{UserID: "user2", LastViewedAt: nil},
		},
	}
	service.On("CreateChat", mock.Anything, []string{"user2", "user1"}).Return(chat, nil)

	rr := httptest.NewRecorder()
	handler.CreateChat(rr, req)

	assert.Equal(t, http.StatusCreated, rr.Code)

	var resp model.Chat
	err = json.NewDecoder(rr.Body).Decode(&resp)
	assert.NoError(t, err)
	assert.Equal(t, chat.ID, resp.ID)
	assert.Len(t, resp.Participants, 2)
	sort.Slice(resp.Participants, func(i, j int) bool {
		return resp.Participants[i].UserID < resp.Participants[j].UserID
	})
	assert.Equal(t, "user1", resp.Participants[0].UserID)
	assert.NotNil(t, resp.Participants[0].LastViewedAt)
	assert.WithinDuration(t, now, *resp.Participants[0].LastViewedAt, 2*time.Second)
	assert.Equal(t, "user2", resp.Participants[1].UserID)
	assert.Nil(t, resp.Participants[1].LastViewedAt)
}

func TestCreateMessage_NotFound(t *testing.T) {
	service := new(MockChatService)
	handler := NewHandler(service)

	body, _ := json.Marshal(CreateMessageRequest{Content: "hello"})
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
