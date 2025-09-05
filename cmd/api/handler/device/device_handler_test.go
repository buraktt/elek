package devicehandler

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"elek/api/pkg/model"
	"elek/api/pkg/service"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

// MockDeviceTokenService is a mock for DeviceTokenServiceInterface
type MockDeviceTokenService struct {
	mock.Mock
}

func (m *MockDeviceTokenService) SetSvc(svc service.ServiceInterface) {
	m.Called(svc)
}

func (m *MockDeviceTokenService) Register(ctx context.Context, user, device, token, platform string) error {
	args := m.Called(ctx, user, device, token, platform)
	return args.Error(0)
}

func (m *MockDeviceTokenService) GetUserTokens(ctx context.Context, user string) ([]*model.DeviceToken, error) {
	args := m.Called(ctx, user)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]*model.DeviceToken), args.Error(1)
}

func (m *MockDeviceTokenService) UnregisterDevice(ctx context.Context, user, device string) error {
	args := m.Called(ctx, user, device)
	return args.Error(0)
}

func (m *MockDeviceTokenService) DeleteUserTokens(ctx context.Context, user string) error {
	args := m.Called(ctx, user)
	return args.Error(0)
}

// MockService is a mock for ServiceInterface
type MockService struct {
	mock.Mock
}

func (m *MockService) DeviceToken() service.DeviceTokenServiceInterface {
	args := m.Called()
	return args.Get(0).(service.DeviceTokenServiceInterface)
}

func (m *MockService) Notification() service.NotificationServiceInterface {
	args := m.Called()
	return args.Get(0).(service.NotificationServiceInterface)
}

// Implement other required methods with minimal mocks
func (m *MockService) Badge() service.BadgeServiceInterface {
	return nil
}

func (m *MockService) Reaction() service.ReactionServiceInterface {
	return nil
}

func (m *MockService) Vote() service.VoteServiceInterface {
	return nil
}

func (m *MockService) Comment() service.CommentServiceInterface {
	return nil
}

func (m *MockService) BlockedUser() service.BlockedUserServiceInterface {
	return nil
}

func (m *MockService) Chat() service.ChatServiceInterface {
	return nil
}

func (m *MockService) Following() service.FollowingServiceInterface {
	return nil
}

func (m *MockService) User() service.UserServiceInterface {
	return nil
}

func (m *MockService) Category() service.CategoryServiceInterface {
	return nil
}

func (m *MockService) Question() service.QuestionServiceInterface {
	return nil
}

func (m *MockService) Feed() service.FeedServiceInterface {
	return nil
}

func (m *MockService) Identity() service.IdentityServiceInterface {
	return nil
}

func (m *MockService) Consumer() service.ConsumerServiceInterface {
	return nil
}

func (m *MockService) Publisher() service.PublisherServiceInterface {
	return nil
}

func (m *MockService) Email() service.EmailServiceInterface {
	return nil
}

func (m *MockService) RefreshToken() service.RefreshTokenServiceInterface {
	return nil
}

func (m *MockService) S3() service.S3ServiceInterface {
	return nil
}

func (m *MockService) Qdrant() service.QdrantServiceInterface {
	return nil
}

func (m *MockService) Image() service.ImageServiceInterface {
	return nil
}

func (m *MockService) Cache() service.CacheServiceInterface {
	return nil
}

type DeviceHandlerTestSuite struct {
	suite.Suite
	handler       DeviceHandlerInterface
	mockService   *MockService
	mockDeviceSvc *MockDeviceTokenService
}

func (suite *DeviceHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockDeviceSvc = new(MockDeviceTokenService)
	suite.mockService.On("DeviceToken").Return(suite.mockDeviceSvc)
	suite.handler = New(suite.mockService)
}

