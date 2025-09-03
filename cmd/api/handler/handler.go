package handler

import (
	badgehandler "elek/api/cmd/api/handler/badge"
	blockeduserhandler "elek/api/cmd/api/handler/blocked_user"
	categoryhandler "elek/api/cmd/api/handler/category"
	chathandler "elek/api/cmd/api/handler/chat"
	commenthandler "elek/api/cmd/api/handler/comment"
	devicehandler "elek/api/cmd/api/handler/device"
	feedhandler "elek/api/cmd/api/handler/feed"
	followinghandler "elek/api/cmd/api/handler/following"
	questionhandler "elek/api/cmd/api/handler/question"
	reactionhandler "elek/api/cmd/api/handler/reaction"
	userhandler "elek/api/cmd/api/handler/user"
	votehandler "elek/api/cmd/api/handler/vote"
	"elek/api/pkg/service"
)

type HandlerInterface interface {
	Badge() badgehandler.BadgeHandlerInterface
	Reaction() reactionhandler.ReactionHandlerInterface
	Vote() votehandler.VoteHandlerInterface
	Comment() commenthandler.CommentHandlerInterface
	BlockedUser() blockeduserhandler.BlockedUserHandlerInterface
	Chat() chathandler.ChatHandlerInterface
	Following() followinghandler.FollowingHandlerInterface
	User() userhandler.UserHandlerInterface
	Category() categoryhandler.CategoryHandlerInterface
	Question() questionhandler.QuestionHandlerInterface
	Feed() feedhandler.FeedHandlerInterface
	Device() devicehandler.DeviceHandlerInterface
}

type Handler struct {
	user         userhandler.UserHandlerInterface
	category     categoryhandler.CategoryHandlerInterface
	chat         chathandler.ChatHandlerInterface
	following    followinghandler.FollowingHandlerInterface
	reaction     reactionhandler.ReactionHandlerInterface
	vote         votehandler.VoteHandlerInterface
	comment      commenthandler.CommentHandlerInterface
	blocked_user blockeduserhandler.BlockedUserHandlerInterface
	badge        badgehandler.BadgeHandlerInterface
	question     questionhandler.QuestionHandlerInterface
	feed         feedhandler.FeedHandlerInterface
	device       devicehandler.DeviceHandlerInterface
}

func New(svc service.ServiceInterface) HandlerInterface {
	return &Handler{
		user:         userhandler.New(svc),
		category:     categoryhandler.New(svc),
		chat:         chathandler.New(svc),
		following:    followinghandler.New(svc),
		reaction:     reactionhandler.New(svc),
		vote:         votehandler.New(svc),
		comment:      commenthandler.New(svc),
		blocked_user: blockeduserhandler.New(svc),
		badge:        badgehandler.New(svc),
		question:     questionhandler.New(svc),
		feed:         feedhandler.New(svc),
		device:       devicehandler.New(svc),
	}
}

func (h *Handler) User() userhandler.UserHandlerInterface {
	return h.user
}

func (h *Handler) Category() categoryhandler.CategoryHandlerInterface {
	return h.category
}

func (h *Handler) Chat() chathandler.ChatHandlerInterface {
	return h.chat
}
func (h *Handler) Following() followinghandler.FollowingHandlerInterface {
	return h.following
}
func (h *Handler) Reaction() reactionhandler.ReactionHandlerInterface {
	return h.reaction
}

func (h *Handler) Vote() votehandler.VoteHandlerInterface {
	return h.vote
}

func (h *Handler) Comment() commenthandler.CommentHandlerInterface {
	return h.comment
}

func (h *Handler) BlockedUser() blockeduserhandler.BlockedUserHandlerInterface {
	return h.blocked_user
}

func (h *Handler) Badge() badgehandler.BadgeHandlerInterface {
	return h.badge
}

func (h *Handler) Question() questionhandler.QuestionHandlerInterface {
	return h.question
}

func (h *Handler) Feed() feedhandler.FeedHandlerInterface {
	return h.feed
}

func (h *Handler) Device() devicehandler.DeviceHandlerInterface {
	return h.device
}
