package service

import (
	"elek/api/pkg/data"
	"elek/api/pkg/util/aws"
	"log"
	"os"
	"sync"
)

type ServiceInterface interface {
	Qdrant() QdrantServiceInterface
	Reaction() ReactionServiceInterface
	User() UserServiceInterface
	Question() QuestionServiceInterface
	S3() S3ServiceInterface
	Feed() FeedServiceInterface
	Vote() VoteServiceInterface
	Comment() CommentServiceInterface
	Identity() IdentityServiceInterface
	BlockedUser() BlockedUserServiceInterface
	Badge() BadgeServiceInterface
	Category() CategoryServiceInterface
	Chat() ChatServiceInterface
	Image() ImageServiceInterface
	Following() FollowingServiceInterface
	Publisher() PublisherServiceInterface
	Consumer() ConsumerServiceInterface
	Email() EmailServiceInterface
	RefreshToken() RefreshTokenServiceInterface
	Cache() CacheServiceInterface
	DeviceToken() DeviceTokenServiceInterface
	Notification() NotificationServiceInterface
}

type Service struct {
	qdrant       QdrantServiceInterface
	reaction     ReactionServiceInterface
	refreshToken RefreshTokenServiceInterface
	user         UserServiceInterface
	question     QuestionServiceInterface
	s3           S3ServiceInterface
	feed         FeedServiceInterface
	vote         VoteServiceInterface
	comment      CommentServiceInterface
	identity     IdentityServiceInterface
	blocked      BlockedUserServiceInterface
	badge        BadgeServiceInterface
	category     CategoryServiceInterface
	chat         ChatServiceInterface
	image        ImageServiceInterface
	following    FollowingServiceInterface
	publisher    PublisherServiceInterface
	consumer     ConsumerServiceInterface
	email        EmailServiceInterface
	cache        CacheServiceInterface
	deviceToken  DeviceTokenServiceInterface
	notification NotificationServiceInterface
}

var serviceInstance *Service
var serviceOnce = &sync.Once{}

func New(data data.DataInterface) ServiceInterface {
	serviceOnce.Do(func() {

		awsSession, err := aws.NewSession("", os.Getenv("AWS_ACCESS_KEY_ID"), os.Getenv("AWS_SECRET_ACCESS_KEY"), os.Getenv("AWS_REGION"))
		if err != nil {
			log.Fatal(err)
		}

		s3Session, err := aws.NewSession(os.Getenv("S3_ENDPOINT"), os.Getenv("S3_ACCESS_KEY_ID"), os.Getenv("S3_SECRET_ACCESS_KEY"), os.Getenv("S3_REGION"))
		if err != nil {
			log.Fatal(err)
		}

		redisClient, err := NewRedisClient(os.Getenv("REDIS_URL"))
		if err != nil {
			log.Fatal(err)
		}

		serviceInstance = &Service{
			qdrant:       NewQdrantService(os.Getenv("QDRANT_HOSTNAME"), os.Getenv("QDRANT_TLS_ENABLED"), os.Getenv("QDRANT_API_KEY")),
			reaction:     NewReactionService(data),
			user:         NewUserService(data),
			question:     NewQuestionService(data),
			s3:           NewS3Service(s3Session, os.Getenv("S3_BUCKET_NAME")),
			feed:         NewFeedService(data),
			vote:         NewVoteService(data),
			comment:      NewCommentService(data),
			identity:     NewIdentityService(data),
			blocked:      NewBlockedUserService(data),
			badge:        NewBadgeService(data),
			category:     NewCategoryService(data),
			chat:         NewChatService(data),
			image:        NewImageService(data),
			following:    NewFollowingService(data),
			publisher:    NewPublisherService(awsSession, os.Getenv("SQS_QUEUE_URL")),
			consumer:     NewConsumerService(data, awsSession, os.Getenv("SQS_QUEUE_URL")),
			email:        NewEmailService(os.Getenv("AWS_REGION")),
			refreshToken: NewRefreshTokenService(data),
			cache:        NewCacheService(redisClient),
			deviceToken:  NewDeviceTokenService(data),
			notification: NewNotificationService(os.Getenv("FIREBASE_SERVICE_ACCOUNT_KEY")),
		}
		serviceInstance.qdrant.SetSvc(serviceInstance)
		serviceInstance.reaction.SetSvc(serviceInstance)
		serviceInstance.user.SetSvc(serviceInstance)
		serviceInstance.question.SetSvc(serviceInstance)
		serviceInstance.s3.SetSvc(serviceInstance)
		serviceInstance.feed.SetSvc(serviceInstance)
		serviceInstance.vote.SetSvc(serviceInstance)
		serviceInstance.comment.SetSvc(serviceInstance)
		serviceInstance.identity.SetSvc(serviceInstance)
		serviceInstance.blocked.SetSvc(serviceInstance)
		serviceInstance.badge.SetSvc(serviceInstance)
		serviceInstance.category.SetSvc(serviceInstance)
		serviceInstance.chat.SetSvc(serviceInstance)
		serviceInstance.image.SetSvc(serviceInstance)
		serviceInstance.following.SetSvc(serviceInstance)
		serviceInstance.publisher.SetSvc(serviceInstance)
		serviceInstance.consumer.SetSvc(serviceInstance)
		serviceInstance.email.SetSvc(serviceInstance)
		serviceInstance.refreshToken.SetSvc(serviceInstance)
		serviceInstance.cache.SetSvc(serviceInstance)
		serviceInstance.deviceToken.SetSvc(serviceInstance)
		serviceInstance.notification.SetSvc(serviceInstance)
	})

	return serviceInstance
}

func (s *Service) Cache() CacheServiceInterface {
	return s.cache
}

func (s *Service) Qdrant() QdrantServiceInterface {
	return s.qdrant
}

func (s *Service) Reaction() ReactionServiceInterface {
	return s.reaction
}

func (s *Service) User() UserServiceInterface {
	return s.user
}

func (s *Service) Question() QuestionServiceInterface {
	return s.question
}

func (s *Service) S3() S3ServiceInterface {
	return s.s3
}

func (s *Service) Feed() FeedServiceInterface {
	return s.feed
}

func (s *Service) Vote() VoteServiceInterface {
	return s.vote
}

func (s *Service) Comment() CommentServiceInterface {
	return s.comment
}

func (s *Service) Identity() IdentityServiceInterface {
	return s.identity
}

func (s *Service) BlockedUser() BlockedUserServiceInterface {
	return s.blocked
}

func (s *Service) Badge() BadgeServiceInterface {
	return s.badge
}

func (s *Service) Category() CategoryServiceInterface {
	return s.category
}

func (s *Service) Chat() ChatServiceInterface {
	return s.chat
}

func (s *Service) Image() ImageServiceInterface {
	return s.image
}

func (s *Service) Following() FollowingServiceInterface {
	return s.following
}

func (s *Service) Publisher() PublisherServiceInterface {
	return s.publisher
}

func (s *Service) Consumer() ConsumerServiceInterface {
	return s.consumer
}

func (s *Service) Email() EmailServiceInterface {
	return s.email
}

func (s *Service) RefreshToken() RefreshTokenServiceInterface {
	return s.refreshToken
}

func (s *Service) DeviceToken() DeviceTokenServiceInterface {
	return s.deviceToken
}

func (s *Service) Notification() NotificationServiceInterface {
	return s.notification
}
