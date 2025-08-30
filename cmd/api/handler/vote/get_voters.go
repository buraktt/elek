package votehandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
)

func (h *VoteHandler) GetVoters(w http.ResponseWriter, r *http.Request) {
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
	userId := r.Context().Value(model.UserIDKey).(string)

	voters, err := h.svc.Vote().GetVoters(r.Context(), userId, choiceId, before, after, 10)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.MarshalWrite(w, voters)
}
