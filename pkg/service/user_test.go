package service

import (
	"context"
	datamocks "elek/api/pkg/data/mocks"
	"elek/api/pkg/model"
	"errors"
	"os"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type UserServiceTestSuite struct {
	suite.Suite
	userService      UserServiceInterface
	mockData         *datamocks.MockData
	mockUserRepo     *datamocks.MockUserRepository
	mockIdentity     *MockIdentityService
	mockRefreshToken *MockRefreshTokenService
	mockService      *MockService
}

func (suite *UserServiceTestSuite) SetupTest() {
	os.Setenv("JWT_PRIVATE_KEY", "LS0tLS1CRUdJTiBQUklWQVRFIEtFWS0tLS0tCk1JSUV2Z0lCQURBTkJna3Foa2lHOXcwQkFRRUZBQVNDQktnd2dnU2tBZ0VBQW9JQkFRQ212TS9IdmNMaEowWHoKK2VHbnBEK0tuVGJFRys1aTJ0UGdqTVZjWXc3RmEwT3NCeFZDWnhTTGRHQnZSN284WGNnZFp1RVo3eFJGQW5JcgpHcmZDYXFOcFZwMm53Q2hLNnExdE5lbUZXK3RxQnZJbkhuTjdwU1EwMlhBSCtyNXY5bU1VazVNMUxITWNnY1NECllRWUVGS2Rhd3hEVlBBOUh3NmkxZnhFR2FWN3UzdUJnQTBqdGdPSkdyT3dHOW1PQllZbTQwSms2RHZYTnY3N3kKRGRiMlppVURrbXZVWXBBU0xobWJNK1I4YmJabkFnaHVhZCtxWXlmSklpOWp3clRnWFR4MHpBUjJ2L0tITjVnegpzSXJ1TVpORDVOOEhFL3ZyVGQwNG1YWTRDd2krcmhMQ2YyVzUyenhuR203QTdHUEZpNUVNRFFSUThmeHNJYWtyCnpVVzU3UVd6QWdNQkFBRUNnZ0VBQUtGcWZieGd6aDRxWnc1S1dxcHdnbWlFSDZ0bFh1S3A5aDdzMDNrZEYxcGMKL1ZFTTM3S1R3cy9wV2gwTGZoVklDa2hzZXluS3lmOWFOQ3lHaGw4d2lBSkhyVmlPTG5PdHZUY25laFYyRWZGbwpjcS9Cb0dBOXFmb3FoaC9lSHRQdjNhWTRqUi9DYUZpd25XTTlYOEErUG5CMHZLeGNveGtCSnlmakJoaFpsTGlwCnp6OFVOOGlweFN3eHRNMDBpRWN1V0JHU2FJbG1kZlF6VnNvNExHK1ZrWHB4Z3dRbXZPWTViNTJEVjN1RkgwUkQKdzJjT2lnMG9KRlkzZ0hmSVljelA2NEZzRVREQjZWc29US3dITFJ2VS9IdVZ4bUhDbTFFdlNaaUV2ZGlSbE9nNgoxQmNZUnNSc0xUbDJxcithNDltcHNQYWFIemdMb3hvTVFWeWF5dVQvdFFLQmdRRGlCOFIyK3l1K2dCLy9rTjFFCnF1NVNxVFdreVI0MXlVaU8reXYxMnhyVDliQ1IzTGg2MmtyeHFDdU01KytEOXM2ZzJFYno0YnFYbnJJemZRSmgKNFVuRHdHY1FmWmQrWjUvNkZEd080blN5dFduVkVLejE2MlZIRjY4VU1uRmprMXJRemxrL01TUDY0WmpLNG55SwpLejhGR3pmN0FTSk50dm5xMnFWQU1kZGMvUUtCZ1FDODJISlZHZUU0bXEvVEtJdkhEZFpBbmJrYlBLRTNJVGk4ClNKanI5dC9pb3NtV1djeHNuMlRLSGNmVHRnalpUdXM5UEJ4d2FBd0xGLzErTlBZeFZ3Vk1wZXlKK3JkcGdTS1AKcW1TaGIyakQvMWZURS9vN0hlaE9aSm9uSElWbnU4bjUxVDFiaDNveWtHRTIySG1GSG5aV25RaEFhbEtyK1NPVwpUQ0xlbitMRWJ3S0JnUUN4aWZKYWxwMWNpOTBXYTU0eGNxV3h6ZkV4MXp0Z2VoTUJJKzc2dFRoVVp2WmpDK0RuCnRwRUpVZE9yWVA2MFErYzNWY29kaEIrQk9vaTBncXVkWUUwRmNocENUTFB5K01naXNVUWZXT2JhL0QzOXVwUncKc1k0aWtrclY3VzA5RHFCVnhNODdJSWtuWlk0VFJtVVdUak80K2hFMW1rVnNqNTJzU0VObXNmOThyUUtCZ1FDcwpId2ZPWXdFeFMyUVlMT3VCcVMzdnhSSVRMaWF1amR3ZFdIbnhFQm10Z3J3RUNxTFZHazZPSGFpbFlWUWRaTjNwCitTRGVueWJpOGFHOVoxNUJTRlJ2TVFnd0Z0RVhHM2s1d285bnlKaVBrK3NqV3lFR3d0S2FxUDBMeXVZWXowTmYKTDZsMkJEd3ZYQU1QTHkxTFZLRjlmakVvTFFCZStId2tJQTdrSkl4V2h3S0JnR294UUdNVHpIaXViNnp0SXVOaQowSmhRV1lvS2JGL2RLOWdoOUs2Z0VNTjBpV3RvZUdpUnh1ME9xVjBXbE11czlJZ2JNV29GMTV2Sm9LSDA2clBYCmF5Y1huV1VLeHdSNi9lbmhtRzZSY285VU9PZllNTkg2bTdLRXZBVkdwZWFWSDR2dTBmeXU0aHJac3dBMCthUjUKbXk3UE9RZGF4SnRRL2t3dmVDUDBNcjZHCi0tLS0tRU5EIFBSSVZBVEUgS0VZLS0tLS0K")
	os.Setenv("JWT_PUBLIC_KEY", "LS0tLS1CRUdJTiBQVUJMSUMgS0VZLS0tLS0KTUlJQklqQU5CZ2txaGtpRzl3MEJBUUVGQUFPQ0FROEFNSUlCQ2dLQ0FRRUFwcnpQeDczQzRTZEY4L25ocDZRLwppcDAyeEJ2dVl0clQ0SXpGWEdNT3hXdERyQWNWUW1jVWkzUmdiMGU2UEYzSUhXYmhHZThVUlFKeUt4cTN3bXFqCmFWYWRwOEFvU3VxdGJUWHBoVnZyYWdieUp4NXplNlVrTk5sd0IvcStiL1pqRkpPVE5TeHpISUhFZzJFR0JCU24KV3NNUTFUd1BSOE9vdFg4UkJtbGU3dDdnWUFOSTdZRGlScXpzQnZaamdXR0p1TkNaT2c3MXpiKys4ZzNXOW1ZbApBNUpyMUdLUUVpNFptelBrZkcyMlp3SUlibW5mcW1NbnlTSXZZOEswNEYwOGRNd0Vkci95aHplWU03Q0s3akdUClErVGZCeFA3NjAzZE9KbDJPQXNJdnE0U3duOWx1ZHM4WnhwdXdPeGp4WXVSREEwRVVQSDhiQ0dwSzgxRnVlMEYKc3dJREFRQUIKLS0tLS1FTkQgUFVCTElDIEtFWS0tLS0tCg==")
	suite.mockData = new(datamocks.MockData)
	suite.mockUserRepo = new(datamocks.MockUserRepository)
	suite.mockIdentity = new(MockIdentityService)
	suite.mockRefreshToken = new(MockRefreshTokenService)

	suite.mockData.On("User").Return(suite.mockUserRepo)

	suite.userService = NewUserService(suite.mockData)

	// Mock the service container
	suite.mockService = new(MockService)
	suite.mockService.On("Identity").Return(suite.mockIdentity)
	suite.mockService.On("RefreshToken").Return(suite.mockRefreshToken)

	// Set the mocked service container on the user service
	suite.userService.SetSvc(suite.mockService)
}

func (suite *UserServiceTestSuite) TestRegister_Success() {
	suite.mockIdentity.On("FindByIdentity", mock.Anything, "test@example.com").Return(nil, nil)
	suite.mockUserRepo.On("Create", mock.Anything, mock.AnythingOfType("*model.User")).Return("new-user-id", nil)
	suite.mockIdentity.On("Create", mock.Anything, "test@example.com", "new-user-id", "123456").Return(nil)

	userID, err := suite.userService.Register(context.Background(), "test@example.com")

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), "new-user-id", userID)
	suite.mockIdentity.AssertExpectations(suite.T())
	suite.mockUserRepo.AssertExpectations(suite.T())
}

