package sentry

import (
	"net/http"
	"time"

	sentrygo "github.com/getsentry/sentry-go"
)

func WithSentry(next http.HandlerFunc) http.HandlerFunc {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if err := recover(); err != nil {
				sentrygo.CurrentHub().Recover(err)
				sentrygo.Flush(2 * time.Second) // Wait for the event to be sent
				http.Error(w, "Internal Server Error", http.StatusInternalServerError)
			}
		}()
		next.ServeHTTP(w, r)
	})
}

func WithSentryHandler(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if err := recover(); err != nil {
				sentrygo.CurrentHub().Recover(err)
				sentrygo.Flush(2 * time.Second) // Wait for the event to be sent
				http.Error(w, "Internal Server Error", http.StatusInternalServerError)
			}
		}()
		next.ServeHTTP(w, r)
	})
}
