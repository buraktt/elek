package devicehandler

import (
	"elek/api/pkg/service"
	"net/http"
)

type DeviceHandlerInterface interface {
	Register(w http.ResponseWriter, r *http.Request)
	GetUserDevices(w http.ResponseWriter, r *http.Request)
	UnregisterDevice(w http.ResponseWriter, r *http.Request)
}

type DeviceHandler struct {
	svc service.ServiceInterface
}

func New(service service.ServiceInterface) DeviceHandlerInterface {
	return &DeviceHandler{
		svc: service,
	}
}
