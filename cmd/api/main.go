package main

import (
	"context"
	"elek/api/auth"
	"elek/api/aws"
	"elek/api/badge"
	"elek/api/blocked_user"
	"elek/api/cache"
	"elek/api/category"
	"elek/api/chat"
	"elek/api/comment"
	"elek/api/database"
	"elek/api/email"
	"elek/api/feed"
	"elek/api/following"
	"elek/api/identity"
	"elek/api/image"
	"elek/api/qdrant"
	"elek/api/question"
	"elek/api/queue"
	"elek/api/reaction"
	"elek/api/s3"
	"elek/api/user"
	"elek/api/vote"
	"fmt"
	"log"
	"net/http"
	"os"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"

	_ "github.com/joho/godotenv/autoload"
)

func main() {
	log.Printf("Starting Elek API %s", os.Getenv("ENVIRONMENT"))
	redisClient, err := cache.NewRedisClient(os.Getenv("REDIS_URL"))
	if err != nil {
		log.Fatal(err)
	}
	s3Session, err := aws.NewSession(os.Getenv("S3_ENDPOINT"), os.Getenv("S3_ACCESS_KEY_ID"), os.Getenv("S3_SECRET_ACCESS_KEY"), os.Getenv("S3_REGION"))
	if err != nil {
		log.Fatal(err)
	}
	client, err := database.Connect(os.Getenv("MONGO_URI"))
	if err != nil {
		log.Fatal(err)
	}

	db := client.Database("elek_api")

	userRepository := user.NewRepository(db)
	identityRepository := identity.NewRepository(db)
	categoryRepository := category.NewRepository(db)
	questionRepository := question.NewRepository(db)
	voteRepository := vote.NewRepository(db)
	reactionRepository := reaction.NewRepository(db)
	chatRepository := chat.NewRepository(db)
	blockedUserRepository := blocked_user.NewRepository(db)
	imageRepository := image.NewRepository(db)
	feedRepository := feed.NewRepository(db)
	followingRepository := following.NewRepository(db)
	badgeRepository := badge.NewRepository(db)

	feedCollection := db.Collection("feed")
	feedCollection.Indexes().CreateOne(context.Background(), mongo.IndexModel{
		Keys: bson.M{"entities": 1},
	})

	awsSession, err := aws.NewSession("", os.Getenv("AWS_ACCESS_KEY_ID"), os.Getenv("AWS_SECRET_ACCESS_KEY"), os.Getenv("AWS_REGION"))
	if err != nil {
		log.Fatal(err)
	}

	publisher := queue.NewPublisher(awsSession)

	qdrantService, err := qdrant.NewService(os.Getenv("QDRANT_HOSTNAME"), os.Getenv("QDRANT_TLS_ENABLED"), os.Getenv("QDRANT_API_KEY"))
	if err != nil {
		log.Fatal(err)
	}

	identityService := identity.NewService(identityRepository, publisher)
	refreshTokenRepository := identity.NewRefreshTokenRepository(db)
	refreshTokenService := identity.NewRefreshTokenService(refreshTokenRepository)
	s3Service := s3.NewService(s3Session, os.Getenv("S3_BUCKET_NAME"))
	imageService := image.NewService(imageRepository)
	feedService := feed.NewService(feedRepository)
	followingService := following.NewService(followingRepository, feedService)
	userService := user.NewService(userRepository, categoryRepository, identityService, refreshTokenService, imageService, s3Service, followingService, blockedUserRepository, publisher, qdrantService)
	categoryService := category.NewService(categoryRepository)
	voteService := vote.NewService(voteRepository, feedService, qdrantService)
	questionService := question.NewService(questionRepository, userRepository)
	commentRepository := comment.NewRepository(db)
	commentService := comment.NewService(commentRepository, voteRepository, userRepository, feedService)
	reactionService := reaction.NewService(reactionRepository, userService, questionService, commentService, qdrantService)
	chatService := chat.NewService(chatRepository)
	blockedUserService := blocked_user.NewService(blockedUserRepository)
	badgeService := badge.NewService(badgeRepository, feedService)
	_ = cache.NewRedisService(redisClient)

	userHandler := user.NewHandler(userService)
	categoryHandler := category.NewHandler(categoryService)
	questionHandler := question.NewHandler(questionService)
	voteHandler := vote.NewHandler(voteService)
	reactionHandler := reaction.NewHandler(reactionService, userService, questionService, commentService)
	commentHandler := comment.NewHandler(commentService)
	chatHandler := chat.NewHandler(chatService)
	blockedUserHandler := blocked_user.NewHandler(blockedUserService)
	feedHandler := feed.NewHandler(feedService)
	followingHandler := following.NewHandler(followingService)
	badgeHandler := badge.NewHandler(badgeService)

	// email
	emailSvc, err := email.NewSesService()
	if err != nil {
		log.Fatal(err)
	}
	consumer := queue.NewConsumer(awsSession, emailSvc, s3Service, imageService, voteRepository, qdrantService, publisher)
	go consumer.Consume()

	mux := http.NewServeMux()

	mux.HandleFunc("/user/register", userHandler.Register)
	mux.HandleFunc("/user/loginWithEmail", userHandler.LoginWithEmail)
	mux.HandleFunc("/user/refreshAccessToken", userHandler.RefreshAccessToken)
	mux.HandleFunc("/user/me", auth.WithAuth(userHandler.Me))
	mux.HandleFunc("/user/updateCategories", auth.WithAuth(userHandler.UpdateCategories))
	mux.HandleFunc("/user/updateInfo", auth.WithAuth(userHandler.UpdateInfo))
	mux.HandleFunc("/user/uploadImage", auth.WithAuth(userHandler.UploadImage))
	mux.HandleFunc("/user/finalizeUploadImage", auth.WithAuth(userHandler.FinalizeUploadImage))
	mux.HandleFunc("/user/removeProfileImage", auth.WithAuth(userHandler.RemoveProfileImage))
	mux.HandleFunc("GET /user/similar", auth.WithAuth(userHandler.Similar))
	mux.HandleFunc("GET /user/{id}/similarity", auth.WithAuth(voteHandler.Similarity))
	mux.HandleFunc("/user/", auth.WithAuth(userHandler.GetUser))
	mux.HandleFunc("/question/getNextQuestion", auth.WithAuth(questionHandler.GetNextQuestion))
	mux.HandleFunc("/question/", auth.WithAuth(questionHandler.GetQuestion))
	mux.HandleFunc("/category/create", auth.WithAuth(categoryHandler.Create))
	mux.HandleFunc("/category/listCategories", auth.WithAuth(categoryHandler.ListAllActive))
	mux.HandleFunc("/vote/saveVote", auth.WithAuth(voteHandler.SaveVote))
	mux.HandleFunc("/vote/getMyVotes", auth.WithAuth(voteHandler.GetMyVotes))
	mux.HandleFunc("GET /vote/{choiceId}/voters", auth.WithAuth(voteHandler.GetVoters))

	mux.HandleFunc("/reaction/create", auth.WithAuth(reactionHandler.CreateReaction))
	mux.HandleFunc("/reaction/remove/", auth.WithAuth(reactionHandler.DeleteReaction))

	mux.HandleFunc("/comment/create", auth.WithAuth(commentHandler.Create))
	mux.HandleFunc("/comment/", auth.WithAuth(commentHandler.List))

	mux.HandleFunc("/chat/create", auth.WithAuth(chatHandler.CreateChat))
	mux.HandleFunc("/chats", auth.WithAuth(chatHandler.GetChats))
	mux.HandleFunc("/chat/", auth.WithAuth(chatHandler.GetChat))
	mux.HandleFunc("/chat/{id}/messages", auth.WithAuth(chatHandler.GetMessages))
	mux.HandleFunc("/chat/{id}/messages/create", auth.WithAuth(chatHandler.CreateMessage))
	mux.HandleFunc("/chat/{id}/view", auth.WithAuth(chatHandler.UpdateLastViewedAt))

	mux.HandleFunc("/user/block", auth.WithAuth(blockedUserHandler.BlockUser))
	mux.HandleFunc("/user/unblock", auth.WithAuth(blockedUserHandler.RemoveBlock))
	mux.HandleFunc("/user/blocked_users", auth.WithAuth(blockedUserHandler.ListBlockedUsers))

	mux.HandleFunc("/feed/list", auth.WithAuth(feedHandler.List))

	mux.HandleFunc("/following/follow", auth.WithAuth(followingHandler.Follow))
	mux.HandleFunc("/following/unfollow", auth.WithAuth(followingHandler.Unfollow))
	mux.HandleFunc("GET /following/{type}/list", auth.WithAuth(followingHandler.GetFollowed))

	mux.HandleFunc("GET /badge/{userID}", auth.WithAuth(badgeHandler.GetByUser))

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080" // Default port if not set in .env
	}
	fmt.Printf("Server listening on port %s\n", port)
	log.Fatal(http.ListenAndServe(":"+port, mux))
}
