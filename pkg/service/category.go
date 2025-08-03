package service

import (
	"elek/api/pkg/data"
	"elek/api/pkg/model"
)

type CategoryServiceInterface interface {
	setSvc(svc ServiceInterface)
	Create(label string, createdBy string) (string, error)
	ListAllActive() ([]model.ListCategory, error)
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
func (s *CategoryService) setSvc(svc ServiceInterface) {
	s.svc = svc
}

func (s *CategoryService) Create(label string, createdBy string) (string, error) {
	category := &model.Category{
		Label:     label,
		CreatedBy: createdBy,
		IsActive:  true,
	}
	return s.data.Category().Create(category)
}

func (s *CategoryService) ListAllActive() ([]model.ListCategory, error) {
	return s.data.Category().ListAllActive()
}
