package categoryhandler

import (
	"bytes"
	"context"
	"elek/api/pkg/model"
	"elek/api/pkg/service"
	"encoding/json/v2"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type MockCategoryService struct {
	mock.Mock
}

func (m *MockCategoryService) SetSvc(svc service.ServiceInterface) {
	m.Called(svc)
}

func (m *MockCategoryService) Create(ctx context.Context, label string, createdBy string) (string, error) {
	args := m.Called(ctx, label, createdBy)
	return args.String(0), args.Error(1)
}

func (m *MockCategoryService) ListAllActive(ctx context.Context) ([]model.ListCategory, error) {
	args := m.Called(ctx)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.ListCategory), args.Error(1)
}

type CreateCategoryHandlerTestSuite struct {
	suite.Suite
	handler      CategoryHandlerInterface
	mockService  *MockService
	mockCatSvc   *MockCategoryService
	mockCacheSvc *MockCacheService
}

func (suite *CreateCategoryHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockCatSvc = new(MockCategoryService)
	suite.mockCacheSvc = new(MockCacheService)
	suite.mockService.On("Category").Return(suite.mockCatSvc)
	suite.mockService.On("Cache").Return(suite.mockCacheSvc)
	suite.handler = New(suite.mockService)
}

func (suite *CreateCategoryHandlerTestSuite) TestCreate_Success() {
	suite.mockCatSvc.On("Create", mock.Anything, "new-cat", "user_id").Return("new-id", nil)

	reqBody := map[string]string{"label": "new-cat"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/categories", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.Create(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var res map[string]string
	err := json.UnmarshalRead(rr.Body, &res)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), "new-id", res["id"])

	suite.mockCatSvc.AssertExpectations(suite.T())
}

func (suite *CreateCategoryHandlerTestSuite) TestCreate_InvalidBody() {
	req := httptest.NewRequest(http.MethodPost, "/categories", bytes.NewReader([]byte("invalid json")))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.Create(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *CreateCategoryHandlerTestSuite) TestCreate_ServiceError() {
	suite.mockCatSvc.On("Create", mock.Anything, "new-cat", "user_id").Return("", errors.New("service error"))

	reqBody := map[string]string{"label": "new-cat"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/categories", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.Create(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockCatSvc.AssertExpectations(suite.T())
}

func TestCreateCategoryHandler(t *testing.T) {
	suite.Run(t, new(CreateCategoryHandlerTestSuite))
}
