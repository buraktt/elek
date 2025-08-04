package votehandler

import (
	"elek/api/pkg/util/error_response"
	"encoding/json"
	"net/http"
)

func (h *VoteHandler) Similarity(w http.ResponseWriter, r *http.Request) {

	currentUserId := r.Context().Value("userId").(string)
	userId := r.URL.Path[len("/vote/") : len(r.URL.Path)-len("/similarity")]

	user, err := h.svc.Vote().GetSimilarity(currentUserId, userId)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(user)
}
