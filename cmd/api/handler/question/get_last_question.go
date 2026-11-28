package questionhandler

import (
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
)

func (h *QuestionHandler) GetLastQuestion(w http.ResponseWriter, r *http.Request) {
	question, err := h.svc.Question().GetLastQuestion(r.Context())
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", "Error retrieving question", nil)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_ = json.MarshalWrite(w, question)
}
