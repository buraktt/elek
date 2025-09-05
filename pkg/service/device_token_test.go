package service

import (
	"context"
	"elek/api/pkg/data/mocks"
	"elek/api/pkg/model"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type DeviceTokenServiceTestSuite struct {
	suite.Suite
	deviceTokenService  DeviceTokenServiceInterface
	mockData            *mocks.MockData
	mockDeviceTokenRepo *mocks.MockDeviceTokenRepository
}

func (suite *DeviceTokenServiceTestSuite) SetupTest() {
	suite.mockData = new(mocks.MockData)
	suite.mockDeviceTokenRepo = new(mocks.MockDeviceTokenRepository)

	suite.mockData.On("DeviceToken").Return(suite.mockDeviceTokenRepo)

	suite.deviceTokenService = NewDeviceTokenService(suite.mockData)
}

func TestDeviceTokenServiceTestSuite(t *testing.T) {
	suite.Run(t, new(DeviceTokenServiceTestSuite))
}

func (suite *DeviceTokenServiceTestSuite) TestRegister() {
	suite.mockDeviceTokenRepo.On("Upsert", mock.Anything, "user-123", "device-123", "token-123", "ios").Return(nil)

	err := suite.deviceTokenService.Register(context.Background(), "user-123", "device-123", "token-123", "ios")

	assert.NoError(suite.T(), err)
	suite.mockDeviceTokenRepo.AssertExpectations(suite.T())
}

func (suite *DeviceTokenServiceTestSuite) TestGetUserTokens() {
	expectedTokens := []*model.DeviceToken{
		{ID: "1", User: "user-123", Device: "device1", Token: "token1", Platform: "ios"},
		{ID: "2", User: "user-123", Device: "device2", Token: "token2", Platform: "android"},
	}
	suite.mockDeviceTokenRepo.On("FindByUser", mock.Anything, "user-123").Return(expectedTokens, nil)

	tokens, err := suite.deviceTokenService.GetUserTokens(context.Background(), "user-123")

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedTokens, tokens)
	suite.mockDeviceTokenRepo.AssertExpectations(suite.T())
}

func (suite *DeviceTokenServiceTestSuite) TestUnregisterDevice() {
	suite.mockDeviceTokenRepo.On("DeleteByUserAndDevice", mock.Anything, "user-123", "device-123").Return(nil)

	err := suite.deviceTokenService.UnregisterDevice(context.Background(), "user-123", "device-123")

	assert.NoError(suite.T(), err)
	suite.mockDeviceTokenRepo.AssertExpectations(suite.T())
}

func (suite *DeviceTokenServiceTestSuite) TestDeleteUserTokens() {
	suite.mockDeviceTokenRepo.On("DeleteByUser", mock.Anything, "user-123").Return(nil)

	err := suite.deviceTokenService.DeleteUserTokens(context.Background(), "user-123")

	assert.NoError(suite.T(), err)
	suite.mockDeviceTokenRepo.AssertExpectations(suite.T())
}
