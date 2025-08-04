package commenthandler

import (
	"elek/api/pkg/service"
	"net/http"
)

type CommentHandlerInterface interface {
	Create(w http.ResponseWriter, r *http.Request)
	List(w http.ResponseWriter, r *http.Request)
}

type CommentHandler struct {
	svc service.ServiceInterface
}

func New(service service.ServiceInterface) CommentHandlerInterface {
	return &CommentHandler{
		svc: service,
	}
}
