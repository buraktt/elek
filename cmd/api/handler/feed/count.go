package feedhandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
)

func (h *FeedHandler) Count(w http.ResponseWriter, r *http.Request) {
	userId, ok := r.Context().Value(model.UserIDKey).(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized", nil)
		return
	}

	after := r.URL.Query().Get("after")
	if after == "" {
		error_response.Write(w, http.StatusBadRequest, "BAD_REQUEST", "after parameter is required", nil)
		return
	}

	count, err := h.svc.Feed().Count(r.Context(), userId, after)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}

	response := map[string]int64{"count": count}

	w.Header().Set("Content-Type", "application/json")
	json.MarshalWrite(w, response)
}
