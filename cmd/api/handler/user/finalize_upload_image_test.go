package userhandler

import (
	"bytes"
	"context"
	"elek/api/pkg/model"
	"elek/api/pkg/service"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type MockUserService struct {
	mock.Mock
}

func (m *MockUserService) GetCategoriesByUser(userID string) ([]string, error) {
	args := m.Called(userID)
	return args.Get(0).([]string), args.Error(1)
}

func (m *MockUserService) SetSvc(svc service.ServiceInterface) {
	m.Called(svc)
}

func (m *MockUserService) Register(email string) (string, error) {
	args := m.Called(email)
	return args.String(0), args.Error(1)
}

func (m *MockUserService) LoginWithEmail(email, password string, userAgent string) (string, string, error) {
	args := m.Called(email, password, userAgent)
	return args.String(0), args.String(1), args.Error(2)
}

func (m *MockUserService) RefreshAccessToken(refreshToken string) (string, error) {
	args := m.Called(refreshToken)
	return args.String(0), args.Error(1)
}

func (m *MockUserService) GetMe(id string) (*model.User, error) {
	args := m.Called(id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.User), args.Error(1)
}

func (m *MockUserService) UpdateCategories(userId string, categories []string) (model.MeResponse, error) {
	args := m.Called(userId, categories)
	return args.Get(0).(model.MeResponse), args.Error(1)
}

func (m *MockUserService) UpdateInfo(userId, name string, birthdate time.Time, orientation model.Orientation) (model.MeResponse, error) {
	args := m.Called(userId, name, birthdate, orientation)
	return args.Get(0).(model.MeResponse), args.Error(1)
}

func (m *MockUserService) IncrementLikes(ctx context.Context, id string) (*model.User, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.User), args.Error(1)
}

func (m *MockUserService) DecrementLikes(ctx context.Context, id string) (*model.User, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.User), args.Error(1)
}

func (m *MockUserService) IncrementDislikes(ctx context.Context, id string) (*model.User, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.User), args.Error(1)
}

func (m *MockUserService) DecrementDislikes(ctx context.Context, id string) (*model.User, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.User), args.Error(1)
}

func (m *MockUserService) UploadImage(userId string) (string, string, error) {
	args := m.Called(userId)
	return args.String(0), args.String(1), args.Error(2)
}

func (m *MockUserService) FinalizeUploadImage(userId, imageId string) (string, bool, error) {
	args := m.Called(userId, imageId)
	return args.String(0), args.Bool(1), args.Error(2)
}

func (m *MockUserService) RemoveProfileImage(userId string) error {
	args := m.Called(userId)
	return args.Error(0)
}

func (m *MockUserService) GetUser(id string, currentUserId string) (*model.UserProfile, error) {
	args := m.Called(id, currentUserId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.UserProfile), args.Error(1)
}

func (m *MockUserService) GetSimilarUsers(userId string, limit uint64) ([]*model.UserResponse, error) {
	args := m.Called(userId, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]*model.UserResponse), args.Error(1)
}

type FinalizeUploadImageHandlerTestSuite struct {
	suite.Suite
	handler     UserHandlerInterface
	mockService *MockService
	mockUserSvc *MockUserService
}

func (suite *FinalizeUploadImageHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockUserSvc = new(MockUserService)
	suite.mockService.On("User").Return(suite.mockUserSvc)
	suite.handler = New(suite.mockService)
}

func (suite *FinalizeUploadImageHandlerTestSuite) TestFinalizeUploadImage_Success() {
	suite.mockUserSvc.On("FinalizeUploadImage", "user-1", "image-1").Return("profile.jpg", true, nil)

	reqBody := model.FinalizeUploadImageRequest{ImageId: "image-1"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/users/finalize-upload-image", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.FinalizeUploadImage(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var res model.FinalizeUploadImageResponse
	err := json.NewDecoder(rr.Body).Decode(&res)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), "profile.jpg", res.ProfileImage)
	assert.True(suite.T(), res.IsProfileImageSafe)

	suite.mockUserSvc.AssertExpectations(suite.T())
}

func (suite *FinalizeUploadImageHandlerTestSuite) TestFinalizeUploadImage_InvalidMethod() {
	req := httptest.NewRequest(http.MethodGet, "/users/finalize-upload-image", nil)
	rr := httptest.NewRecorder()

	suite.handler.FinalizeUploadImage(rr, req)

	assert.Equal(suite.T(), http.StatusMethodNotAllowed, rr.Code)
}

func (suite *FinalizeUploadImageHandlerTestSuite) TestFinalizeUploadImage_InvalidBody() {
	req := httptest.NewRequest(http.MethodPost, "/users/finalize-upload-image", bytes.NewReader([]byte("invalid json")))
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.FinalizeUploadImage(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *FinalizeUploadImageHandlerTestSuite) TestFinalizeUploadImage_ServiceError() {
	suite.mockUserSvc.On("FinalizeUploadImage", "user-1", "image-1").Return("", false, errors.New("service error"))

	reqBody := model.FinalizeUploadImageRequest{ImageId: "image-1"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/users/finalize-upload-image", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.FinalizeUploadImage(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func TestFinalizeUploadImageHandler(t *testing.T) {
	suite.Run(t, new(FinalizeUploadImageHandlerTestSuite))
}
