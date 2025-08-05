package votehandler

import (
	"context"
	"elek/api/pkg/model"
	"elek/api/pkg/service"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type MockVoteService struct {
	mock.Mock
}

func (m *MockVoteService) SetSvc(svc service.ServiceInterface) {
	m.Called(svc)
}

func (m *MockVoteService) SaveVote(userId string, questionId string, categoryId string, choiceId string) error {
	args := m.Called(userId, questionId, categoryId, choiceId)
	return args.Error(0)
}

func (m *MockVoteService) GetMyVotes(userId string, before string, limit int) ([]model.MyVote, error) {
	args := m.Called(userId, before, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.MyVote), args.Error(1)
}

func (m *MockVoteService) GetVoters(userId, choiceId string, before string, after string, limit int) ([]model.VoteWithVoter, error) {
	args := m.Called(userId, choiceId, before, after, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.VoteWithVoter), args.Error(1)
}

func (m *MockVoteService) FindByUserAndQuestion(userId string, questionId string) (*model.Vote, error) {
	args := m.Called(userId, questionId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Vote), args.Error(1)
}

func (m *MockVoteService) GetSimilarity(currentUserId string, userId string) (*model.SimilarityResponse, error) {
	args := m.Called(currentUserId, userId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.SimilarityResponse), args.Error(1)
}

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
	suite.mockVoteSvc.On("GetMyVotes", "user-1", "", 10).Return(expectedVotes, nil)

	req := httptest.NewRequest(http.MethodGet, "/votes/my", nil)
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetMyVotes(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualVotes []model.MyVote
	err := json.NewDecoder(rr.Body).Decode(&actualVotes)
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
	suite.mockVoteSvc.On("GetMyVotes", "user-1", "", 10).Return(nil, errors.New("service error"))

	req := httptest.NewRequest(http.MethodGet, "/votes/my", nil)
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetMyVotes(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockVoteSvc.AssertExpectations(suite.T())
}

func TestGetMyVotesHandler(t *testing.T) {
	suite.Run(t, new(GetMyVotesHandlerTestSuite))
}
