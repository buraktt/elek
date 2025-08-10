package userhandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/util/http_util"
	"encoding/json"
	"net/http"
)

func (h *UserHandler) UpdateCategories(w http.ResponseWriter, r *http.Request) {
	if !http_util.CheckMethod(w, r, http.MethodPost) {
		return
	}

	userId := r.Context().Value("userId").(string)

	var req model.UpdateCategoriesRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body", nil)
		return
	}

	resp, err := h.svc.User().UpdateCategories(userId, req.Categories)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(resp)
}
