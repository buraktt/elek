package chathandler

import (
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/util/http_util"
	"encoding/json"
	"net/http"
	"strings"
)

type CreateMessageRequest struct {
	Content string  `json:"content"`
	ReplyTo *string `json:"replyTo,omitempty"`
}

func (h *ChatHandler) CreateMessage(w http.ResponseWriter, r *http.Request) {
	if !http_util.CheckMethod(w, r, http.MethodPost) {
		return
	}
	chatID := strings.TrimPrefix(r.URL.Path, "/chat/")
	chatID = strings.TrimSuffix(chatID, "/messages/create")

	var req CreateMessageRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "invalid_request", "invalid request body", nil)
		return
	}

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

	message, err := h.svc.Chat().CreateMessage(r.Context(), chatID, userId, req.Content, req.ReplyTo)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "internal_error", "could not create message", nil)
		return
	}

	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(message)
}
