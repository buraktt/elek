package chathandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
)

func (h *ChatHandler) GetChats(w http.ResponseWriter, r *http.Request) {
	userId, ok := r.Context().Value(model.UserIDKey).(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "unauthorized", "unauthorized", nil)
		return
	}

	var before *string
	if beforeStr := r.URL.Query().Get("before"); beforeStr != "" {
		before = &beforeStr
	}

	chats, err := h.svc.Chat().GetChats(r.Context(), userId, before)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "internal_error", "could not get chats", nil)
		return
	}

	json.MarshalWrite(w, chats)
}
