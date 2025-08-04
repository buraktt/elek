package blockeduserhandler

import (
	"elek/api/pkg/service"
	"net/http"
)

type BlockedUserHandlerInterface interface {
	BlockUser(w http.ResponseWriter, r *http.Request)
	ListBlockedUsers(w http.ResponseWriter, r *http.Request)
	RemoveBlock(w http.ResponseWriter, r *http.Request)
}

type BlockedUserHandler struct {
	svc service.ServiceInterface
}

func New(service service.ServiceInterface) BlockedUserHandlerInterface {
	return &BlockedUserHandler{
		svc: service,
	}
}
