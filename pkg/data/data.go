package data

import (
	"sync"

	"go.mongodb.org/mongo-driver/mongo"
)

type DataInterface interface {
	Reaction() ReactionRepositoryInterface
	Question() QuestionRepositoryInterface
	User() UserRepositoryInterface
	Vote() VoteRepositoryInterface
	Feed() FeedRepositoryInterface
	Comment() CommentRepositoryInterface
	RefreshToken() RefreshTokenRepositoryInterface
	Identity() IdentityRepositoryInterface
	BlockedUser() BlockedUserRepositoryInterface
	Badge() BadgeRepositoryInterface
	Category() CategoryRepositoryInterface
	Chat() ChatRepositoryInterface
	Following() FollowingRepositoryInterface
	Image() ImageRepositoryInterface
	DeviceToken() DeviceTokenRepositoryInterface
	Database() mongo.Database
}

type Data struct {
	database     mongo.Database
	reaction     ReactionRepositoryInterface
	question     QuestionRepositoryInterface
	user         UserRepositoryInterface
	vote         VoteRepositoryInterface
	feed         FeedRepositoryInterface
	comment      CommentRepositoryInterface
	refreshToken RefreshTokenRepositoryInterface
	identity     IdentityRepositoryInterface
	blockedUser  BlockedUserRepositoryInterface
	badge        BadgeRepositoryInterface
	category     CategoryRepositoryInterface
	chat         ChatRepositoryInterface
	following    FollowingRepositoryInterface
	image        ImageRepositoryInterface
	deviceToken  DeviceTokenRepositoryInterface
}

var dataInstance *Data
var dataOnce = &sync.Once{}

func New(database *mongo.Database) DataInterface {
	dataOnce.Do(func() {
		dataInstance = &Data{
			database:     *database,
			reaction:     NewReactionRepository(*database),
			question:     NewQuestionRepository(*database),
			user:         NewUserRepository(*database),
			vote:         NewVoteRepository(*database),
			feed:         NewFeedRepository(*database),
			comment:      NewCommentRepository(*database),
			refreshToken: NewRefreshTokenRepository(*database),
			identity:     NewIdentityRepository(*database),
			blockedUser:  NewBlockedUserRepository(*database),
			badge:        NewBadgeRepository(*database),
			category:     NewCategoryRepository(*database),
			chat:         NewChatRepository(*database),
			following:    NewFollowingRepository(*database),
			image:        NewImageRepository(*database),
			deviceToken:  NewDeviceTokenRepository(*database),
		}
	})

	return dataInstance
}

func (d *Data) Reaction() ReactionRepositoryInterface {
	return d.reaction
}

func (d *Data) Question() QuestionRepositoryInterface {
	return d.question
}

func (d *Data) User() UserRepositoryInterface {
	return d.user
}

func (d *Data) Vote() VoteRepositoryInterface {
	return d.vote
}

func (d *Data) Feed() FeedRepositoryInterface {
	return d.feed
}

func (d *Data) Comment() CommentRepositoryInterface {
	return d.comment
}

func (d *Data) RefreshToken() RefreshTokenRepositoryInterface {
	return d.refreshToken
}

func (d *Data) Identity() IdentityRepositoryInterface {
	return d.identity
}

func (d *Data) BlockedUser() BlockedUserRepositoryInterface {
	return d.blockedUser
}

func (d *Data) Badge() BadgeRepositoryInterface {
	return d.badge
}

func (d *Data) Category() CategoryRepositoryInterface {
	return d.category
}

func (d *Data) Chat() ChatRepositoryInterface {
	return d.chat
}

func (d *Data) Following() FollowingRepositoryInterface {
	return d.following
}

func (d *Data) Image() ImageRepositoryInterface {
	return d.image
}

func (d *Data) DeviceToken() DeviceTokenRepositoryInterface {
	return d.deviceToken
}

func (d *Data) Database() mongo.Database {
	return d.database
}
