package category

import (
	"encoding/json"
	"net/http"

	"elek/api/error_response"
)

type Handler struct {
	service Service
}

func NewHandler(service Service) *Handler {
	return &Handler{
		service: service,
	}
}

func (h *Handler) Create(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Label string `json:"label"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	// For now, createdBy is hardcoded. In a real application, this would come from the authenticated user.
	createdBy := "user_id"

	id, err := h.service.Create(req.Label, createdBy)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", "Internal server error")
		return
	}

	json.NewEncoder(w).Encode(map[string]string{"id": id})
}

func (h *Handler) ListAllActive(w http.ResponseWriter, r *http.Request) {
	categories, err := h.service.ListAllActive()
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", "Internal server error")
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(categories)
}
