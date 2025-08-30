package service

import (
	"context"
	"elek/api/pkg/data"
	"elek/api/pkg/model"
)

type BlockedUserServiceInterface interface {
	SetSvc(svc ServiceInterface)
	BlockUser(ctx context.Context, userID, blockedUserID string) error
	RemoveBlock(ctx context.Context, userID, blockedUserID string) error
	GetBlockedUsers(ctx context.Context, userID, before, after string, limit int) ([]model.BlockedUserWithUser, error)
	IsBlocked(ctx context.Context, userID, blockedUserID string) (bool, error)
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

func (s *BlockedUserService) BlockUser(ctx context.Context, userID, blockedUserID string) error {
	return s.data.BlockedUser().BlockUser(ctx, userID, blockedUserID)
}

func (s *BlockedUserService) RemoveBlock(ctx context.Context, userID, blockedUserID string) error {
	return s.data.BlockedUser().RemoveBlock(ctx, userID, blockedUserID)
}

func (s *BlockedUserService) GetBlockedUsers(ctx context.Context, userID, before, after string, limit int) ([]model.BlockedUserWithUser, error) {
	return s.data.BlockedUser().GetBlockedUsers(ctx, userID, before, after, limit)
}

func (s *BlockedUserService) IsBlocked(ctx context.Context, userID, blockedUserID string) (bool, error) {
	return s.data.BlockedUser().IsBlocked(ctx, userID, blockedUserID)
}
