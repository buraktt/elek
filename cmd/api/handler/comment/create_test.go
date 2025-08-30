package commenthandler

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

type MockCommentService struct {
	mock.Mock
}

func (m *MockCommentService) SetSvc(svc service.ServiceInterface) {
	m.Called(svc)
}

func (m *MockCommentService) Create(ctx context.Context, commentType model.EntityType, parent string, text string, createdBy string) (*model.Comment, error) {
	args := m.Called(ctx, commentType, parent, text, createdBy)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Comment), args.Error(1)
}

func (m *MockCommentService) List(ctx context.Context, userId string, commentType model.EntityType, parent string, before string, limit int) ([]*model.Comment, error) {
	args := m.Called(ctx, userId, commentType, parent, before, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]*model.Comment), args.Error(1)
}

func (m *MockCommentService) IncrementLikes(ctx context.Context, id string) (*model.Comment, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Comment), args.Error(1)
}

func (m *MockCommentService) IncrementDislikes(ctx context.Context, id string) (*model.Comment, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Comment), args.Error(1)
}

func (m *MockCommentService) DecrementLikes(ctx context.Context, id string) (*model.Comment, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Comment), args.Error(1)
}

func (m *MockCommentService) DecrementDislikes(ctx context.Context, id string) (*model.Comment, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Comment), args.Error(1)
}

type CreateCommentHandlerTestSuite struct {
	suite.Suite
	handler        CommentHandlerInterface
	mockService    *MockService
	mockCommentSvc *MockCommentService
	mockCacheSvc   *MockCacheService
}

func (suite *CreateCommentHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockCommentSvc = new(MockCommentService)
	suite.mockCacheSvc = new(MockCacheService)
	suite.mockService.On("Comment").Return(suite.mockCommentSvc)
	suite.mockService.On("Cache").Return(suite.mockCacheSvc)
	suite.handler = New(suite.mockService)
}

func (suite *CreateCommentHandlerTestSuite) TestCreate_Success() {
	suite.mockCommentSvc.On("Create", mock.Anything, model.QuestionType, "parent-1", "new comment", "user-1").Return(&model.Comment{Text: "new comment"}, nil)

	reqBody := CreateCommentRequest{Type: model.QuestionType, Parent: "parent-1", Text: "new comment"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/comments", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.Create(rr, req)

	assert.Equal(suite.T(), http.StatusCreated, rr.Code)

	var res model.Comment
	err := json.UnmarshalRead(rr.Body, &res)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), "new comment", res.Text)

	suite.mockCommentSvc.AssertExpectations(suite.T())
}

func (suite *CreateCommentHandlerTestSuite) TestCreate_InvalidBody() {
	req := httptest.NewRequest(http.MethodPost, "/comments", bytes.NewReader([]byte("invalid json")))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.Create(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *CreateCommentHandlerTestSuite) TestCreate_Unauthorized() {
	req := httptest.NewRequest(http.MethodPost, "/comments", nil)
	// No user in context to simulate unauthorized access
	rr := httptest.NewRecorder()

	suite.handler.Create(rr, req)

	assert.Equal(suite.T(), http.StatusUnauthorized, rr.Code)
}

func (suite *CreateCommentHandlerTestSuite) TestCreate_ServiceError() {
	suite.mockCommentSvc.On("Create", mock.Anything, model.QuestionType, "parent-1", "new comment", "user-1").Return(nil, errors.New("service error"))

	reqBody := CreateCommentRequest{Type: model.QuestionType, Parent: "parent-1", Text: "new comment"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/comments", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.Create(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockCommentSvc.AssertExpectations(suite.T())
}

func TestCreateCommentHandler(t *testing.T) {
	suite.Run(t, new(CreateCommentHandlerTestSuite))
}
