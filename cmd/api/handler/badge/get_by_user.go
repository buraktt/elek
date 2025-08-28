package badgehandler

import (
	"encoding/json"
	"net/http"

	"elek/api/pkg/util/error_response"
)

func (h *BadgeHandler) GetByUser(w http.ResponseWriter, r *http.Request) {
	user := r.PathValue("userId")
	badges, err := h.svc.Badge().GetByUser(user)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	if err := json.NewEncoder(w).Encode(badges); err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}
}
