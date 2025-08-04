package mocks

import (
	"elek/api/pkg/model"
	"time"

	"github.com/stretchr/testify/mock"
)

type MockImageRepository struct {
	mock.Mock
}

func (m *MockImageRepository) Create(image *model.Image) (*model.Image, error) {
	args := m.Called(image)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Image), args.Error(1)
}

func (m *MockImageRepository) FindByID(id string) (*model.Image, error) {
	args := m.Called(id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Image), args.Error(1)
}

func (m *MockImageRepository) Update(userId, id string, isUploaded bool, uploadedAt *time.Time, thumbnailPath *string) (*model.Image, error) {
	args := m.Called(userId, id, isUploaded, uploadedAt, thumbnailPath)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Image), args.Error(1)
}
