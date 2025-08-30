package service

import (
	"context"
	"elek/api/pkg/model"

	"github.com/stretchr/testify/mock"
)

type MockCategoryService struct {
	mock.Mock
}

func (m *MockCategoryService) SetSvc(svc ServiceInterface) {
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
