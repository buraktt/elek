package chathandler

import (
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/util/http_util"
	"encoding/json"
	"net/http"
	"strings"
)

func (h *ChatHandler) GetMessages(w http.ResponseWriter, r *http.Request) {
	if !http_util.CheckMethod(w, r, http.MethodGet) {
		return
	}
	chatID := strings.TrimPrefix(r.URL.Path, "/chat/")
	chatID = strings.TrimSuffix(chatID, "/messages")

	userId, ok := r.Context().Value("userId").(string)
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

	json.NewEncoder(w).Encode(messages)
}
