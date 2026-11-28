package devicehandler

import (
	"encoding/json/v2"
	"net/http"

	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
)

func (h *DeviceHandler) GetUserDevices(w http.ResponseWriter, r *http.Request) {
	userID := r.Context().Value(model.UserIDKey).(string)

	devices, err := h.svc.DeviceToken().GetUserTokens(r.Context(), userID)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.MarshalWrite(w, devices)
}
