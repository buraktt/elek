package feedhandler

import (
	"elek/api/pkg/service"
	"net/http"
)

type FeedHandlerInterface interface {
	List(w http.ResponseWriter, r *http.Request)
	Count(w http.ResponseWriter, r *http.Request)
}

type FeedHandler struct {
	svc service.ServiceInterface
}

func New(service service.ServiceInterface) FeedHandlerInterface {
	return &FeedHandler{
		svc: service,
	}
}
