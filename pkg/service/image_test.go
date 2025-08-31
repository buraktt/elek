package service

import (
	"context"
	datamocks "elek/api/pkg/data/mocks"
	"elek/api/pkg/model"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type ImageServiceTestSuite struct {
	suite.Suite
	imageService  ImageServiceInterface
	mockData      *datamocks.MockData
	mockImageRepo *datamocks.MockImageRepository
}

func (suite *ImageServiceTestSuite) SetupTest() {
	suite.mockData = new(datamocks.MockData)
	suite.mockImageRepo = new(datamocks.MockImageRepository)

	suite.mockData.On("Image").Return(suite.mockImageRepo)

	suite.imageService = NewImageService(suite.mockData)
}

func (suite *ImageServiceTestSuite) TestCreateImage_Success() {
	img := &model.Image{ID: "img-1"}
	suite.mockImageRepo.On("Create", mock.Anything, mock.AnythingOfType("*model.Image")).Return(img, nil)

	createdImg, err := suite.imageService.CreateImage(context.Background(), "img-1", "user-1", "/path/to/img")

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), img, createdImg)
	suite.mockImageRepo.AssertExpectations(suite.T())
}

func (suite *ImageServiceTestSuite) TestGetImage_Success() {
	img := &model.Image{ID: "img-1"}
	suite.mockImageRepo.On("FindByID", mock.Anything, "img-1").Return(img, nil)

	foundImg, err := suite.imageService.GetImage(context.Background(), "img-1")

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), img, foundImg)
	suite.mockImageRepo.AssertExpectations(suite.T())
}

func (suite *ImageServiceTestSuite) TestUpdateImage_Success() {
	now := time.Now()
	img := &model.Image{ID: "img-1"}
	suite.mockImageRepo.On("Update", mock.Anything, "user-1", "img-1", true, mock.AnythingOfType("*time.Time"), (*string)(nil)).Return(img, nil)

	updatedImg, err := suite.imageService.UpdateImage(context.Background(), "user-1", "img-1", true, now, nil)

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), img, updatedImg)
	suite.mockImageRepo.AssertExpectations(suite.T())
}

func TestImageService(t *testing.T) {
	suite.Run(t, new(ImageServiceTestSuite))
}
