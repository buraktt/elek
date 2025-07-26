package badge

type RepositoryMock struct{}

func (r *RepositoryMock) Create(badge *Badge) error {
	return nil
}

func (r *RepositoryMock) GetByUser(userID string) ([]*Badge, error) {
	return []*Badge{
		{
			ID:   "badge1",
			User: userID,
		},
	}, nil
}
