package question

import (
	"encoding/json"
	"net/http"
	"strings"

	"elek/api/error_response"
)

type Handler struct {
	service Service
}

func NewHandler(service Service) *Handler {
	return &Handler{
		service: service,
	}
}

func (h *Handler) GetQuestion(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimPrefix(r.URL.Path, "/question/")
	question, err := h.service.GetQuestion(r.Context(), id)
	if err != nil {
		error_response.Write(w, http.StatusNotFound, "QUESTION_NOT_FOUND", "Question not found")
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(question)
}
