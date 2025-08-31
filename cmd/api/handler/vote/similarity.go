package votehandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
)

func (h *VoteHandler) Similarity(w http.ResponseWriter, r *http.Request) {
	currentUserId := r.Context().Value(model.UserIDKey).(string)
	userId := r.PathValue("userId")
	user, err := h.svc.Vote().GetSimilarity(r.Context(), currentUserId, userId)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.MarshalWrite(w, user)
}
