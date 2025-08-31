package feedhandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
)

func (h *FeedHandler) List(w http.ResponseWriter, r *http.Request) {
	userId, ok := r.Context().Value(model.UserIDKey).(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized", nil)
		return
	}

	before := r.URL.Query().Get("before")
	after := r.URL.Query().Get("after")

	if after != "" {
		before = ""
	}

	feedItems, err := h.svc.Feed().List(r.Context(), userId, before, after, 10)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.MarshalWrite(w, feedItems)
}
