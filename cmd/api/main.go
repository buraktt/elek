package main

import (
	"elek/api/cmd/api/handler"
	"elek/api/cmd/api/middleware/auth"
	"elek/api/cmd/api/middleware/ratelimit"
	sentrymw "elek/api/cmd/api/middleware/sentry"
	"elek/api/pkg/data"
	"elek/api/pkg/service"
	"elek/api/pkg/util/database"
	"fmt"
	"log"
	"net/http"
	"os"
	"time"

	"github.com/getsentry/sentry-go"
	_ "github.com/joho/godotenv/autoload"
)

func main() {
	log.Printf("Starting Elek API %s", os.Getenv("ENVIRONMENT"))

	err := sentry.Init(sentry.ClientOptions{
		Dsn: os.Getenv("SENTRY_DSN"),
	})
	if err != nil {
		log.Fatalf("sentry.Init: %s", err)
	}
	defer sentry.Flush(2 * time.Second)
	log.Printf("SENTRY_DSN: %s", os.Getenv("SENTRY_DSN"))

	client, err := database.Connect(os.Getenv("MONGO_URI"))
	if err != nil {
		log.Fatal(err)
	}

	db := client.Database("elek_api")
	data := data.New(db)
	svc := service.New(data)

	routeHandlers := handler.New(svc)

	mux := http.NewServeMux()

	// Middleware composer helpers
	type Middleware func(http.HandlerFunc) http.HandlerFunc

	Chain := func(mws ...Middleware) Middleware {
		return func(final http.HandlerFunc) http.HandlerFunc {
			h := final
			// apply in reverse so Chain(a,b)(h) => a(b(h))
			for i := len(mws) - 1; i >= 0; i-- {
				h = mws[i](h)
			}
			return h
		}
	}

	// protect composes authentication then rate limiting.
	// Order: auth runs first, then rate limit sees ctx set by auth and can apply per-user limits.
	protect := func(h http.HandlerFunc) http.HandlerFunc {
		return Chain(Middleware(auth.WithAuth), Middleware(ratelimit.WithRateLimit))(h)
	}

	mux.HandleFunc("POST /user/register", routeHandlers.User().Register)
	mux.HandleFunc("POST /user/loginWithEmail", routeHandlers.User().LoginWithEmail)
	mux.HandleFunc("POST /user/loginWithGoogle", routeHandlers.User().LoginWithGoogle)
	mux.HandleFunc("POST /user/loginWithApple", routeHandlers.User().LoginWithApple)
	mux.HandleFunc("POST /user/refreshAccessToken", routeHandlers.User().RefreshAccessToken)
	mux.HandleFunc("GET /user/me", protect(routeHandlers.User().Me))
	mux.HandleFunc("POST /user/updateCategories", protect(routeHandlers.User().UpdateCategories))
	mux.HandleFunc("POST /user/updateInfo", protect(routeHandlers.User().UpdateInfo))
	mux.HandleFunc("POST /user/updateCommunicationSettings", protect(routeHandlers.User().UpdateCommunicationSettings))
	mux.HandleFunc("POST /user/uploadImage", protect(routeHandlers.User().UploadImage))
	mux.HandleFunc("POST /user/finalizeUploadImage", protect(routeHandlers.User().FinalizeUploadImage))
	mux.HandleFunc("POST /user/removeProfileImage", protect(routeHandlers.User().RemoveProfileImage))
	mux.HandleFunc("GET /user/similar", protect(routeHandlers.User().Similar))
	mux.HandleFunc("GET /user/{id}/similarity", protect(routeHandlers.Vote().Similarity))
	mux.HandleFunc("GET /user/{id}", protect(routeHandlers.User().GetUser))
	mux.HandleFunc("GET /question/getLastQuestion", protect(routeHandlers.Question().GetLastQuestion))
	mux.HandleFunc("GET /question/getNextQuestion", protect(routeHandlers.Question().GetNextQuestion))
	mux.HandleFunc("GET /question/{questionId}", protect(routeHandlers.Question().GetQuestion))
	mux.HandleFunc("GET /question/{questionId}/forVote", protect(routeHandlers.Question().GetQuestionForVote))
	mux.HandleFunc("POST /category/create", protect(routeHandlers.Category().Create))
	mux.HandleFunc("GET /category/listCategories", protect(routeHandlers.Category().ListAllActive))
	mux.HandleFunc("POST /vote/saveVote", protect(routeHandlers.Vote().SaveVote))
	mux.HandleFunc("GET /vote/getMyVotes", protect(routeHandlers.Vote().GetMyVotes))
	mux.HandleFunc("GET /vote/{choiceId}/voters", protect(routeHandlers.Vote().GetVoters))

	mux.HandleFunc("POST /reaction/create", protect(routeHandlers.Reaction().CreateReaction))
	mux.HandleFunc("POST /reaction/remove/{reactionId}", protect(routeHandlers.Reaction().DeleteReaction))

	mux.HandleFunc("POST /comment/create", protect(routeHandlers.Comment().Create))
	mux.HandleFunc("GET /comment/{type}/{parent}", protect(routeHandlers.Comment().List))

	mux.HandleFunc("POST /chat/create", protect(routeHandlers.Chat().CreateChat))
	mux.HandleFunc("GET /chats", protect(routeHandlers.Chat().GetChats))
	mux.HandleFunc("GET /chat/{chatId}", protect(routeHandlers.Chat().GetChat))
	mux.HandleFunc("GET /chat/{id}/messages", protect(routeHandlers.Chat().GetMessages))
	mux.HandleFunc("POST /chat/{id}/messages/create", protect(routeHandlers.Chat().CreateMessage))
	mux.HandleFunc("POST /chat/{id}/view", protect(routeHandlers.Chat().UpdateLastViewedAt))

	mux.HandleFunc("POST /user/block", protect(routeHandlers.BlockedUser().BlockUser))
	mux.HandleFunc("POST /user/unblock", protect(routeHandlers.BlockedUser().RemoveBlock))
	mux.HandleFunc("GET /user/blocked_users", protect(routeHandlers.BlockedUser().ListBlockedUsers))

	mux.HandleFunc("GET /feed/list", protect(routeHandlers.Feed().List))
	mux.HandleFunc("GET /feed/count", protect(routeHandlers.Feed().Count))

	mux.HandleFunc("POST /following/follow", protect(routeHandlers.Following().Follow))
	mux.HandleFunc("POST /following/unfollow", protect(routeHandlers.Following().Unfollow))
	mux.HandleFunc("GET /following/{type}/list", protect(routeHandlers.Following().GetFollowed))
	mux.HandleFunc("GET /badge/{userID}", protect(routeHandlers.Badge().GetByUser))
	mux.HandleFunc("DELETE /user/deleteAccount", protect(routeHandlers.User().DeleteAccount))

	mux.HandleFunc("GET /device/list", protect(routeHandlers.Device().GetUserDevices))
	mux.HandleFunc("POST /device/unregister", protect(routeHandlers.Device().UnregisterDevice))
	mux.HandleFunc("POST /device/register", protect(routeHandlers.Device().Register))

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080" // Default port if not set in .env
	}
	// Wrap the top-level mux so unmatched routes (404) also go through rate limiting.
	handler := http.Handler(mux)
	handler = ratelimit.WithRateLimitHandler(handler)
	handler = sentrymw.WithSentryHandler(handler)

	fmt.Printf("Server listening on port %s\n", port)
	log.Fatal(http.ListenAndServe(":"+port, handler))
}
