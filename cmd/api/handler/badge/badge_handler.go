package badgehandler

import (
	"elek/api/pkg/service"
	"net/http"
)

type BadgeHandlerInterface interface {
	GetByUser(w http.ResponseWriter, r *http.Request)
}

type BadgeHandler struct {
	svc service.ServiceInterface
}

func New(service service.ServiceInterface) BadgeHandlerInterface {
	return &BadgeHandler{
		svc: service,
	}
}
