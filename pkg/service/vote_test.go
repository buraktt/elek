package service

import (
	"context"
	datamocks "elek/api/pkg/data/mocks"
	"elek/api/pkg/model"
	"errors"
	"fmt"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type VoteServiceTestSuite struct {
	suite.Suite
	voteService      VoteServiceInterface
	mockData         *datamocks.MockData
	mockVoteRepo     *datamocks.MockVoteRepository
	mockQuestionRepo *datamocks.MockQuestionRepository
	mockUserRepo     *datamocks.MockUserRepository
	mockFeedSvc      *MockFeedService
	mockQdrantSvc    *MockQdrantService
	mockCacheSvc     *MockCacheService
	mockService      *MockService
}

func (suite *VoteServiceTestSuite) SetupTest() {
	suite.mockData = new(datamocks.MockData)
	suite.mockVoteRepo = new(datamocks.MockVoteRepository)
	suite.mockQuestionRepo = new(datamocks.MockQuestionRepository)
	suite.mockUserRepo = new(datamocks.MockUserRepository)
	suite.mockFeedSvc = new(MockFeedService)
	suite.mockQdrantSvc = new(MockQdrantService)
	suite.mockCacheSvc = new(MockCacheService)

	suite.mockData.On("Vote").Return(suite.mockVoteRepo)
	suite.mockData.On("Question").Return(suite.mockQuestionRepo)
	suite.mockData.On("User").Return(suite.mockUserRepo)

	suite.voteService = NewVoteService(suite.mockData)

	suite.mockService = new(MockService)
	suite.mockService.On("Feed").Return(suite.mockFeedSvc)
	suite.mockService.On("Qdrant").Return(suite.mockQdrantSvc)
	suite.mockService.On("Cache").Return(suite.mockCacheSvc)

	suite.voteService.SetSvc(suite.mockService)
}

func (suite *VoteServiceTestSuite) TestSaveVote_Success() {
	suite.mockVoteRepo.On("SaveVote", mock.Anything, "user-1", "question-1", "choice-1").Return(nil)
	suite.mockQuestionRepo.On("GetQuestion", mock.Anything, "question-1").Return(&model.Question{Category: "other"}, nil)
	suite.mockFeedSvc.On("Create", mock.Anything, mock.AnythingOfType("model.FeedItemDB")).Return(nil)
	suite.mockQdrantSvc.On("UpdateUserVector", mock.Anything, "user-1", "question-1", "choice-1").Return(nil)
	suite.mockCacheSvc.On("Incr", mock.Anything, fmt.Sprintf(model.UserVoteCountCacheKey, "user-1")).Return(int64(2), nil)

	err := suite.voteService.SaveVote(context.Background(), "user-1", "question-1", "choice-1")

	assert.NoError(suite.T(), err)

	time.Sleep(10 * time.Millisecond)

	suite.mockVoteRepo.AssertExpectations(suite.T())
	suite.mockQuestionRepo.AssertExpectations(suite.T())
	suite.mockFeedSvc.AssertExpectations(suite.T())
	suite.mockQdrantSvc.AssertExpectations(suite.T())
}

func (suite *VoteServiceTestSuite) TestSaveVote_Error() {
	suite.mockVoteRepo.On("SaveVote", mock.Anything, "user-1", "question-1", "choice-1").Return(errors.New("db error"))

	err := suite.voteService.SaveVote(context.Background(), "user-1", "question-1", "choice-1")

	assert.Error(suite.T(), err)
	assert.Equal(suite.T(), "db error", err.Error())
	suite.mockVoteRepo.AssertExpectations(suite.T())
	suite.mockFeedSvc.AssertNotCalled(suite.T(), "Create")
	suite.mockQdrantSvc.AssertNotCalled(suite.T(), "UpdateUserVector")
}

func (suite *VoteServiceTestSuite) TestGetMyVotes_Success() {
	expectedVotes := []model.MyVote{
		{QuestionId: "q-1"},
		{QuestionId: "q-2"},
	}
	suite.mockVoteRepo.On("GetMyVotes", mock.Anything, "user-1", "", 10).Return(expectedVotes, nil)

	votes, err := suite.voteService.GetMyVotes(context.Background(), "user-1", "", 10)

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedVotes, votes)
	suite.mockVoteRepo.AssertExpectations(suite.T())
}

func (suite *VoteServiceTestSuite) TestSaveVote_Cache() {
	suite.mockVoteRepo.On("SaveVote", mock.Anything, "user-1", "question-1", "choice-1").Return(nil)
	suite.mockQuestionRepo.On("GetQuestion", mock.Anything, "question-1").Return(&model.Question{Category: "other"}, nil)
	suite.mockFeedSvc.On("Create", mock.Anything, mock.AnythingOfType("model.FeedItemDB")).Return(nil)
	suite.mockQdrantSvc.On("UpdateUserVector", mock.Anything, "user-1", "question-1", "choice-1").Return(nil)
	suite.mockCacheSvc.On("Incr", mock.Anything, fmt.Sprintf(model.UserVoteCountCacheKey, "user-1")).Return(int64(1), nil)
	suite.mockCacheSvc.On("Expire", mock.Anything, fmt.Sprintf(model.UserVoteCountCacheKey, "user-1"), 24*time.Hour).Return(nil)

	err := suite.voteService.SaveVote(context.Background(), "user-1", "question-1", "choice-1")

	assert.NoError(suite.T(), err)

	time.Sleep(10 * time.Millisecond)

	suite.mockCacheSvc.AssertExpectations(suite.T())
}

func TestVoteService(t *testing.T) {
	suite.Run(t, new(VoteServiceTestSuite))
}
