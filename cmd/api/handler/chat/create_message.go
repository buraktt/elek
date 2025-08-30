package chathandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
)

type CreateMessageRequest struct {
	Content string  `json:"content"`
	ReplyTo *string `json:"replyTo,omitempty"`
}

func (h *ChatHandler) CreateMessage(w http.ResponseWriter, r *http.Request) {
	chatID := r.PathValue("id")
	var req CreateMessageRequest
	if err := json.UnmarshalRead(r.Body, &req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "invalid_request", "invalid request body", nil)
		return
	}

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

	message, err := h.svc.Chat().CreateMessage(r.Context(), chatID, userId, req.Content, req.ReplyTo)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "internal_error", "could not create message", nil)
		return
	}

	w.WriteHeader(http.StatusCreated)
	json.MarshalWrite(w, message)
}
