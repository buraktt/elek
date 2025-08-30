package reactionhandler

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

type MockReactionService struct {
	mock.Mock
}

func (m *MockReactionService) SetSvc(svc service.ServiceInterface) {
	m.Called(svc)
}

func (m *MockReactionService) CreateReaction(ctx context.Context, userId string, reactionType model.ReactionType, parent string, reactionEnum model.ReactionEnum) (*model.ReactionResponse, error) {
	args := m.Called(ctx, userId, reactionType, parent, reactionEnum)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.ReactionResponse), args.Error(1)
}

func (m *MockReactionService) DeleteReaction(ctx context.Context, userId string, id string) error {
	args := m.Called(ctx, userId, id)
	return args.Error(0)
}

type CreateReactionHandlerTestSuite struct {
	suite.Suite
	handler         ReactionHandlerInterface
	mockService     *MockService
	mockReactionSvc *MockReactionService
}

func (suite *CreateReactionHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockReactionSvc = new(MockReactionService)
	suite.mockService.On("Reaction").Return(suite.mockReactionSvc)
	suite.handler = New(suite.mockService)
}

func (suite *CreateReactionHandlerTestSuite) TestCreateReaction_Success() {
	expectedResponse := &model.ReactionResponse{Likes: 1}
	suite.mockReactionSvc.On("CreateReaction", mock.Anything, "user-1", model.ReactionType("question"), "parent-1", model.ReactionLike).Return(expectedResponse, nil)

	reqBody := CreateReactionRequest{Type: "question", Parent: "parent-1", Reaction: "like"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/reactions", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.CreateReaction(rr, req)

	assert.Equal(suite.T(), http.StatusCreated, rr.Code)

	var actualResponse model.ReactionResponse
	err := json.UnmarshalRead(rr.Body, &actualResponse)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), *expectedResponse, actualResponse)

	suite.mockReactionSvc.AssertExpectations(suite.T())
}

func (suite *CreateReactionHandlerTestSuite) TestCreateReaction_InvalidBody() {
	req := httptest.NewRequest(http.MethodPost, "/reactions", bytes.NewReader([]byte("invalid json")))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.CreateReaction(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *CreateReactionHandlerTestSuite) TestCreateReaction_Unauthorized() {
	reqBody := CreateReactionRequest{Type: "question", Parent: "parent-1", Reaction: "like"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/reactions", bytes.NewReader(body))
	rr := httptest.NewRecorder()

	suite.handler.CreateReaction(rr, req)

	assert.Equal(suite.T(), http.StatusUnauthorized, rr.Code)
}

func (suite *CreateReactionHandlerTestSuite) TestCreateReaction_ServiceError() {
	suite.mockReactionSvc.On("CreateReaction", mock.Anything, "user-1", model.ReactionType("question"), "parent-1", model.ReactionLike).Return(nil, errors.New("service error"))

	reqBody := CreateReactionRequest{Type: "question", Parent: "parent-1", Reaction: "like"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/reactions", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.CreateReaction(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockReactionSvc.AssertExpectations(suite.T())
}

func TestCreateReactionHandler(t *testing.T) {
	suite.Run(t, new(CreateReactionHandlerTestSuite))
}
