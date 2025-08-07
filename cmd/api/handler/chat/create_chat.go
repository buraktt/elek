package chathandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/util/http_util"
	"encoding/json"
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
	if !http_util.CheckMethod(w, r, http.MethodPost) {
		return
	}
	var req CreateChatRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "invalid_request", "invalid request body")
		return
	}

	if req.With == "" {
		error_response.Write(w, http.StatusBadRequest, "invalid_request", "with is required")
		return
	}

	if req.Message == "" {
		error_response.Write(w, http.StatusBadRequest, "invalid_request", "message is required")
		return
	}

	chat, err := h.svc.Chat().CreateChat(r.Context(), req.With, req.Message)
	if err != nil {
		if _, ok := err.(*model.ErrBlocked); ok {
			error_response.Write(w, http.StatusForbidden, "user_blocked", "user is blocked")
			return
		}
		error_response.Write(w, http.StatusInternalServerError, "internal_error", "could not create chat")
		return
	}

	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(CreateChatResponse{ID: chat.ID})
}
