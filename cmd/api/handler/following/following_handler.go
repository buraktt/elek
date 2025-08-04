package followinghandler

import (
	"elek/api/pkg/service"
	"net/http"
)

type FollowingHandlerInterface interface {
	Follow(w http.ResponseWriter, r *http.Request)
	GetFollowed(w http.ResponseWriter, r *http.Request)
	Unfollow(w http.ResponseWriter, r *http.Request)
}

type FollowingHandler struct {
	svc service.ServiceInterface
}

func New(service service.ServiceInterface) FollowingHandlerInterface {
	return &FollowingHandler{
		svc: service,
	}
}
