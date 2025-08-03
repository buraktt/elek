package categoryhandler

import (
	"encoding/json"
	"net/http"

	"elek/api/error_response"
	"elek/api/pkg/service"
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

func (h *CategoryHandler) Create(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Label string `json:"label"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	// For now, createdBy is hardcoded. In a real application, this would come from the authenticated user.
	createdBy := "user_id"

	id, err := h.svc.Category().Create(req.Label, createdBy)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	json.NewEncoder(w).Encode(map[string]string{"id": id})
}

func (h *CategoryHandler) ListAllActive(w http.ResponseWriter, r *http.Request) {
	categories, err := h.svc.Category().ListAllActive()
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(categories)
}
