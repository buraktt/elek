package commenthandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/util/http_util"
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
)

func (h *CommentHandler) List(w http.ResponseWriter, r *http.Request) {
	if !http_util.CheckMethod(w, r, http.MethodGet) {
		return
	}
	parts := strings.Split(strings.TrimPrefix(r.URL.Path, "/comment/"), "/")
	if len(parts) != 2 {
		error_response.Write(w, http.StatusBadRequest, "INVALID_URL", "Invalid URL", nil)
		return
	}
	commentType := model.EntityType(parts[0])
	parent := parts[1]

	before := r.URL.Query().Get("before")
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	if limit == 0 {
		limit = 10
	}
	userId := r.Context().Value("userId").(string)
	comments, err := h.svc.Comment().List(r.Context(), userId, commentType, parent, before, limit)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(comments)
}
