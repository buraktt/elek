package chathandler

import (
	"elek/api/pkg/service"
	"net/http"
)

type ChatHandlerInterface interface {
	CreateChat(w http.ResponseWriter, r *http.Request)
	GetChat(w http.ResponseWriter, r *http.Request)
	GetMessages(w http.ResponseWriter, r *http.Request)
	CreateMessage(w http.ResponseWriter, r *http.Request)
	GetChats(w http.ResponseWriter, r *http.Request)
	UpdateLastViewedAt(w http.ResponseWriter, r *http.Request)
}

type ChatHandler struct {
	svc service.ServiceInterface
}

func New(service service.ServiceInterface) ChatHandlerInterface {
	return &ChatHandler{
		svc: service,
	}
}
