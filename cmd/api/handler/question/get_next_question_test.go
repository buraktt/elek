package questionhandler

import (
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

type MockQuestionService struct {
	mock.Mock
}

func (m *MockQuestionService) SetSvc(svc service.ServiceInterface) {
	m.Called(svc)
}

func (m *MockQuestionService) GetQuestion(ctx context.Context, id string) (*model.MyQuestion, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.MyQuestion), args.Error(1)
}

func (m *MockQuestionService) GetNextQuestion(ctx context.Context, userId string) (*model.Question, error) {
	args := m.Called(ctx, userId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Question), args.Error(1)
}

func (m *MockQuestionService) GetLastQuestion(ctx context.Context) (*model.MyQuestion, error) {
	args := m.Called(ctx)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.MyQuestion), args.Error(1)
}

func (m *MockQuestionService) IncrementLikes(ctx context.Context, id string) (*model.Question, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Question), args.Error(1)
}

func (m *MockQuestionService) DecrementLikes(ctx context.Context, id string) (*model.Question, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Question), args.Error(1)
}

func (m *MockQuestionService) IncrementDislikes(ctx context.Context, id string) (*model.Question, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Question), args.Error(1)
}

func (m *MockQuestionService) DecrementDislikes(ctx context.Context, id string) (*model.Question, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Question), args.Error(1)
}

func (m *MockQuestionService) GetQuestionForVote(ctx context.Context, id string) (*model.NextQuestion, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.NextQuestion), args.Error(1)
}

type GetNextQuestionHandlerTestSuite struct {
	suite.Suite
	handler         QuestionHandlerInterface
	mockService     *MockService
	mockQuestionSvc *MockQuestionService
}

func (suite *GetNextQuestionHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockQuestionSvc = new(MockQuestionService)
	suite.mockService.On("Question").Return(suite.mockQuestionSvc)
	suite.handler = New(suite.mockService)
}

func (suite *GetNextQuestionHandlerTestSuite) TestGetNextQuestion_Success() {
	expectedQuestion := &model.Question{
		ID:   "q-1",
		Text: "Question 1",
		Choices: []model.Choice{
			{ID: "c-1", Text: "Choice 1"},
			{ID: "c-2", Text: "Choice 2"},
		},
		Category: "test-category",
	}
	suite.mockQuestionSvc.On("GetNextQuestion", mock.Anything, "user-1").Return(expectedQuestion, nil)

	req := httptest.NewRequest(http.MethodGet, "/questions/next", nil)
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetNextQuestion(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualQuestion model.NextQuestion
	err := json.UnmarshalRead(rr.Body, &actualQuestion)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedQuestion.ID, actualQuestion.ID)
	assert.Equal(suite.T(), expectedQuestion.Text, actualQuestion.Text)
	assert.Equal(suite.T(), expectedQuestion.Category, actualQuestion.Category)
	assert.Len(suite.T(), actualQuestion.Choices, 2)
	assert.Equal(suite.T(), "c-1", actualQuestion.Choices[0].ID)
	assert.Equal(suite.T(), "c-2", actualQuestion.Choices[1].ID)

	suite.mockQuestionSvc.AssertExpectations(suite.T())
}

func (suite *GetNextQuestionHandlerTestSuite) TestGetNextQuestion_NoMoreQuestions() {
	suite.mockQuestionSvc.On("GetNextQuestion", mock.Anything, "user-1").Return(nil, nil)

	req := httptest.NewRequest(http.MethodGet, "/questions/next", nil)
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetNextQuestion(rr, req)

	assert.Equal(suite.T(), http.StatusNotFound, rr.Code)
	suite.mockQuestionSvc.AssertExpectations(suite.T())
}

func (suite *GetNextQuestionHandlerTestSuite) TestGetNextQuestion_Unauthorized() {
	req := httptest.NewRequest(http.MethodGet, "/questions/next", nil)
	rr := httptest.NewRecorder()

	suite.handler.GetNextQuestion(rr, req)

	assert.Equal(suite.T(), http.StatusUnauthorized, rr.Code)
}

func (suite *GetNextQuestionHandlerTestSuite) TestGetNextQuestion_ServiceError() {
	suite.mockQuestionSvc.On("GetNextQuestion", mock.Anything, "user-1").Return(nil, errors.New("service error"))

	req := httptest.NewRequest(http.MethodGet, "/questions/next", nil)
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetNextQuestion(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockQuestionSvc.AssertExpectations(suite.T())
}

func (suite *GetNextQuestionHandlerTestSuite) TestGetNextQuestion_BadgeError() {
	suite.mockQuestionSvc.On("GetNextQuestion", mock.Anything, "user-1").Return(nil, model.ErrBadge)

	req := httptest.NewRequest(http.MethodGet, "/questions/next", nil)
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetNextQuestion(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
	suite.mockQuestionSvc.AssertExpectations(suite.T())
}

func TestGetNextQuestionHandler(t *testing.T) {
	suite.Run(t, new(GetNextQuestionHandlerTestSuite))
}
