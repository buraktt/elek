package userhandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"net/http"
)

func (h *UserHandler) RemoveProfileImage(w http.ResponseWriter, r *http.Request) {

	userId := r.Context().Value(model.UserIDKey).(string)

	err := h.svc.User().RemoveProfileImage(r.Context(), userId)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}

	w.WriteHeader(http.StatusOK)
}
