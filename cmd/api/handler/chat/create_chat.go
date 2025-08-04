package chathandler

import (
	"elek/api/pkg/util/error_response"
	"encoding/json"
	"net/http"
)

type CreateChatRequest struct {
	Participants []string `json:"participants"`
}

func (h *ChatHandler) CreateChat(w http.ResponseWriter, r *http.Request) {
	var req CreateChatRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "invalid_request", "invalid request body")
		return
	}

	userId, ok := r.Context().Value("userId").(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "unauthorized", "unauthorized")
		return
	}

	participants := append(req.Participants, userId)

	chat, err := h.svc.Chat().CreateChat(r.Context(), participants)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "internal_error", "could not create chat")
		return
	}

	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(chat)
}
