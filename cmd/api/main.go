package main

import (
	"elek/api/cmd/api/handler"
	"elek/api/cmd/api/middleware/auth"
	"elek/api/pkg/util/database"
	"elek/api/pkg/data"
	"elek/api/pkg/service"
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

	mux.HandleFunc("/user/register", routeHandlers.User().Register)
	mux.HandleFunc("/user/loginWithEmail", routeHandlers.User().LoginWithEmail)
	mux.HandleFunc("/user/refreshAccessToken", routeHandlers.User().RefreshAccessToken)
	mux.HandleFunc("/user/me", auth.WithAuth(routeHandlers.User().Me))
	mux.HandleFunc("/user/updateCategories", auth.WithAuth(routeHandlers.User().UpdateCategories))
	mux.HandleFunc("/user/updateInfo", auth.WithAuth(routeHandlers.User().UpdateInfo))
	mux.HandleFunc("/user/uploadImage", auth.WithAuth(routeHandlers.User().UploadImage))
	mux.HandleFunc("/user/finalizeUploadImage", auth.WithAuth(routeHandlers.User().FinalizeUploadImage))
	mux.HandleFunc("/user/removeProfileImage", auth.WithAuth(routeHandlers.User().RemoveProfileImage))
	mux.HandleFunc("GET /user/similar", auth.WithAuth(routeHandlers.User().Similar))
	mux.HandleFunc("GET /user/{id}/similarity", auth.WithAuth(routeHandlers.Vote().Similarity))
	mux.HandleFunc("/user/", auth.WithAuth(routeHandlers.User().GetUser))
	mux.HandleFunc("/question/getLastQuestion", auth.WithAuth(routeHandlers.Question().GetLastQuestion))
	mux.HandleFunc("/question/getNextQuestion", auth.WithAuth(routeHandlers.Question().GetNextQuestion))
	mux.HandleFunc("/question/", auth.WithAuth(routeHandlers.Question().GetQuestion))
	mux.HandleFunc("/category/create", auth.WithAuth(routeHandlers.Category().Create))
	mux.HandleFunc("/category/listCategories", auth.WithAuth(routeHandlers.Category().ListAllActive))
	mux.HandleFunc("/vote/saveVote", auth.WithAuth(routeHandlers.Vote().SaveVote))
	mux.HandleFunc("/vote/getMyVotes", auth.WithAuth(routeHandlers.Vote().GetMyVotes))
	mux.HandleFunc("GET /vote/{choiceId}/voters", auth.WithAuth(routeHandlers.Vote().GetVoters))

	mux.HandleFunc("/reaction/create", auth.WithAuth(routeHandlers.Reaction().CreateReaction))
	mux.HandleFunc("/reaction/remove/", auth.WithAuth(routeHandlers.Reaction().DeleteReaction))

	mux.HandleFunc("/comment/create", auth.WithAuth(routeHandlers.Comment().Create))
	mux.HandleFunc("/comment/", auth.WithAuth(routeHandlers.Comment().List))

	mux.HandleFunc("/chat/create", auth.WithAuth(routeHandlers.Chat().CreateChat))
	mux.HandleFunc("/chats", auth.WithAuth(routeHandlers.Chat().GetChats))
	mux.HandleFunc("/chat/", auth.WithAuth(routeHandlers.Chat().GetChat))
	mux.HandleFunc("/chat/{id}/messages", auth.WithAuth(routeHandlers.Chat().GetMessages))
	mux.HandleFunc("/chat/{id}/messages/create", auth.WithAuth(routeHandlers.Chat().CreateMessage))
	mux.HandleFunc("/chat/{id}/view", auth.WithAuth(routeHandlers.Chat().UpdateLastViewedAt))

	mux.HandleFunc("/user/block", auth.WithAuth(routeHandlers.BlockedUser().BlockUser))
	mux.HandleFunc("/user/unblock", auth.WithAuth(routeHandlers.BlockedUser().RemoveBlock))
	mux.HandleFunc("/user/blocked_users", auth.WithAuth(routeHandlers.BlockedUser().ListBlockedUsers))

	mux.HandleFunc("/feed/list", auth.WithAuth(routeHandlers.Feed().List))

	mux.HandleFunc("/following/follow", auth.WithAuth(routeHandlers.Following().Follow))
	mux.HandleFunc("/following/unfollow", auth.WithAuth(routeHandlers.Following().Unfollow))
	mux.HandleFunc("GET /following/{type}/list", auth.WithAuth(routeHandlers.Following().GetFollowed))
	mux.HandleFunc("GET /badge/{userID}", auth.WithAuth(routeHandlers.Badge().GetByUser))

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080" // Default port if not set in .env
	}
	fmt.Printf("Server listening on port %s\n", port)
	log.Fatal(http.ListenAndServe(":"+port, mux))
}
