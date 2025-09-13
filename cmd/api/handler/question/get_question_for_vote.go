package questionhandler

import (
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
)

func (h *QuestionHandler) GetQuestionForVote(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("questionId")

	question, err := h.svc.Question().GetQuestionForVote(r.Context(), id)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}

	if question == nil {
		error_response.Write(w, http.StatusNotFound, "QUESTION_NOT_FOUND", "Question not found", nil)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.MarshalWrite(w, question)
}
