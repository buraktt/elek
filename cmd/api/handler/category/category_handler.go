package categoryhandler

import (
	"elek/api/pkg/service"
	"net/http"
)

type CategoryHandlerInterface interface {
	Create(w http.ResponseWriter, r *http.Request)
	ListAllActive(w http.ResponseWriter, r *http.Request)
}

type CategoryHandler struct {
	svc service.ServiceInterface
}

func New(service service.ServiceInterface) CategoryHandlerInterface {
	return &CategoryHandler{
		svc: service,
	}
}
