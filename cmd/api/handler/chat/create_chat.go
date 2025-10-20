package chathandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
)

type CreateChatRequest struct {
	With    string `json:"with"`
	Message string `json:"message"`
}

type CreateChatResponse struct {
	ID string `json:"id"`
}

func (h *ChatHandler) CreateChat(w http.ResponseWriter, r *http.Request) {
	var req CreateChatRequest
	if err := json.UnmarshalRead(r.Body, &req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "invalid_request", "invalid request body", nil)
		return
	}

	if req.With == "" {
		error_response.Write(w, http.StatusBadRequest, "invalid_request", "with is required", nil)
		return
	}

	if req.Message == "" {
		error_response.Write(w, http.StatusBadRequest, "invalid_request", "message is required", nil)
		return
	}

	// prevent creating a chat with self
	if ctxUser := r.Context().Value(model.UserIDKey); ctxUser != nil {
		if uid, ok := ctxUser.(string); ok && uid == req.With {
			error_response.Write(w, http.StatusBadRequest, "invalid_request", "cannot create chat with self", nil)
			return
		}
	}

	chat, err := h.svc.Chat().CreateChat(r.Context(), req.With, req.Message)
	if err != nil {
		if err == model.ErrBlocked {
			error_response.Write(w, http.StatusForbidden, "user_blocked", "user is blocked", nil)
			return
		}
		if err == model.ErrCannotChatWithSelf {
			error_response.Write(w, http.StatusBadRequest, "invalid_request", "cannot create chat with self", nil)
			return
		}
		error_response.Write(w, http.StatusInternalServerError, "internal_error", "could not create chat", nil)
		return
	}

	w.WriteHeader(http.StatusCreated)
	json.MarshalWrite(w, CreateChatResponse{ID: chat.ID})
}
