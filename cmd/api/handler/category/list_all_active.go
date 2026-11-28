package categoryhandler

import (
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
)

func (h *CategoryHandler) ListAllActive(w http.ResponseWriter, r *http.Request) {
	categories, err := h.svc.Category().ListAllActive(r.Context())
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.MarshalWrite(w, categories)
}
