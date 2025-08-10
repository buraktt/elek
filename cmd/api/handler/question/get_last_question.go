package questionhandler

import (
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/util/http_util"
	"encoding/json"
	"net/http"
)

func (h *QuestionHandler) GetLastQuestion(w http.ResponseWriter, r *http.Request) {
	if !http_util.CheckMethod(w, r, http.MethodGet) {
		return
	}
	question, err := h.svc.Question().GetLastQuestion(r.Context())
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", "Error retrieving question", nil)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(question)
}
