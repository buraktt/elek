package service

import (
	"context"
	datamocks "elek/api/pkg/data/mocks"
	"elek/api/pkg/model"
	"os"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type CommentServiceTestSuite struct {
	suite.Suite
	commentService  CommentServiceInterface
	mockData        *datamocks.MockData
	mockCommentRepo *datamocks.MockCommentRepository
	mockVoteRepo    *datamocks.MockVoteRepository
	mockUserRepo    *datamocks.MockUserRepository
	mockFeedSvc     *MockFeedService
	mockService     *MockService
}

func (suite *CommentServiceTestSuite) SetupTest() {
	os.Setenv("S3_PUBLIC_URL", "https://example.com")

	suite.mockData = new(datamocks.MockData)
	suite.mockCommentRepo = new(datamocks.MockCommentRepository)
	suite.mockVoteRepo = new(datamocks.MockVoteRepository)
	suite.mockUserRepo = new(datamocks.MockUserRepository)
	suite.mockFeedSvc = new(MockFeedService)

	suite.mockData.On("Comment").Return(suite.mockCommentRepo)
	suite.mockData.On("Vote").Return(suite.mockVoteRepo)
	suite.mockData.On("User").Return(suite.mockUserRepo)

	suite.commentService = NewCommentService(suite.mockData)

	suite.mockService = new(MockService)
	suite.mockService.On("Feed").Return(suite.mockFeedSvc)

	suite.commentService.SetSvc(suite.mockService)
}

func (suite *CommentServiceTestSuite) TestCreate_Success() {
	suite.mockVoteRepo.On("FindByUserAndQuestion", mock.Anything, "user-1", "question-1").Return(&model.Vote{Choice: "choice-1"}, nil)
	suite.mockCommentRepo.On("Create", mock.Anything, mock.AnythingOfType("*model.Comment")).Return(nil)
	suite.mockUserRepo.On("FindByID", mock.Anything, "user-1").Return(&model.User{Name: "Test User"}, nil)
	suite.mockCommentRepo.On("IncrementCommentCount", mock.Anything, model.QuestionType, "question-1").Return(nil)
	suite.mockFeedSvc.On("Create", mock.Anything, mock.AnythingOfType("model.FeedItemDB")).Return(nil)

	comment, err := suite.commentService.Create(context.Background(), model.QuestionType, "question-1", "test comment", "user-1")

	assert.NoError(suite.T(), err)
	assert.NotNil(suite.T(), comment)
	assert.Equal(suite.T(), "test comment", comment.Text)

	time.Sleep(10 * time.Millisecond)

	suite.mockVoteRepo.AssertExpectations(suite.T())
	suite.mockCommentRepo.AssertExpectations(suite.T())
	suite.mockUserRepo.AssertExpectations(suite.T())
	suite.mockFeedSvc.AssertExpectations(suite.T())
}

func (suite *CommentServiceTestSuite) TestCreate_NoVote() {
	suite.mockVoteRepo.On("FindByUserAndQuestion", mock.Anything, "user-1", "question-1").Return(nil, nil)

	_, err := suite.commentService.Create(context.Background(), model.QuestionType, "question-1", "test comment", "user-1")

	assert.Error(suite.T(), err)
	assert.Equal(suite.T(), "user has not voted on this question", err.Error())
	suite.mockVoteRepo.AssertExpectations(suite.T())
}

func (suite *CommentServiceTestSuite) TestList_Success() {
	expectedComments := []*model.Comment{
		{ID: "comment-1", Text: "Comment 1"},
		{ID: "comment-2", Text: "Comment 2"},
	}
	suite.mockCommentRepo.On("List", mock.Anything, "user-1", model.QuestionType, "question-1", "", 10).Return(expectedComments, nil)

	comments, err := suite.commentService.List(context.Background(), "user-1", model.QuestionType, "question-1", "", 10)

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedComments, comments)
	suite.mockCommentRepo.AssertExpectations(suite.T())
}

func TestCommentService(t *testing.T) {
	suite.Run(t, new(CommentServiceTestSuite))
}
