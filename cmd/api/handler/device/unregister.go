package devicehandler

import (
	"encoding/json/v2"
	"net/http"

	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
)

func (h *DeviceHandler) UnregisterDevice(w http.ResponseWriter, r *http.Request) {
	userID := r.Context().Value(model.UserIDKey).(string)

	var req struct {
		Device string `json:"device"`
	}
	if err := json.UnmarshalRead(r.Body, &req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "BAD_REQUEST", "Invalid request body", nil)
		return
	}

	if req.Device == "" {
		error_response.Write(w, http.StatusBadRequest, "BAD_REQUEST", "Device is required", nil)
		return
	}

	err := h.svc.DeviceToken().UnregisterDevice(r.Context(), userID, req.Device)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(`{}`))
}
