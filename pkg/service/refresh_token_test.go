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

type RefreshTokenServiceTestSuite struct {
	suite.Suite
	refreshTokenService  RefreshTokenServiceInterface
	mockData             *datamocks.MockData
	mockRefreshTokenRepo *datamocks.MockRefreshTokenRepository
}

func (suite *RefreshTokenServiceTestSuite) SetupTest() {
	suite.mockData = new(datamocks.MockData)
	suite.mockRefreshTokenRepo = new(datamocks.MockRefreshTokenRepository)

	suite.mockData.On("RefreshToken").Return(suite.mockRefreshTokenRepo)

	suite.refreshTokenService = NewRefreshTokenService(suite.mockData)
}

func (suite *RefreshTokenServiceTestSuite) TestCreate_Success() {
	suite.mockRefreshTokenRepo.On("Create", mock.Anything, mock.AnythingOfType("*model.RefreshToken")).Return(nil)

	token, err := suite.refreshTokenService.Create(context.Background(), "user-1", "test-agent")

	assert.NoError(suite.T(), err)
	assert.NotEmpty(suite.T(), token)
	suite.mockRefreshTokenRepo.AssertExpectations(suite.T())
}

func (suite *RefreshTokenServiceTestSuite) TestValidate_Success() {
	token := &model.RefreshToken{UserID: "user-1"}
	suite.mockRefreshTokenRepo.On("FindByID", mock.Anything, "valid-token").Return(token, nil)

	userID, err := suite.refreshTokenService.Validate(context.Background(), "valid-token")

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), "user-1", userID)
	suite.mockRefreshTokenRepo.AssertExpectations(suite.T())
}

func (suite *RefreshTokenServiceTestSuite) TestValidate_NotFound() {
	suite.mockRefreshTokenRepo.On("FindByID", mock.Anything, "invalid-token").Return(nil, nil)

	_, err := suite.refreshTokenService.Validate(context.Background(), "invalid-token")

	assert.Error(suite.T(), err)
	assert.IsType(suite.T(), &ErrInvalidRefreshToken{}, err)
	suite.mockRefreshTokenRepo.AssertExpectations(suite.T())
}

func (suite *RefreshTokenServiceTestSuite) TestValidate_Error() {
	suite.mockRefreshTokenRepo.On("FindByID", mock.Anything, "error-token").Return(nil, errors.New("db error"))

	_, err := suite.refreshTokenService.Validate(context.Background(), "error-token")

	assert.Error(suite.T(), err)
	assert.Equal(suite.T(), "db error", err.Error())
	suite.mockRefreshTokenRepo.AssertExpectations(suite.T())
}

func TestRefreshTokenService(t *testing.T) {
	suite.Run(t, new(RefreshTokenServiceTestSuite))
}
