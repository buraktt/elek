package badgehandler

import (
	"encoding/json"
	"net/http"
	"strings"

	"elek/api/pkg/util/error_response"
	"elek/api/pkg/util/http_util"
)

func (h *BadgeHandler) GetByUser(w http.ResponseWriter, r *http.Request) {
	if !http_util.CheckMethod(w, r, http.MethodGet) {
		return
	}
	user := strings.TrimPrefix(r.URL.Path, "/badge/")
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
