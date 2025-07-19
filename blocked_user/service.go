package blocked_user

type Service interface {
	BlockUser(userID, blockedUserID string) error
	RemoveBlock(userID, blockedUserID string) error
}

type service struct {
	repository Repository
}

func NewService(repository Repository) Service {
	return &service{
		repository: repository,
	}
}

func (s *service) BlockUser(userID, blockedUserID string) error {
	return s.repository.BlockUser(userID, blockedUserID)
}

func (s *service) RemoveBlock(userID, blockedUserID string) error {
	return s.repository.RemoveBlock(userID, blockedUserID)
}
