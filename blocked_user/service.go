package blocked_user

type BlockedUserService interface {
	BlockUser(userID, blockedUserID string) error
	RemoveBlock(userID, blockedUserID string) error
}

type blockedUserService struct {
	repository BlockedUserRepository
}

func NewService(repository BlockedUserRepository) BlockedUserService {
	return &blockedUserService{
		repository: repository,
	}
}

func (s *blockedUserService) BlockUser(userID, blockedUserID string) error {
	return s.repository.BlockUser(userID, blockedUserID)
}

func (s *blockedUserService) RemoveBlock(userID, blockedUserID string) error {
	return s.repository.RemoveBlock(userID, blockedUserID)
}
