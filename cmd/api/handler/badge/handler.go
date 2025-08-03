package badgehandler

import (
	"encoding/json"
	"net/http"
	"strings"

	"elek/api/error_response"
	"elek/api/pkg/service"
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

func (h *BadgeHandler) GetByUser(w http.ResponseWriter, r *http.Request) {
	user := strings.TrimPrefix(r.URL.Path, "/badge/")
	badges, err := h.svc.Badge().GetByUser(user)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}
	w.Header().Set("Content-Type", "application/json")
	if err := json.NewEncoder(w).Encode(badges); err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}
}
