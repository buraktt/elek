package main

import (
	"elek/api/cmd/api/handler"
	"elek/api/cmd/api/middleware/auth"
	"elek/api/pkg/data"
	"elek/api/pkg/service"
	"elek/api/pkg/util/database"
	"fmt"
	"log"
	"net/http"
	"os"

	_ "github.com/joho/godotenv/autoload"
)

func main() {
	log.Printf("Starting Elek API %s", os.Getenv("ENVIRONMENT"))
	client, err := database.Connect(os.Getenv("MONGO_URI"))
	if err != nil {
		log.Fatal(err)
	}

	db := client.Database("elek_api")
	data := data.New(db)
	svc := service.New(data)

	routeHandlers := handler.New(svc)

	mux := http.NewServeMux()

	mux.HandleFunc("POST /user/register", routeHandlers.User().Register)
	mux.HandleFunc("POST /user/loginWithEmail", routeHandlers.User().LoginWithEmail)
	mux.HandleFunc("POST /user/loginWithGoogle", routeHandlers.User().LoginWithGoogle)
	mux.HandleFunc("POST /user/loginWithApple", routeHandlers.User().LoginWithApple)
	mux.HandleFunc("POST /user/refreshAccessToken", routeHandlers.User().RefreshAccessToken)
	mux.HandleFunc("GET /user/me", auth.WithAuth(routeHandlers.User().Me))
	mux.HandleFunc("POST /user/updateCategories", auth.WithAuth(routeHandlers.User().UpdateCategories))
	mux.HandleFunc("POST /user/updateInfo", auth.WithAuth(routeHandlers.User().UpdateInfo))
	mux.HandleFunc("POST /user/uploadImage", auth.WithAuth(routeHandlers.User().UploadImage))
	mux.HandleFunc("POST /user/finalizeUploadImage", auth.WithAuth(routeHandlers.User().FinalizeUploadImage))
	mux.HandleFunc("POST /user/removeProfileImage", auth.WithAuth(routeHandlers.User().RemoveProfileImage))
	mux.HandleFunc("GET /user/similar", auth.WithAuth(routeHandlers.User().Similar))
	mux.HandleFunc("GET /user/{id}/similarity", auth.WithAuth(routeHandlers.Vote().Similarity))
	mux.HandleFunc("GET /user/{id}", auth.WithAuth(routeHandlers.User().GetUser))
	mux.HandleFunc("GET /question/getLastQuestion", auth.WithAuth(routeHandlers.Question().GetLastQuestion))
	mux.HandleFunc("GET /question/getNextQuestion", auth.WithAuth(routeHandlers.Question().GetNextQuestion))
	mux.HandleFunc("GET /question/{questionId}", auth.WithAuth(routeHandlers.Question().GetQuestion))
	mux.HandleFunc("GET /question/{questionId}/forVote", auth.WithAuth(routeHandlers.Question().GetQuestionForVote))
	mux.HandleFunc("POST /category/create", auth.WithAuth(routeHandlers.Category().Create))
	mux.HandleFunc("GET /category/listCategories", auth.WithAuth(routeHandlers.Category().ListAllActive))
	mux.HandleFunc("POST /vote/saveVote", auth.WithAuth(routeHandlers.Vote().SaveVote))
	mux.HandleFunc("GET /vote/getMyVotes", auth.WithAuth(routeHandlers.Vote().GetMyVotes))
	mux.HandleFunc("GET /vote/{choiceId}/voters", auth.WithAuth(routeHandlers.Vote().GetVoters))

	mux.HandleFunc("POST /reaction/create", auth.WithAuth(routeHandlers.Reaction().CreateReaction))
	mux.HandleFunc("POST /reaction/remove/{reactionId}", auth.WithAuth(routeHandlers.Reaction().DeleteReaction))

	mux.HandleFunc("POST /comment/create", auth.WithAuth(routeHandlers.Comment().Create))
	mux.HandleFunc("GET /comment/{type}/{parent}", auth.WithAuth(routeHandlers.Comment().List))

	mux.HandleFunc("POST /chat/create", auth.WithAuth(routeHandlers.Chat().CreateChat))
	mux.HandleFunc("GET /chats", auth.WithAuth(routeHandlers.Chat().GetChats))
	mux.HandleFunc("GET /chat/{chatId}", auth.WithAuth(routeHandlers.Chat().GetChat))
	mux.HandleFunc("GET /chat/{id}/messages", auth.WithAuth(routeHandlers.Chat().GetMessages))
	mux.HandleFunc("POST /chat/{id}/messages/create", auth.WithAuth(routeHandlers.Chat().CreateMessage))
	mux.HandleFunc("POST /chat/{id}/view", auth.WithAuth(routeHandlers.Chat().UpdateLastViewedAt))

	mux.HandleFunc("POST /user/block", auth.WithAuth(routeHandlers.BlockedUser().BlockUser))
	mux.HandleFunc("POST /user/unblock", auth.WithAuth(routeHandlers.BlockedUser().RemoveBlock))
	mux.HandleFunc("GET /user/blocked_users", auth.WithAuth(routeHandlers.BlockedUser().ListBlockedUsers))

	mux.HandleFunc("GET /feed/list", auth.WithAuth(routeHandlers.Feed().List))
	mux.HandleFunc("GET /feed/count", auth.WithAuth(routeHandlers.Feed().Count))

	mux.HandleFunc("POST /following/follow", auth.WithAuth(routeHandlers.Following().Follow))
	mux.HandleFunc("POST /following/unfollow", auth.WithAuth(routeHandlers.Following().Unfollow))
	mux.HandleFunc("GET /following/{type}/list", auth.WithAuth(routeHandlers.Following().GetFollowed))
	mux.HandleFunc("GET /badge/{userID}", auth.WithAuth(routeHandlers.Badge().GetByUser))
	mux.HandleFunc("DELETE /user/deleteAccount", auth.WithAuth(routeHandlers.User().DeleteAccount))

	mux.HandleFunc("GET /device/list", auth.WithAuth(routeHandlers.Device().GetUserDevices))
	mux.HandleFunc("POST /device/unregister", auth.WithAuth(routeHandlers.Device().UnregisterDevice))
	mux.HandleFunc("POST /device/register", auth.WithAuth(routeHandlers.Device().Register))

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080" // Default port if not set in .env
	}
	fmt.Printf("Server listening on port %s\n", port)
	log.Fatal(http.ListenAndServe(":"+port, mux))
}
