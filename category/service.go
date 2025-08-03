package category

import "elek/api/pkg/model"

type Service interface {
	Create(label string, createdBy string) (string, error)
	ListAllActive() ([]model.ListCategory, error)
}

type service struct {
	repository Repository
}

func NewService(repository Repository) Service {
	return &service{
		repository: repository,
	}
}

func (s *service) Create(label string, createdBy string) (string, error) {
	category := &model.Category{
		Label:     label,
		CreatedBy: createdBy,
		IsActive:  true,
	}

	return s.repository.Create(category)
}

func (s *service) ListAllActive() ([]model.ListCategory, error) {
	return s.repository.ListAllActive()
}
