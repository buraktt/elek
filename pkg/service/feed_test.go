package service

import (
	"context"
	datamocks "elek/api/pkg/data/mocks"
	"elek/api/pkg/model"
	"errors"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type FeedServiceTestSuite struct {
	suite.Suite
	feedService  FeedServiceInterface
	mockData     *datamocks.MockData
	mockFeedRepo *datamocks.MockFeedRepository
}

func (suite *FeedServiceTestSuite) SetupTest() {
	suite.mockData = new(datamocks.MockData)
	suite.mockFeedRepo = new(datamocks.MockFeedRepository)

	suite.mockData.On("Feed").Return(suite.mockFeedRepo)

	suite.feedService = NewFeedService(suite.mockData)
}

func (suite *FeedServiceTestSuite) TestCreate_Success() {
	feedItem := model.FeedItemDB{Type: "vote"}
	suite.mockFeedRepo.On("Create", mock.Anything, feedItem).Return(nil)

	err := suite.feedService.Create(context.Background(), feedItem)

	assert.NoError(suite.T(), err)
	suite.mockFeedRepo.AssertExpectations(suite.T())
}

func (suite *FeedServiceTestSuite) TestList_Success() {
	expectedFeed := []model.FeedItemResponse{
		{Type: "vote"},
		{Type: "comment"},
	}
	suite.mockFeedRepo.On("List", mock.Anything, "user-1", "", "", 10).Return(expectedFeed, nil)

	feed, err := suite.feedService.List(context.Background(), "user-1", "", "", 10)

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedFeed, feed)
	suite.mockFeedRepo.AssertExpectations(suite.T())
}

func (suite *FeedServiceTestSuite) TestList_Error() {
	suite.mockFeedRepo.On("List", mock.Anything, "user-1", "", "", 10).Return(nil, errors.New("db error"))

	_, err := suite.feedService.List(context.Background(), "user-1", "", "", 10)

	assert.Error(suite.T(), err)
	assert.Equal(suite.T(), "db error", err.Error())
	suite.mockFeedRepo.AssertExpectations(suite.T())
}

func TestFeedService(t *testing.T) {
	suite.Run(t, new(FeedServiceTestSuite))
}
