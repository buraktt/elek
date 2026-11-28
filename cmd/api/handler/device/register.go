package devicehandler

import (
	"net/http"

	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
)

func (h *DeviceHandler) Register(w http.ResponseWriter, r *http.Request) {
	userID := r.Context().Value(model.UserIDKey).(string)

	var req model.RegisterDeviceTokenRequest
	if err := json.UnmarshalRead(r.Body, &req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "BAD_REQUEST", "Invalid request body", nil)
		return
	}

	if req.DeviceToken == "" {
		error_response.Write(w, http.StatusBadRequest, "BAD_REQUEST", "Device token is required", nil)
		return
	}

	if req.Device == "" {
		error_response.Write(w, http.StatusBadRequest, "BAD_REQUEST", "Device is required", nil)
		return
	}

	err := h.svc.DeviceToken().Register(r.Context(), userID, req.Device, req.DeviceToken, req.Platform)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(`{}`))
}
