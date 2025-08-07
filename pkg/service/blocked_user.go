package service

import (
	"elek/api/pkg/data"
	"elek/api/pkg/model"
)

type BlockedUserServiceInterface interface {
	SetSvc(svc ServiceInterface)
	BlockUser(userID, blockedUserID string) error
	RemoveBlock(userID, blockedUserID string) error
	GetBlockedUsers(userID, before, after string, limit int) ([]model.BlockedUserWithUser, error)
	IsBlocked(userID, blockedUserID string) (bool, error)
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
func (s *BlockedUserService) SetSvc(svc ServiceInterface) {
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

func (s *BlockedUserService) IsBlocked(userID, blockedUserID string) (bool, error) {
	return s.data.BlockedUser().IsBlocked(userID, blockedUserID)
}
