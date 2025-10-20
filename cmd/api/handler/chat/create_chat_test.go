package chathandler

import (
	"bytes"
	"context"
	"elek/api/pkg/model"
	"elek/api/pkg/service"
	"encoding/json/v2"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type MockChatService struct {
	mock.Mock
}

func (m *MockChatService) SetSvc(svc service.ServiceInterface) {
	m.Called(svc)
}

func (m *MockChatService) CreateChat(ctx context.Context, withID string, message string) (*model.Chat, error) {
	args := m.Called(ctx, withID, message)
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

func (m *MockChatService) CreateMessage(ctx context.Context, chatID, senderID, content string, replyTo *string) (*model.Message, error) {
	args := m.Called(ctx, chatID, senderID, content, replyTo)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Message), args.Error(1)
}

func (m *MockChatService) UpdateLastViewedAt(ctx context.Context, chatID string, userID string) error {
	args := m.Called(ctx, chatID, userID)
	return args.Error(0)
}

type CreateChatHandlerTestSuite struct {
	suite.Suite
	handler      ChatHandlerInterface
	mockService  *MockService
	mockChatSvc  *MockChatService
	mockCacheSvc *MockCacheService
}

func (suite *CreateChatHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockChatSvc = new(MockChatService)
	suite.mockCacheSvc = new(MockCacheService)
	suite.mockService.On("Chat").Return(suite.mockChatSvc)
	suite.mockService.On("Cache").Return(suite.mockCacheSvc)
	suite.handler = New(suite.mockService)
}

func (suite *CreateChatHandlerTestSuite) TestCreateChat_Success() {
	suite.mockChatSvc.On("CreateChat", mock.Anything, "user-2", "Hello").Return(&model.Chat{ID: "new-chat-id"}, nil)

	reqBody := CreateChatRequest{With: "user-2", Message: "Hello"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/chats", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.CreateChat(rr, req)

	assert.Equal(suite.T(), http.StatusCreated, rr.Code)

	var res model.Chat
	err := json.UnmarshalRead(rr.Body, &res)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), "new-chat-id", res.ID)

	suite.mockChatSvc.AssertExpectations(suite.T())
}

func (suite *CreateChatHandlerTestSuite) TestCreateChat_InvalidBody() {
	req := httptest.NewRequest(http.MethodPost, "/chats", bytes.NewReader([]byte("invalid json")))
	rr := httptest.NewRecorder()

	suite.handler.CreateChat(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *CreateChatHandlerTestSuite) TestCreateChat_ServiceError() {
	suite.mockChatSvc.On("CreateChat", mock.Anything, "user-2", "Hello").Return(nil, errors.New("service error"))

	reqBody := CreateChatRequest{With: "user-2", Message: "Hello"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/chats", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.CreateChat(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockChatSvc.AssertExpectations(suite.T())
}

func (suite *CreateChatHandlerTestSuite) TestCreateChat_BlockedError() {
	suite.mockChatSvc.On("CreateChat", mock.Anything, "user-2", "Hello").Return(nil, model.ErrBlocked)

	reqBody := CreateChatRequest{With: "user-2", Message: "Hello"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/chats", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.CreateChat(rr, req)

	assert.Equal(suite.T(), http.StatusForbidden, rr.Code)
	suite.mockChatSvc.AssertExpectations(suite.T())
}

func (suite *CreateChatHandlerTestSuite) TestCreateChat_SelfChatError() {
	reqBody := CreateChatRequest{With: "user-1", Message: "Hello"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/chats", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.CreateChat(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func TestCreateChatHandler(t *testing.T) {
	suite.Run(t, new(CreateChatHandlerTestSuite))
}
