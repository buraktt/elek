package service

import (
	"elek/api/pkg/data"
	"elek/api/pkg/model"
)

type BlockedUserServiceInterface interface {
	setSvc(svc ServiceInterface)
	BlockUser(userID, blockedUserID string) error
	RemoveBlock(userID, blockedUserID string) error
	GetBlockedUsers(userID, before, after string, limit int) ([]model.BlockedUserWithUser, error)
}

type BlockedUserService struct {
	data data.DataInterface
	svc  ServiceInterface
}

func NewBlockedUserService(data data.DataInterface) BlockedUserServiceInterface {
	return &BlockedUserService{
		data: data,
	}
}
func (s *BlockedUserService) setSvc(svc ServiceInterface) {
	s.svc = svc
}

func (s *BlockedUserService) BlockUser(userID, blockedUserID string) error {
	return s.data.BlockedUser().BlockUser(userID, blockedUserID)
}

func (s *BlockedUserService) RemoveBlock(userID, blockedUserID string) error {
	return s.data.BlockedUser().RemoveBlock(userID, blockedUserID)
}

func (s *BlockedUserService) GetBlockedUsers(userID, before, after string, limit int) ([]model.BlockedUserWithUser, error) {
	return s.data.BlockedUser().GetBlockedUsers(userID, before, after, limit)
}
