package questionhandler

import (
	"elek/api/pkg/service"
	"net/http"
)

type QuestionHandlerInterface interface {
	GetQuestion(w http.ResponseWriter, r *http.Request)
	GetNextQuestion(w http.ResponseWriter, r *http.Request)
	GetQuestionForVote(w http.ResponseWriter, r *http.Request)
	GetLastQuestion(w http.ResponseWriter, r *http.Request)
}

type QuestionHandler struct {
	svc service.ServiceInterface
}

func New(service service.ServiceInterface) QuestionHandlerInterface {
	return &QuestionHandler{
		svc: service,
	}
}
