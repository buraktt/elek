package categoryhandler

import (
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
)

func (h *CategoryHandler) Create(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Label string `json:"label"`
	}

	if err := json.UnmarshalRead(r.Body, &req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body", nil)
		return
	}

	// For now, createdBy is hardcoded. In a real application, this would come from the authenticated user.
	createdBy := "user_id"

	id, err := h.svc.Category().Create(r.Context(), req.Label, createdBy)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}

	_ = json.MarshalWrite(w, map[string]string{"id": id})
}
