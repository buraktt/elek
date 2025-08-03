package feedhandler

import (
	"encoding/json"
	"net/http"

	"elek/api/error_response"
	"elek/api/pkg/service"
)

type FeedHandlerInterface interface {
	List(w http.ResponseWriter, r *http.Request)
}

type FeedHandler struct {
	svc service.ServiceInterface
}

func New(service service.ServiceInterface) FeedHandlerInterface {
	return &FeedHandler{
		svc: service,
	}
}
func (h *FeedHandler) List(w http.ResponseWriter, r *http.Request) {
	userId, ok := r.Context().Value("userId").(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized")
		return
	}

	before := r.URL.Query().Get("before")
	after := r.URL.Query().Get("after")

	if after != "" {
		before = ""
	}

	feedItems, err := h.svc.Feed().List(userId, before, after, 10)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(feedItems)
}
