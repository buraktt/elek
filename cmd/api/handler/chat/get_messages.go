package chathandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
)

func (h *ChatHandler) GetMessages(w http.ResponseWriter, r *http.Request) {
	chatID := r.PathValue("id")
	userId, ok := r.Context().Value(model.UserIDKey).(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "unauthorized", "unauthorized", nil)
		return
	}

	_, err := h.svc.Chat().GetChat(r.Context(), chatID, userId)
	if err != nil {
		error_response.Write(w, http.StatusNotFound, "not_found", "chat not found", nil)
		return
	}

	var before *string
	if beforeStr := r.URL.Query().Get("before"); beforeStr != "" {
		before = &beforeStr
	}

	messages, err := h.svc.Chat().GetMessages(r.Context(), chatID, before)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "internal_error", "could not get messages", nil)
		return
	}

	json.MarshalWrite(w, messages)
}
