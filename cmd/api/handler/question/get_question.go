package questionhandler

import (
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/util/http_util"
	"encoding/json"
	"net/http"
	"strings"
)

func (h *QuestionHandler) GetQuestion(w http.ResponseWriter, r *http.Request) {
	if !http_util.CheckMethod(w, r, http.MethodGet) {
		return
	}
	id := strings.TrimPrefix(r.URL.Path, "/question/")
	question, err := h.svc.Question().GetQuestion(r.Context(), id)
	if err != nil {
		if err.Error() == "NOT_VOTED" {
			error_response.Write(w, http.StatusForbidden, "NOT_VOTED", "User has not voted for this question", nil)
			return
		}
		error_response.Write(w, http.StatusNotFound, "QUESTION_NOT_FOUND", "Question not found", nil)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(question)
}
