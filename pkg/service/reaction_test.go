package service

import (
	"context"
	datamocks "elek/api/pkg/data/mocks"
	"elek/api/pkg/model"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type ReactionServiceTestSuite struct {
	suite.Suite
	reactionService    ReactionServiceInterface
	mockData           *datamocks.MockData
	mockReactionRepo   *datamocks.MockReactionRepository
	mockQuestionSvc    *MockQuestionService
	mockUserSvc        *MockUserService
	mockCommentSvc     *MockCommentService
	mockService        *MockService
}

func (suite *ReactionServiceTestSuite) SetupTest() {
	suite.mockData = new(datamocks.MockData)
	suite.mockReactionRepo = new(datamocks.MockReactionRepository)
	suite.mockQuestionSvc = new(MockQuestionService)
	suite.mockUserSvc = new(MockUserService)
	suite.mockCommentSvc = new(MockCommentService)

	suite.mockData.On("Reaction").Return(suite.mockReactionRepo)

	suite.reactionService = NewReactionService(suite.mockData)

	suite.mockService = new(MockService)
	suite.mockService.On("Question").Return(suite.mockQuestionSvc)
	suite.mockService.On("User").Return(suite.mockUserSvc)
	suite.mockService.On("Comment").Return(suite.mockCommentSvc)

	suite.reactionService.SetSvc(suite.mockService)
}

func (suite *ReactionServiceTestSuite) TestCreateReaction_LikeQuestion_New() {
	suite.mockReactionRepo.On("CreateReaction", mock.Anything, mock.AnythingOfType("*model.Reaction")).Return(nil, nil)
	suite.mockQuestionSvc.On("IncrementLikes", mock.Anything, "question-1").Return(&model.Question{Likes: 1, Dislikes: 0}, nil)

	res, err := suite.reactionService.CreateReaction(context.Background(), "user-1", model.ReactionTypeQuestion, "question-1", model.ReactionLike)

	assert.NoError(suite.T(), err)
	assert.NotNil(suite.T(), res)
	assert.Equal(suite.T(), 1, res.Likes)
	suite.mockReactionRepo.AssertExpectations(suite.T())
	suite.mockQuestionSvc.AssertExpectations(suite.T())
}

func (suite *ReactionServiceTestSuite) TestCreateReaction_LikeQuestion_Update() {
	prevReaction := &model.Reaction{Reaction: model.ReactionDislike}
	suite.mockReactionRepo.On("CreateReaction", mock.Anything, mock.AnythingOfType("*model.Reaction")).Return(prevReaction, nil)
	suite.mockQuestionSvc.On("IncrementLikes", mock.Anything, "question-1").Return(&model.Question{Likes: 1, Dislikes: 1}, nil)
	suite.mockQuestionSvc.On("DecrementDislikes", mock.Anything, "question-1").Return(&model.Question{Likes: 1, Dislikes: 0}, nil)

	res, err := suite.reactionService.CreateReaction(context.Background(), "user-1", model.ReactionTypeQuestion, "question-1", model.ReactionLike)

	assert.NoError(suite.T(), err)
	assert.NotNil(suite.T(), res)
	assert.Equal(suite.T(), 1, res.Likes)
	assert.Equal(suite.T(), 0, res.Dislikes)
	suite.mockReactionRepo.AssertExpectations(suite.T())
	suite.mockQuestionSvc.AssertExpectations(suite.T())
}

func (suite *ReactionServiceTestSuite) TestDeleteReaction_Success() {
	reaction := &model.Reaction{User: "user-1", Type: model.ReactionTypeQuestion, Parent: "question-1", Reaction: model.ReactionLike}
	suite.mockReactionRepo.On("GetReaction", mock.Anything, "reaction-1").Return(reaction, nil)
	suite.mockReactionRepo.On("DeleteReaction", mock.Anything, "reaction-1").Return(nil)
	suite.mockQuestionSvc.On("DecrementLikes", mock.Anything, "question-1").Return(&model.Question{}, nil)

	err := suite.reactionService.DeleteReaction(context.Background(), "user-1", "reaction-1")

	assert.NoError(suite.T(), err)
	suite.mockReactionRepo.AssertExpectations(suite.T())
	suite.mockQuestionSvc.AssertExpectations(suite.T())
}

func (suite *ReactionServiceTestSuite) TestDeleteReaction_NotOwner() {
	reaction := &model.Reaction{User: "user-2"}
	suite.mockReactionRepo.On("GetReaction", mock.Anything, "reaction-1").Return(reaction, nil)

	err := suite.reactionService.DeleteReaction(context.Background(), "user-1", "reaction-1")

	assert.Error(suite.T(), err)
	assert.Equal(suite.T(), "user is not the owner of the reaction", err.Error())
	suite.mockReactionRepo.AssertExpectations(suite.T())
}

func TestReactionService(t *testing.T) {
	suite.Run(t, new(ReactionServiceTestSuite))
}
