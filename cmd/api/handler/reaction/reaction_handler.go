package reactionhandler

import (
	"elek/api/pkg/service"
	"net/http"
)

type ReactionHandlerInterface interface {
	CreateReaction(w http.ResponseWriter, r *http.Request)
	DeleteReaction(w http.ResponseWriter, r *http.Request)
}

type ReactionHandler struct {
	svc service.ServiceInterface
}

func New(service service.ServiceInterface) ReactionHandlerInterface {
	return &ReactionHandler{
		svc: service,
	}
}
