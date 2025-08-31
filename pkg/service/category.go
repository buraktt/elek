package service

import (
	"context"
	"elek/api/pkg/data"
	"elek/api/pkg/model"
)

type CategoryServiceInterface interface {
	SetSvc(svc ServiceInterface)
	Create(ctx context.Context, label string, createdBy string) (string, error)
	ListAllActive(ctx context.Context) ([]model.ListCategory, error)
}

type CategoryService struct {
	data data.DataInterface
	svc  ServiceInterface
}

func NewCategoryService(data data.DataInterface) CategoryServiceInterface {
	return &CategoryService{
		data: data,
	}
}
func (s *CategoryService) SetSvc(svc ServiceInterface) {
	s.svc = svc
}

func (s *CategoryService) Create(ctx context.Context, label string, createdBy string) (string, error) {
	category := &model.Category{
		Label:     label,
		CreatedBy: createdBy,
		IsActive:  true,
	}
	return s.data.Category().Create(ctx, category)
}

func (s *CategoryService) ListAllActive(ctx context.Context) ([]model.ListCategory, error) {
	return s.data.Category().ListAllActive(ctx)
}
