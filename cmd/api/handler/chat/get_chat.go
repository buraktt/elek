package chathandler

import (
	"elek/api/pkg/util/error_response"
	"encoding/json"
	"net/http"
)

func (h *ChatHandler) GetChat(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	userId, ok := r.Context().Value("userId").(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "unauthorized", "unauthorized", nil)
		return
	}

	chat, err := h.svc.Chat().GetChat(r.Context(), id, userId)
	if err != nil {
		error_response.Write(w, http.StatusNotFound, "not_found", "chat not found", nil)
		return
	}

	json.NewEncoder(w).Encode(chat)
}
