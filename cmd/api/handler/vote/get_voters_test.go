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

type GetVotersHandlerTestSuite struct {
	suite.Suite
	handler     VoteHandlerInterface
	mockService *MockService
	mockVoteSvc *MockVoteService
}

func (suite *GetVotersHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockVoteSvc = new(MockVoteService)
	suite.mockService.On("Vote").Return(suite.mockVoteSvc)
	suite.handler = New(suite.mockService)
}

func (suite *GetVotersHandlerTestSuite) TestGetVoters_Success() {
	expectedVoters := []model.VoteWithVoter{{ID: "voter-1"}}
	suite.mockVoteSvc.On("GetVoters", mock.Anything, "user-1", "choice-1", "", "", 10).Return(expectedVoters, nil)

	req := httptest.NewRequest(http.MethodGet, "/votes/choice-1/voters", nil)
	req.SetPathValue("choiceId", "choice-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetVoters(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualVoters []model.VoteWithVoter
	err := json.UnmarshalRead(rr.Body, &actualVoters)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedVoters, actualVoters)

	suite.mockVoteSvc.AssertExpectations(suite.T())
}

func (suite *GetVotersHandlerTestSuite) TestGetVoters_InvalidChoiceId() {
	req := httptest.NewRequest(http.MethodGet, "/votes//voters", nil)
	req.SetPathValue("choiceId", "")
	rr := httptest.NewRecorder()

	suite.handler.GetVoters(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *GetVotersHandlerTestSuite) TestGetVoters_ServiceError() {
	suite.mockVoteSvc.On("GetVoters", mock.Anything, "user-1", "choice-1", "", "", 10).Return(nil, errors.New("service error"))

	req := httptest.NewRequest(http.MethodGet, "/votes/choice-1/voters", nil)
	req.SetPathValue("choiceId", "choice-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetVoters(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockVoteSvc.AssertExpectations(suite.T())
}

func (suite *GetVotersHandlerTestSuite) TestGetVoters_WithAfter() {
	expectedVoters := []model.VoteWithVoter{{ID: "voter-1"}}
	suite.mockVoteSvc.On("GetVoters", mock.Anything, "user-1", "choice-1", "", "after-1", 10).Return(expectedVoters, nil)

	req := httptest.NewRequest(http.MethodGet, "/votes/choice-1/voters?after=after-1", nil)
	req.SetPathValue("choiceId", "choice-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetVoters(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)
	suite.mockVoteSvc.AssertExpectations(suite.T())
}

func (suite *GetVotersHandlerTestSuite) TestGetVoters_WithBefore() {
	expectedVoters := []model.VoteWithVoter{{ID: "voter-1"}}
	suite.mockVoteSvc.On("GetVoters", mock.Anything, "user-1", "choice-1", "before-1", "", 10).Return(expectedVoters, nil)

	req := httptest.NewRequest(http.MethodGet, "/votes/choice-1/voters?before=before-1", nil)
	req.SetPathValue("choiceId", "choice-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetVoters(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)
	suite.mockVoteSvc.AssertExpectations(suite.T())
}

func TestGetVotersHandler(t *testing.T) {
	suite.Run(t, new(GetVotersHandlerTestSuite))
}
