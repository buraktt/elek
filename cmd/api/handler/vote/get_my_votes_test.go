package votehandler

import (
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

type GetMyVotesHandlerTestSuite struct {
	suite.Suite
	handler     VoteHandlerInterface
	mockService *MockService
	mockVoteSvc *MockVoteService
}

func (suite *GetMyVotesHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockVoteSvc = new(MockVoteService)
	suite.mockService.On("Vote").Return(suite.mockVoteSvc)
	suite.handler = New(suite.mockService)
}

func (suite *GetMyVotesHandlerTestSuite) TestGetMyVotes_Success() {
	expectedVotes := []model.MyVote{{QuestionId: "q-1"}}
	suite.mockVoteSvc.On("GetMyVotes", mock.Anything, "user-1", "", 10).Return(expectedVotes, nil)

	req := httptest.NewRequest(http.MethodGet, "/votes/my", nil)
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetMyVotes(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualVotes []model.MyVote
	err := json.UnmarshalRead(rr.Body, &actualVotes)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedVotes, actualVotes)

	suite.mockVoteSvc.AssertExpectations(suite.T())
}

func (suite *GetMyVotesHandlerTestSuite) TestGetMyVotes_Unauthorized() {
	req := httptest.NewRequest(http.MethodGet, "/votes/my", nil)
	rr := httptest.NewRecorder()

	suite.handler.GetMyVotes(rr, req)

	assert.Equal(suite.T(), http.StatusUnauthorized, rr.Code)
}

func (suite *GetMyVotesHandlerTestSuite) TestGetMyVotes_ServiceError() {
	suite.mockVoteSvc.On("GetMyVotes", mock.Anything, "user-1", "", 10).Return(nil, errors.New("service error"))

	req := httptest.NewRequest(http.MethodGet, "/votes/my", nil)
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetMyVotes(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockVoteSvc.AssertExpectations(suite.T())
}

func TestGetMyVotesHandler(t *testing.T) {
	suite.Run(t, new(GetMyVotesHandlerTestSuite))
}