func (suite *UserServiceTestSuite) TestRegister_UserAlreadyExists() {
	suite.mockIdentity.On("FindByIdentity", mock.Anything, "test@example.com").Return(&model.Identity{}, nil)

	userID, err := suite.userService.Register(context.Background(), "test@example.com")

	assert.NoError(suite.T(), err)
	assert.Empty(suite.T(), userID)
	suite.mockIdentity.AssertExpectations(suite.T())
}

func (suite *UserServiceTestSuite) TestRegister_InvalidEmail() {
	userID, err := suite.userService.Register(context.Background(), "invalid-email")

	assert.Error(suite.T(), err)
	assert.Equal(suite.T(), model.ErrInvalidEmail, err)
	assert.Empty(suite.T(), userID)
}

func (suite *UserServiceTestSuite) TestLoginWithEmail_Success() {
	suite.mockIdentity.On("Login", mock.Anything, "test@example.com", "password123").Return(&model.Identity{User: "user-123"}, nil)
	suite.mockRefreshToken.On("Create", mock.Anything, "user-123", "test-agent").Return("new-refresh-token", nil)

	accessToken, refreshToken, err := suite.userService.LoginWithEmail(context.Background(), "test@example.com", "password123", "test-agent")

	assert.NoError(suite.T(), err)
	assert.NotEmpty(suite.T(), accessToken)
	assert.Equal(suite.T(), "new-refresh-token", refreshToken)
	suite.mockIdentity.AssertExpectations(suite.T())
	suite.mockRefreshToken.AssertExpectations(suite.T())
}

