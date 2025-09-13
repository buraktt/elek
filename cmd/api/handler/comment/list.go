package commenthandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
	"strconv"
)

func (h *CommentHandler) List(w http.ResponseWriter, r *http.Request) {
	commentType := model.EntityType(r.PathValue("type"))
	parent := r.PathValue("parent")

	before := r.URL.Query().Get("before")
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	if limit == 0 {
		limit = 10
	}
	userId := r.Context().Value(model.UserIDKey).(string)
	// If listing comments for a question, ensure the requesting user has voted for that question
	if commentType == model.QuestionType {
		vote, err := h.svc.Vote().FindByUserAndQuestion(r.Context(), userId, parent)
		if err != nil {
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
			return
		}
		if vote == nil || vote.Choice == "" {
			error_response.Write(w, http.StatusForbidden, "NOT_VOTED", "User has not voted for this question", nil)
			return
		}
	}
	comments, err := h.svc.Comment().List(r.Context(), userId, commentType, parent, before, limit)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.MarshalWrite(w, comments)
}
