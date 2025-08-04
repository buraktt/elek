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

type QuestionServiceTestSuite struct {
	suite.Suite
	questionService    QuestionServiceInterface
	mockData           *datamocks.MockData
	mockQuestionRepo   *datamocks.MockQuestionRepository
	mockUserRepo       *datamocks.MockUserRepository
}

func (suite *QuestionServiceTestSuite) SetupTest() {
	suite.mockData = new(datamocks.MockData)
	suite.mockQuestionRepo = new(datamocks.MockQuestionRepository)
	suite.mockUserRepo = new(datamocks.MockUserRepository)

	suite.mockData.On("Question").Return(suite.mockQuestionRepo)
	suite.mockData.On("User").Return(suite.mockUserRepo)

	suite.questionService = NewQuestionService(suite.mockData)
}

func (suite *QuestionServiceTestSuite) TestGetQuestion_Success() {
	ctx := context.WithValue(context.Background(), "userId", "user-1")
	expectedQuestion := &model.MyQuestion{Label: "Test Question"}
	suite.mockQuestionRepo.On("GetMyQuestion", ctx, "q-1", "user-1").Return(expectedQuestion, nil)

	q, err := suite.questionService.GetQuestion(ctx, "q-1")

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedQuestion, q)
	suite.mockQuestionRepo.AssertExpectations(suite.T())
}

func (suite *QuestionServiceTestSuite) TestGetNextQuestion_Success() {
	user := &model.User{Categories: []string{"cat-1"}}
	suite.mockUserRepo.On("FindByID", "user-1").Return(user, nil)
	expectedQuestion := &model.Question{Label: "Next Question"}
	suite.mockQuestionRepo.On("GetNextQuestion", mock.Anything, "user-1", "cat-1").Return(expectedQuestion, nil)

	q, err := suite.questionService.GetNextQuestion(context.Background(), "user-1")

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedQuestion, q)
	suite.mockUserRepo.AssertExpectations(suite.T())
	suite.mockQuestionRepo.AssertExpectations(suite.T())
}

func (suite *QuestionServiceTestSuite) TestGetNextQuestion_NoCategories() {
	user := &model.User{Categories: []string{}}
	suite.mockUserRepo.On("FindByID", "user-1").Return(user, nil)

	q, err := suite.questionService.GetNextQuestion(context.Background(), "user-1")

	assert.NoError(suite.T(), err)
	assert.Nil(suite.T(), q)
	suite.mockUserRepo.AssertExpectations(suite.T())
}

func (suite *QuestionServiceTestSuite) TestGetNextQuestion_NoMoreQuestions() {
	user := &model.User{Categories: []string{"cat-1", "cat-2"}}
	suite.mockUserRepo.On("FindByID", "user-1").Return(user, nil)
	suite.mockQuestionRepo.On("GetNextQuestion", mock.Anything, "user-1", mock.AnythingOfType("string")).Return(nil, nil)

	q, err := suite.questionService.GetNextQuestion(context.Background(), "user-1")

	assert.NoError(suite.T(), err)
	assert.Nil(suite.T(), q)
	suite.mockUserRepo.AssertExpectations(suite.T())
	// we expect it to be called twice, once for each category
	suite.mockQuestionRepo.AssertNumberOfCalls(suite.T(), "GetNextQuestion", 2)
}

func (suite *QuestionServiceTestSuite) TestGetQuestion_NotVoted() {
	ctx := context.WithValue(context.Background(), "userId", "user-1")
	suite.mockQuestionRepo.On("GetMyQuestion", ctx, "q-1", "user-1").Return(nil, nil)

	_, err := suite.questionService.GetQuestion(ctx, "q-1")

	assert.Error(suite.T(), err)
	assert.Equal(suite.T(), "NOT_VOTED", err.Error())
	suite.mockQuestionRepo.AssertExpectations(suite.T())
}

func TestQuestionService(t *testing.T) {
	suite.Run(t, new(QuestionServiceTestSuite))
}