func (suite *UserServiceTestSuite) TestLoginWithEmail_InvalidCredentials() {
	suite.mockIdentity.On("Login", mock.Anything, "test@example.com", "wrong-password").Return(nil, nil)

	accessToken, refreshToken, err := suite.userService.LoginWithEmail(context.Background(), "test@example.com", "wrong-password", "test-agent")

	assert.Error(suite.T(), err)
	assert.Equal(suite.T(), model.ErrInvalidCredentials, err)
	assert.Empty(suite.T(), accessToken)
	assert.Empty(suite.T(), refreshToken)
	suite.mockIdentity.AssertExpectations(suite.T())
}

func (suite *UserServiceTestSuite) TestLoginWithEmail_RefreshTokenError() {
	suite.mockIdentity.On("Login", mock.Anything, "test@example.com", "password123").Return(&model.Identity{User: "user-123"}, nil)
	suite.mockRefreshToken.On("Create", mock.Anything, "user-123", "test-agent").Return("", errors.New("token error"))

	accessToken, refreshToken, err := suite.userService.LoginWithEmail(context.Background(), "test@example.com", "password123", "test-agent")

	assert.Error(suite.T(), err)
	assert.Equal(suite.T(), "token error", err.Error())
	assert.Empty(suite.T(), accessToken)
	assert.Empty(suite.T(), refreshToken)
	suite.mockIdentity.AssertExpectations(suite.T())
	suite.mockRefreshToken.AssertExpectations(suite.T())
}

func TestUserService(t *testing.T) {
	suite.Run(t, new(UserServiceTestSuite))
}
