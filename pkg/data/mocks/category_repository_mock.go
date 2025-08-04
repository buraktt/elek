package mocks

import (
	"elek/api/pkg/model"

	"github.com/stretchr/testify/mock"
)

type MockCategoryRepository struct {
	mock.Mock
}

func (m *MockCategoryRepository) Create(category *model.Category) (string, error) {
	args := m.Called(category)
	return args.String(0), args.Error(1)
}

func (m *MockCategoryRepository) ListAllActive() ([]model.ListCategory, error) {
	args := m.Called()
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.ListCategory), args.Error(1)
}