func (suite *DeviceHandlerTestSuite) TestRegister_Success() {
	// Arrange
	reqBody := model.RegisterDeviceTokenRequest{
		DeviceToken: "token123",
		Device:      "device123",
		Platform:    "ios",
	}
	body, _ := json.Marshal(reqBody)

	suite.mockDeviceSvc.On("Register", mock.Anything, "user123", "device123", "token123", "ios").Return(nil)

	req := httptest.NewRequest(http.MethodPost, "/device/register", bytes.NewReader(body))
	req = req.WithContext(context.WithValue(req.Context(), model.UserIDKey, "user123"))
	rr := httptest.NewRecorder()

	// Act
	suite.handler.Register(rr, req)

	// Assert
	assert.Equal(suite.T(), http.StatusOK, rr.Code)
	assert.Equal(suite.T(), "application/json", rr.Header().Get("Content-Type"))
	assert.Equal(suite.T(), "{}", rr.Body.String())
	suite.mockDeviceSvc.AssertExpectations(suite.T())
}

func (suite *DeviceHandlerTestSuite) TestRegister_InvalidJSON() {
	// Arrange
	req := httptest.NewRequest(http.MethodPost, "/device/register", bytes.NewReader([]byte("invalid json")))
	req = req.WithContext(context.WithValue(req.Context(), model.UserIDKey, "user123"))
	rr := httptest.NewRecorder()

	// Act
	suite.handler.Register(rr, req)

	// Assert
	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *DeviceHandlerTestSuite) TestRegister_MissingDeviceToken() {
	// Arrange
	reqBody := model.RegisterDeviceTokenRequest{
		Device:   "device123",
		Platform: "ios",
	}
	body, _ := json.Marshal(reqBody)

	req := httptest.NewRequest(http.MethodPost, "/device/register", bytes.NewReader(body))
	req = req.WithContext(context.WithValue(req.Context(), model.UserIDKey, "user123"))
	rr := httptest.NewRecorder()

	// Act
	suite.handler.Register(rr, req)

	// Assert
	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *DeviceHandlerTestSuite) TestRegister_MissingDevice() {
	// Arrange
	reqBody := model.RegisterDeviceTokenRequest{
		DeviceToken: "token123",
		Platform:    "ios",
	}
	body, _ := json.Marshal(reqBody)

	req := httptest.NewRequest(http.MethodPost, "/device/register", bytes.NewReader(body))
	req = req.WithContext(context.WithValue(req.Context(), model.UserIDKey, "user123"))
	rr := httptest.NewRecorder()

	// Act
	suite.handler.Register(rr, req)

	// Assert
	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *DeviceHandlerTestSuite) TestRegister_ServiceError() {
	// Arrange
	reqBody := model.RegisterDeviceTokenRequest{
		DeviceToken: "token123",
		Device:      "device123",
		Platform:    "ios",
	}
	body, _ := json.Marshal(reqBody)

	suite.mockDeviceSvc.On("Register", mock.Anything, "user123", "device123", "token123", "ios").Return(errors.New("service error"))

	req := httptest.NewRequest(http.MethodPost, "/device/register", bytes.NewReader(body))
	req = req.WithContext(context.WithValue(req.Context(), model.UserIDKey, "user123"))
	rr := httptest.NewRecorder()

	// Act
	suite.handler.Register(rr, req)

	// Assert
	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockDeviceSvc.AssertExpectations(suite.T())
}

func (suite *DeviceHandlerTestSuite) TestGetUserDevices_Success() {
	// Arrange
	expectedDevices := []*model.DeviceToken{
		{ID: "1", User: "user123", Device: "device1", Token: "token1", Platform: "ios"},
		{ID: "2", User: "user123", Device: "device2", Token: "token2", Platform: "android"},
	}
	suite.mockDeviceSvc.On("GetUserTokens", mock.Anything, "user123").Return(expectedDevices, nil)

	req := httptest.NewRequest(http.MethodGet, "/device", nil)
	req = req.WithContext(context.WithValue(req.Context(), model.UserIDKey, "user123"))
	rr := httptest.NewRecorder()

	// Act
	suite.handler.GetUserDevices(rr, req)

	// Assert
	assert.Equal(suite.T(), http.StatusOK, rr.Code)
	assert.Equal(suite.T(), "application/json", rr.Header().Get("Content-Type"))

	var actualDevices []*model.DeviceToken
	err := json.Unmarshal(rr.Body.Bytes(), &actualDevices)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedDevices, actualDevices)
	suite.mockDeviceSvc.AssertExpectations(suite.T())
}

