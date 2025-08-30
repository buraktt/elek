package votehandler

import (
	"bytes"
	"context"
	"elek/api/pkg/model"
	"encoding/json/v2"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type SaveVoteHandlerTestSuite struct {
	suite.Suite
	handler     VoteHandlerInterface
	mockService *MockService
	mockVoteSvc *MockVoteService
}

func (suite *SaveVoteHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockVoteSvc = new(MockVoteService)
	suite.mockService.On("Vote").Return(suite.mockVoteSvc)
	suite.handler = New(suite.mockService)
}

func (suite *SaveVoteHandlerTestSuite) TestSaveVote_Success() {
	suite.mockVoteSvc.On("SaveVote", mock.Anything, "user-1", "q-1", "choice-1").Return(nil)

	reqBody := model.SaveVoteRequest{QuestionId: "q-1", ChoiceId: "choice-1"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/votes", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.SaveVote(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)
	suite.mockVoteSvc.AssertExpectations(suite.T())
}

func (suite *SaveVoteHandlerTestSuite) TestSaveVote_InvalidBody() {
	req := httptest.NewRequest(http.MethodPost, "/votes", bytes.NewReader([]byte("invalid json")))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.SaveVote(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *SaveVoteHandlerTestSuite) TestSaveVote_Unauthorized() {
	reqBody := model.SaveVoteRequest{QuestionId: "q-1", ChoiceId: "choice-1"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/votes", bytes.NewReader(body))
	rr := httptest.NewRecorder()

	suite.handler.SaveVote(rr, req)

	assert.Equal(suite.T(), http.StatusUnauthorized, rr.Code)
}

func (suite *SaveVoteHandlerTestSuite) TestSaveVote_ServiceError() {
	suite.mockVoteSvc.On("SaveVote", mock.Anything, "user-1", "q-1", "choice-1").Return(errors.New("service error"))

	reqBody := model.SaveVoteRequest{QuestionId: "q-1", ChoiceId: "choice-1"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/votes", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.SaveVote(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockVoteSvc.AssertExpectations(suite.T())
}

func TestSaveVoteHandler(t *testing.T) {
	suite.Run(t, new(SaveVoteHandlerTestSuite))
}
