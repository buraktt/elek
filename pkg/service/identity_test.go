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
	"golang.org/x/crypto/bcrypt"
)

type IdentityServiceTestSuite struct {
	suite.Suite
	identityService  IdentityServiceInterface
	mockData         *datamocks.MockData
	mockIdentityRepo *datamocks.MockIdentityRepository
}

func (suite *IdentityServiceTestSuite) SetupTest() {
	suite.mockData = new(datamocks.MockData)
	suite.mockIdentityRepo = new(datamocks.MockIdentityRepository)

	suite.mockData.On("Identity").Return(suite.mockIdentityRepo)

	suite.identityService = NewIdentityService(suite.mockData)
}

func (suite *IdentityServiceTestSuite) TestCreate_Success() {
	suite.mockIdentityRepo.On("Create", mock.Anything, mock.AnythingOfType("*model.Identity")).Return(nil)

	err := suite.identityService.Create(context.Background(), "test@example.com", "user-1", "password123")

	assert.NoError(suite.T(), err)
	suite.mockIdentityRepo.AssertExpectations(suite.T())
}

func (suite *IdentityServiceTestSuite) TestLogin_Success() {
	hashedPassword, _ := bcrypt.GenerateFromPassword([]byte("password123"), bcrypt.DefaultCost)
	identity := &model.Identity{Identity: "test@example.com", Password: string(hashedPassword)}
	suite.mockIdentityRepo.On("FindByIdentity", mock.Anything, "test@example.com").Return(identity, nil)

	result, err := suite.identityService.Login(context.Background(), "test@example.com", "password123")

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), identity, result)
	suite.mockIdentityRepo.AssertExpectations(suite.T())
}

func (suite *IdentityServiceTestSuite) TestLogin_WrongPassword() {
	hashedPassword, _ := bcrypt.GenerateFromPassword([]byte("password123"), bcrypt.DefaultCost)
	identity := &model.Identity{Identity: "test@example.com", Password: string(hashedPassword)}
	suite.mockIdentityRepo.On("FindByIdentity", mock.Anything, "test@example.com").Return(identity, nil)

	result, err := suite.identityService.Login(context.Background(), "test@example.com", "wrongpassword")

	assert.NoError(suite.T(), err)
	assert.Nil(suite.T(), result)
	suite.mockIdentityRepo.AssertExpectations(suite.T())
}

func (suite *IdentityServiceTestSuite) TestLogin_NotFound() {
	suite.mockIdentityRepo.On("FindByIdentity", mock.Anything, "test@example.com").Return(nil, nil)

	result, err := suite.identityService.Login(context.Background(), "test@example.com", "password123")

	assert.NoError(suite.T(), err)
	assert.Nil(suite.T(), result)
	suite.mockIdentityRepo.AssertExpectations(suite.T())
}

func (suite *IdentityServiceTestSuite) TestLogin_Error() {
	suite.mockIdentityRepo.On("FindByIdentity", mock.Anything, "test@example.com").Return(nil, errors.New("db error"))

	_, err := suite.identityService.Login(context.Background(), "test@example.com", "password123")

	assert.Error(suite.T(), err)
	assert.Equal(suite.T(), "db error", err.Error())
	suite.mockIdentityRepo.AssertExpectations(suite.T())
}

func TestIdentityService(t *testing.T) {
	suite.Run(t, new(IdentityServiceTestSuite))
}
