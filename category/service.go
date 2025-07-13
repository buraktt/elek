package category

type Service interface {
	Create(label string, createdBy string) (string, error)
	ListAllActive() ([]ListCategory, error)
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
	category := &Category{
		Label:     label,
		CreatedBy: createdBy,
		IsActive:  true,
	}

	return s.repository.Create(category)
}

func (s *service) ListAllActive() ([]ListCategory, error) {
	return s.repository.ListAllActive()
}
