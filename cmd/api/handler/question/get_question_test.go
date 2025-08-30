package questionhandler

import (
	"context"
	"elek/api/pkg/model"
	"encoding/json/v2"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type GetQuestionHandlerTestSuite struct {
	suite.Suite
	handler         QuestionHandlerInterface
	mockService     *MockService
	mockQuestionSvc *MockQuestionService
}

func (suite *GetQuestionHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockQuestionSvc = new(MockQuestionService)
	suite.mockService.On("Question").Return(suite.mockQuestionSvc)
	suite.handler = New(suite.mockService)
}

func (suite *GetQuestionHandlerTestSuite) TestGetQuestion_Success() {
	expectedQuestion := &model.MyQuestion{
		Text:      "Question 1",
		Choices:   []model.Choice{},
		CreatedAt: time.Date(1, time.January, 1, 0, 0, 0, 0, time.UTC),
	}
	suite.mockQuestionSvc.On("GetQuestion", mock.Anything, "q-1").Return(expectedQuestion, nil)

	req := httptest.NewRequest(http.MethodGet, "/question/q-1", nil)
	req.SetPathValue("questionId", "q-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetQuestion(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualQuestion model.MyQuestion
	err := json.UnmarshalRead(rr.Body, &actualQuestion)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), *expectedQuestion, actualQuestion)

	suite.mockQuestionSvc.AssertExpectations(suite.T())
}

func (suite *GetQuestionHandlerTestSuite) TestGetQuestion_NotVoted() {
	suite.mockQuestionSvc.On("GetQuestion", mock.Anything, "q-1").Return(nil, errors.New("NOT_VOTED"))

	req := httptest.NewRequest(http.MethodGet, "/question/q-1", nil)
	req.SetPathValue("questionId", "q-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetQuestion(rr, req)

	assert.Equal(suite.T(), http.StatusForbidden, rr.Code)
	suite.mockQuestionSvc.AssertExpectations(suite.T())
}

func (suite *GetQuestionHandlerTestSuite) TestGetQuestion_NotFound() {
	suite.mockQuestionSvc.On("GetQuestion", mock.Anything, "q-1").Return(nil, errors.New("not found"))

	req := httptest.NewRequest(http.MethodGet, "/question/q-1", nil)
	req.SetPathValue("questionId", "q-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetQuestion(rr, req)

	assert.Equal(suite.T(), http.StatusNotFound, rr.Code)
	suite.mockQuestionSvc.AssertExpectations(suite.T())
}

func TestGetQuestionHandler(t *testing.T) {
	suite.Run(t, new(GetQuestionHandlerTestSuite))
}
