package reactionhandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"net/http"
)

func (h *ReactionHandler) DeleteReaction(w http.ResponseWriter, r *http.Request) {
	userId, ok := r.Context().Value(model.UserIDKey).(string)
	if !ok || userId == "" {
		error_response.Write(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized", nil)
		return
	}

	id := r.PathValue("reactionId")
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
