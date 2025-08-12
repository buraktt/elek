package questionhandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/util/http_util"
	"encoding/json"
	"net/http"
)

func (h *QuestionHandler) GetNextQuestion(w http.ResponseWriter, r *http.Request) {
	if !http_util.CheckMethod(w, r, http.MethodGet) {
		return
	}
	userId, ok := r.Context().Value("userId").(string)
	if !ok || userId == "" {
		error_response.Write(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized", nil)
		return
	}

	question, err := h.svc.Question().GetNextQuestion(r.Context(), userId)
	if err != nil {
		if err == model.ErrBadge {
			error_response.Write(w, http.StatusBadRequest, model.ErrCodeBadgeNotSatisfied, err.Error(), map[string]interface{}{"mustNotHave": []string{model.BadgeVoteNotAllowed}})
			return
		}
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}

	if question == nil {
		error_response.Write(w, http.StatusNotFound, "NO_MORE_QUESTIONS", "No more questions available in the selected categories.", nil)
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
