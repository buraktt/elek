package chathandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"net/http"
)

func (h *ChatHandler) UpdateLastViewedAt(w http.ResponseWriter, r *http.Request) {
	chatID := r.PathValue("id")
	userId, ok := r.Context().Value(model.UserIDKey).(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "unauthorized", "unauthorized", nil)
		return
	}

	err := h.svc.Chat().UpdateLastViewedAt(r.Context(), chatID, userId)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "internal_error", "could not update last viewed", nil)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
