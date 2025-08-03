package badge

import "elek/api/pkg/model"

type RepositoryMock struct{}

func (r *RepositoryMock) Create(badge *model.Badge) error {
	return nil
}

func (r *RepositoryMock) GetByUser(userID string) ([]*model.Badge, error) {
	return []*model.Badge{
		{
			ID:   "badge1",
			User: userID,
		},
	}, nil
}
