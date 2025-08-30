package auth

import (
	"context"
	"elek/api/pkg/model"
	jwtutil "elek/api/pkg/util/jwt"
	"net/http"
	"strings"
)

func WithAuth(next http.HandlerFunc) http.HandlerFunc {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		authHeader := r.Header.Get("Authorization")
		if authHeader == "" {
			http.Error(w, "Authorization header is missing", http.StatusUnauthorized)
			return
		}

		tokenString := strings.TrimPrefix(authHeader, "Bearer ")
		if tokenString == authHeader {
			http.Error(w, "Could not find bearer token in Authorization header", http.StatusUnauthorized)
			return
		}

		userId, err := jwtutil.VerifyAccessToken(tokenString)
		if err != nil {
			http.Error(w, "Invalid access token", http.StatusUnauthorized)
			return
		}

		ctx := context.WithValue(r.Context(), model.UserIDKey, userId)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}
