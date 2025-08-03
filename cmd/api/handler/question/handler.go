package questionhandler

import (
	"elek/api/error_response"
	"elek/api/pkg/model"
	"elek/api/pkg/service"
	"encoding/json"
	"net/http"
	"strings"
)

type QuestionHandlerInterface interface {
	GetQuestion(w http.ResponseWriter, r *http.Request)
	GetNextQuestion(w http.ResponseWriter, r *http.Request)
}

type QuestionHandler struct {
	svc service.ServiceInterface
}

func New(service service.ServiceInterface) QuestionHandlerInterface {
	return &QuestionHandler{
		svc: service,
	}
}

func (h *QuestionHandler) GetQuestion(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimPrefix(r.URL.Path, "/question/")
	question, err := h.svc.Question().GetQuestion(r.Context(), id)
	if err != nil {
		if err.Error() == "NOT_VOTED" {
			error_response.Write(w, http.StatusForbidden, "NOT_VOTED", "User has not voted for this question")
			return
		}
		error_response.Write(w, http.StatusNotFound, "QUESTION_NOT_FOUND", "Question not found")
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(question)
}

func (h *QuestionHandler) GetNextQuestion(w http.ResponseWriter, r *http.Request) {
	userId := r.Context().Value("userId").(string)
	if userId == "" {
		error_response.Write(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized")
		return
	}

	question, err := h.svc.Question().GetNextQuestion(r.Context(), userId)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	if question == nil {
		error_response.Write(w, http.StatusNotFound, "NO_MORE_QUESTIONS", "No more questions available in the selected categories.")
		return
	}

	var nextQuestion model.NextQuestion
	nextQuestion.ID = question.ID
	nextQuestion.Label = question.Label
	for _, choice := range question.Choices {
		nextQuestion.Choices = append(nextQuestion.Choices, model.NextQuestionChoice{
			ID:    choice.ID,
			Label: choice.Label,
		})
	}
	nextQuestion.Category = question.Category

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(nextQuestion)
}