func (suite *DeviceHandlerTestSuite) TestGetUserDevices_ServiceError() {
	// Arrange
	suite.mockDeviceSvc.On("GetUserTokens", mock.Anything, "user123").Return(nil, errors.New("service error"))

	req := httptest.NewRequest(http.MethodGet, "/device", nil)
	req = req.WithContext(context.WithValue(req.Context(), model.UserIDKey, "user123"))
	rr := httptest.NewRecorder()

	// Act
	suite.handler.GetUserDevices(rr, req)

	// Assert
	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockDeviceSvc.AssertExpectations(suite.T())
}

func (suite *DeviceHandlerTestSuite) TestUnregisterDevice_Success() {
	// Arrange
	reqBody := map[string]string{"device": "device123"}
	body, _ := json.Marshal(reqBody)

	suite.mockDeviceSvc.On("UnregisterDevice", mock.Anything, "user123", "device123").Return(nil)

	req := httptest.NewRequest(http.MethodDelete, "/device/unregister", bytes.NewReader(body))
	req = req.WithContext(context.WithValue(req.Context(), model.UserIDKey, "user123"))
	rr := httptest.NewRecorder()

	// Act
	suite.handler.UnregisterDevice(rr, req)

	// Assert
	assert.Equal(suite.T(), http.StatusOK, rr.Code)
	assert.Equal(suite.T(), "application/json", rr.Header().Get("Content-Type"))
	assert.Equal(suite.T(), "{}", rr.Body.String())
	suite.mockDeviceSvc.AssertExpectations(suite.T())
}

func (suite *DeviceHandlerTestSuite) TestUnregisterDevice_InvalidJSON() {
	// Arrange
	req := httptest.NewRequest(http.MethodDelete, "/device/unregister", bytes.NewReader([]byte("invalid json")))
	req = req.WithContext(context.WithValue(req.Context(), model.UserIDKey, "user123"))
	rr := httptest.NewRecorder()

	// Act
	suite.handler.UnregisterDevice(rr, req)

	// Assert
	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *DeviceHandlerTestSuite) TestUnregisterDevice_MissingDevice() {
	// Arrange
	reqBody := map[string]string{}
	body, _ := json.Marshal(reqBody)

	req := httptest.NewRequest(http.MethodDelete, "/device/unregister", bytes.NewReader(body))
	req = req.WithContext(context.WithValue(req.Context(), model.UserIDKey, "user123"))
	rr := httptest.NewRecorder()

	// Act
	suite.handler.UnregisterDevice(rr, req)

	// Assert
	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *DeviceHandlerTestSuite) TestUnregisterDevice_ServiceError() {
	// Arrange
	reqBody := map[string]string{"device": "device123"}
	body, _ := json.Marshal(reqBody)

	suite.mockDeviceSvc.On("UnregisterDevice", mock.Anything, "user123", "device123").Return(errors.New("service error"))

	req := httptest.NewRequest(http.MethodDelete, "/device/unregister", bytes.NewReader(body))
	req = req.WithContext(context.WithValue(req.Context(), model.UserIDKey, "user123"))
	rr := httptest.NewRecorder()

	// Act
	suite.handler.UnregisterDevice(rr, req)

	// Assert
	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockDeviceSvc.AssertExpectations(suite.T())
}

func TestDeviceHandler(t *testing.T) {
	suite.Run(t, new(DeviceHandlerTestSuite))
}
