package commenthandler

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

type ListCommentsHandlerTestSuite struct {
	suite.Suite
	handler        CommentHandlerInterface
	mockService    *MockService
	mockCommentSvc *MockCommentService
	mockCacheSvc   *MockCacheService
	mockVoteSvc    *MockVoteService
}

// local mock for VoteService used by comment handler tests
type MockVoteService struct {
	mock.Mock
}

func (m *MockVoteService) SetSvc(svc service.ServiceInterface) { m.Called(svc) }

func (m *MockVoteService) FindByUserAndQuestion(ctx context.Context, userId string, questionId string) (*model.Vote, error) {
	args := m.Called(ctx, userId, questionId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Vote), args.Error(1)
}

func (m *MockVoteService) SaveVote(ctx context.Context, userId string, questionId string, choiceId string) error {
	args := m.Called(ctx, userId, questionId, choiceId)
	return args.Error(0)
}

func (m *MockVoteService) GetMyVotes(ctx context.Context, userId string, before string, limit int) ([]model.MyVote, error) {
	args := m.Called(ctx, userId, before, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.MyVote), args.Error(1)
}

func (m *MockVoteService) GetVoters(ctx context.Context, userId, choiceId string, before string, after string, limit int) ([]model.VoteWithVoter, error) {
	args := m.Called(ctx, userId, choiceId, before, after, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.VoteWithVoter), args.Error(1)
}

func (m *MockVoteService) GetSimilarity(ctx context.Context, currentUserId string, userId string) (*model.SimilarityResponse, error) {
	args := m.Called(ctx, currentUserId, userId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.SimilarityResponse), args.Error(1)
}

func (suite *ListCommentsHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockCommentSvc = new(MockCommentService)
	suite.mockCacheSvc = new(MockCacheService)
	suite.mockVoteSvc = new(MockVoteService)
	suite.mockService.On("Comment").Return(suite.mockCommentSvc)
	suite.mockService.On("Cache").Return(suite.mockCacheSvc)
	suite.mockService.On("Vote").Return(suite.mockVoteSvc)
	suite.handler = New(suite.mockService)
}

func (suite *ListCommentsHandlerTestSuite) TestList_Success() {
	expectedComments := []*model.Comment{
		{Text: "comment 1"},
		{Text: "comment 2"},
	}
	suite.mockCommentSvc.On("List", mock.Anything, "user-1", model.QuestionType, "parent-1", "", 10).Return(expectedComments, nil)
	// Expect that Vote.FindByUserAndQuestion will be called and return a vote
	suite.mockVoteSvc.On("FindByUserAndQuestion", mock.Anything, "user-1", "parent-1").Return(&model.Vote{Choice: "c-1"}, nil)

	req := httptest.NewRequest(http.MethodGet, "/comment/question/parent-1", nil)
	req.SetPathValue("type", "question")
	req.SetPathValue("parent", "parent-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.List(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualComments []*model.Comment
	err := json.UnmarshalRead(rr.Body, &actualComments)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedComments, actualComments)

	suite.mockCommentSvc.AssertExpectations(suite.T())
}

func (suite *ListCommentsHandlerTestSuite) TestList_InvalidURL() {
	suite.mockCommentSvc.On("List", mock.Anything, "user-1", model.EntityType(""), "", "", 10).Return(nil, errors.New("service error"))

	req := httptest.NewRequest(http.MethodGet, "/comment/invalid", nil)
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.List(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
}

func (suite *ListCommentsHandlerTestSuite) TestList_ServiceError() {
	suite.mockCommentSvc.On("List", mock.Anything, "user-1", model.QuestionType, "parent-1", "", 10).Return(nil, errors.New("service error"))
	suite.mockVoteSvc.On("FindByUserAndQuestion", mock.Anything, "user-1", "parent-1").Return(&model.Vote{Choice: "c-1"}, nil)

	req := httptest.NewRequest(http.MethodGet, "/comment/question/parent-1", nil)
	req.SetPathValue("type", "question")
	req.SetPathValue("parent", "parent-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.List(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockCommentSvc.AssertExpectations(suite.T())
}

func TestListCommentsHandler(t *testing.T) {
	suite.Run(t, new(ListCommentsHandlerTestSuite))
}
