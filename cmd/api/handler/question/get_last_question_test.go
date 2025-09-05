package questionhandler_test

import (
	"context"
	"elek/api/pkg/model"
	"encoding/json/v2"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	questionhandler "elek/api/cmd/api/handler/question"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type GetLastQuestionHandlerTestSuite struct {
	suite.Suite
	handler         questionhandler.QuestionHandlerInterface
	mockService     *questionhandler.MockService
	mockQuestionSvc *questionhandler.MockQuestionService
}

func (suite *GetLastQuestionHandlerTestSuite) SetupTest() {
	suite.mockService = new(questionhandler.MockService)
	suite.mockQuestionSvc = new(questionhandler.MockQuestionService)
	suite.mockService.On("Question").Return(suite.mockQuestionSvc)
	suite.handler = questionhandler.New(suite.mockService)
}

func (suite *GetLastQuestionHandlerTestSuite) TestGetLastQuestion_Success() {
	expectedQuestion := &model.MyQuestion{
		ID:        "q-1",
		Text:      "Question 1",
		Choices:   []model.Choice{},
		CreatedAt: time.Date(1, time.January, 1, 0, 0, 0, 0, time.UTC),
	}
	suite.mockQuestionSvc.On("GetLastQuestion", mock.Anything).Return(expectedQuestion, nil)

	req := httptest.NewRequest(http.MethodGet, "/question/getLastQuestion", nil)
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetLastQuestion(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualQuestion model.MyQuestion
	err := json.UnmarshalRead(rr.Body, &actualQuestion)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), *expectedQuestion, actualQuestion)

	suite.mockQuestionSvc.AssertExpectations(suite.T())
}

func (suite *GetLastQuestionHandlerTestSuite) TestGetLastQuestion_ServiceError() {
	suite.mockQuestionSvc.On("GetLastQuestion", mock.Anything).Return(nil, errors.New("service error"))

	req := httptest.NewRequest(http.MethodGet, "/question/getLastQuestion", nil)
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetLastQuestion(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockQuestionSvc.AssertExpectations(suite.T())
}

func TestGetLastQuestionHandler(t *testing.T) {
	suite.Run(t, new(GetLastQuestionHandlerTestSuite))
}
