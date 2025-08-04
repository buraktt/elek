package votehandler

import (
	"elek/api/pkg/service"
	"net/http"
)

type VoteHandlerInterface interface {
	SaveVote(w http.ResponseWriter, r *http.Request)
	GetMyVotes(w http.ResponseWriter, r *http.Request)
	GetVoters(w http.ResponseWriter, r *http.Request)
	Similarity(w http.ResponseWriter, r *http.Request)
}

type VoteHandler struct {
	svc service.ServiceInterface
}

func New(service service.ServiceInterface) VoteHandlerInterface {
	return &VoteHandler{
		svc: service,
	}
}
