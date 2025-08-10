package reactionhandler

import (
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/util/http_util"
	"net/http"
	"strings"
)

func (h *ReactionHandler) DeleteReaction(w http.ResponseWriter, r *http.Request) {
	if !http_util.CheckMethod(w, r, http.MethodPost) {
		return
	}
	userId, ok := r.Context().Value("userId").(string)
	if !ok || userId == "" {
		error_response.Write(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized", nil)
		return
	}

	id := strings.TrimPrefix(r.URL.Path, "/reaction/remove/")
	err := h.svc.Reaction().DeleteReaction(r.Context(), userId, id)
	if err != nil {
		if err.Error() == "user is not the owner of the reaction" {
			error_response.Write(w, http.StatusForbidden, "FORBIDDEN", "User is not the owner of the reaction", nil)
			return
		}
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
