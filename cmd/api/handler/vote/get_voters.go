package votehandler

import (
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/util/http_util"
	"encoding/json"
	"net/http"
)

func (h *VoteHandler) GetVoters(w http.ResponseWriter, r *http.Request) {
	if !http_util.CheckMethod(w, r, http.MethodGet) {
		return
	}
	choiceId := r.PathValue("choiceId")
	if choiceId == "" {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_PARAM", "Invalid choiceId", nil)
		return
	}

	before := r.URL.Query().Get("before")
	after := r.URL.Query().Get("after")

	if after != "" {
		before = ""
	}
	userId := r.Context().Value("userId").(string)

	voters, err := h.svc.Vote().GetVoters(userId, choiceId, before, after, 10)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(voters)
}
