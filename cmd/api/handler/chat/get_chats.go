package chathandler

import (
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/util/http_util"
	"encoding/json"
	"net/http"
)

func (h *ChatHandler) GetChats(w http.ResponseWriter, r *http.Request) {
	if !http_util.CheckMethod(w, r, http.MethodGet) {
		return
	}
	userId, ok := r.Context().Value("userId").(string)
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

	json.NewEncoder(w).Encode(chats)
}
