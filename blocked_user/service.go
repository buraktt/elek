package blocked_user

type BlockedUserService interface {
	BlockUser(userID, blockedUserID string) error
	RemoveBlock(userID, blockedUserID string) error
	GetBlockedUsers(userID, before, after string, limit int) ([]BlockedUserWithUser, error)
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

func (s *blockedUserService) GetBlockedUsers(userID, before, after string, limit int) ([]BlockedUserWithUser, error) {
	return s.repository.GetBlockedUsers(userID, before, after, limit)
}
