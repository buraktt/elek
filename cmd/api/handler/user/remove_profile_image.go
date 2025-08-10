package userhandler

import (
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/util/http_util"
	"net/http"
)

func (h *UserHandler) RemoveProfileImage(w http.ResponseWriter, r *http.Request) {
	if !http_util.CheckMethod(w, r, http.MethodPost) {
		return
	}

	userId := r.Context().Value("userId").(string)

	err := h.svc.User().RemoveProfileImage(userId)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}

	w.WriteHeader(http.StatusOK)
}
