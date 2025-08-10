package chathandler

import (
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/util/http_util"
	"net/http"
	"strings"
)

func (h *ChatHandler) UpdateLastViewedAt(w http.ResponseWriter, r *http.Request) {
	if !http_util.CheckMethod(w, r, http.MethodPost) {
		return
	}
	chatID := strings.TrimPrefix(r.URL.Path, "/chat/")
	chatID = strings.TrimSuffix(chatID, "/view")

	userId, ok := r.Context().Value("userId").(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "unauthorized", "unauthorized", nil)
		return
	}

	err := h.svc.Chat().UpdateLastViewedAt(r.Context(), chatID, userId)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "internal_error", "could not update last viewed", nil)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
