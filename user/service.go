package user

import (
	"elek/api/blocked_user"
	"elek/api/category"
	"elek/api/following"
	"elek/api/identity"
	"elek/api/image"
	"elek/api/pkg/model"
	"elek/api/pkg/service"
	"elek/api/queue"
	"elek/api/s3"
	"fmt"
	"log"
	"math/rand"
	"os"
	"regexp"
	"time"

	"github.com/icrowley/fake"
	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
)

type UserService interface {
	Register(email string) (string, error)
	LoginWithEmail(email, password string) (string, string, error)
	RefreshAccessToken(refreshToken string) (string, error)
	GetMe(id string) (*model.User, error)
	UpdateCategories(userId string, categories []string) (model.MeResponse, error)
	UpdateInfo(userId, name string, birthdate time.Time, orientation model.Orientation) (model.MeResponse, error)
	IncrementLikes(id string) (*model.User, error)
	DecrementLikes(id string) (*model.User, error)
	IncrementDislikes(id string) (*model.User, error)
	DecrementDislikes(id string) (*model.User, error)
	UploadImage(userId string) (string, string, error)
	FinalizeUploadImage(userId, imageId string) (string, bool, error)
	RemoveProfileImage(userId string) error
	GetUser(id string, currentUserId string) (*model.UserResponse, error)
	GetSimilarUsers(userId string, limit uint64) ([]*model.UserResponse, error)
}

type userService struct {
	userRepository        UserRepository
	categoryRepository    category.Repository
	identityService       identity.IdentityService
	refreshTokenService   identity.RefreshTokenService
	imageService          image.ImageService
	s3Service             *s3.Service
	followingService      following.FollowingService
	blockedUserRepository blocked_user.BlockedUserRepository
	publisher             *queue.Publisher
	qdrantService         service.QdrantServiceInterface
}

func NewService(userRepository UserRepository, categoryRepository category.Repository, identityService identity.IdentityService, refreshTokenService identity.RefreshTokenService, imageService image.ImageService, s3Service *s3.Service, followingService following.FollowingService, blockedUserRepository blocked_user.BlockedUserRepository, publisher *queue.Publisher, qdrantService service.QdrantServiceInterface) UserService {
	return &userService{
		userRepository:        userRepository,
		categoryRepository:    categoryRepository,
		identityService:       identityService,
		refreshTokenService:   refreshTokenService,
		imageService:          imageService,
		s3Service:             s3Service,
		followingService:      followingService,
		blockedUserRepository: blockedUserRepository,
		publisher:             publisher,
		qdrantService:         qdrantService,
	}
}

func (s *userService) Register(email string) (string, error) {
	if !isEmailValid(email) {
		return "", ErrInvalidEmail
	}

	existingIdentity, err := s.identityService.FindByIdentity(email)
	if err != nil {
		return "", err
	}

	if existingIdentity != nil {
		return "", nil // User already exists
	}

	minAgeDays := 18 * 365
	maxAgeDays := 60 * 365
	randomDays := rand.Intn(maxAgeDays-minAgeDays) + minAgeDays
	birthdate := time.Now().AddDate(0, 0, -randomDays)

	userID, err := s.userRepository.Create(&model.User{
		IsActive:              true,
		RegistrationCompleted: true,
		SetupCompleted:        true,
		Birthdate:             &birthdate,
		Name:                  fake.UserName(),
	})
	if err != nil {
		return "", err
	}

	return userID, s.identityService.Create(email, userID, "123456")
}

func (s *userService) LoginWithEmail(email, password string) (string, string, error) {
	identityResult, err := s.identityService.Login(email, password)
	if err != nil {
		return "", "", err
	}

	if identityResult == nil {
		return "", "", ErrInvalidCredentials
	}

	accessToken, err := identity.GenerateAccessToken(identityResult.User)
	if err != nil {
		return "", "", err
	}

	refreshToken, err := s.refreshTokenService.Create(identityResult.User)
	if err != nil {
		return "", "", err
	}

	return accessToken, refreshToken, nil
}

func (s *userService) RefreshAccessToken(refreshToken string) (string, error) {
	userID, err := s.refreshTokenService.Validate(refreshToken)
	if err != nil {
		return "", err
	}

	return identity.GenerateAccessToken(userID)
}

func (s *userService) GetMe(id string) (*model.User, error) {
	return s.userRepository.FindByID(id)
}

func (s *userService) UpdateCategories(userId string, categories []string) (model.MeResponse, error) {
	updatedUser, err := s.userRepository.UpdateCategories(userId, categories)
	if err != nil {
		return model.MeResponse{}, err
	}

	return model.MeResponse{
		ID:                    updatedUser.ID,
		Name:                  updatedUser.Name,
		Birthdate:             updatedUser.Birthdate,
		Orientation:           updatedUser.Orientation,
		Categories:            updatedUser.Categories,
		RegistrationCompleted: updatedUser.RegistrationCompleted,
		SetupCompleted:        updatedUser.SetupCompleted,
	}, nil
}

func (s *userService) UpdateInfo(userId, name string, birthdate time.Time, orientation model.Orientation) (model.MeResponse, error) {
	now := time.Now()
	age := now.Year() - birthdate.Year()
	if now.YearDay() < birthdate.YearDay() {
		age--
	}

	if age < 18 {
		return model.MeResponse{}, ErrUserTooYoung
	}

	if !orientation.IsValid() {
		return model.MeResponse{}, ErrInvalidOrientation
	}

	updatedUser, err := s.userRepository.UpdateInfo(userId, name, birthdate, orientation)
	if err != nil {
		return model.MeResponse{}, err
	}

	return model.MeResponse{
		ID:                    updatedUser.ID,
		Name:                  updatedUser.Name,
		Birthdate:             updatedUser.Birthdate,
		Orientation:           updatedUser.Orientation,
		Categories:            updatedUser.Categories,
		RegistrationCompleted: updatedUser.RegistrationCompleted,
		SetupCompleted:        updatedUser.SetupCompleted,
	}, nil
}

func isEmailValid(email string) bool {
	emailRegex := regexp.MustCompile(`^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,4}$`)
	return emailRegex.MatchString(email)
}

func (s *userService) IncrementLikes(id string) (*model.User, error) {
	return s.userRepository.IncrementLikes(id)
}

func (s *userService) DecrementLikes(id string) (*model.User, error) {
	return s.userRepository.DecrementLikes(id)
}

func (s *userService) IncrementDislikes(id string) (*model.User, error) {
	return s.userRepository.IncrementDislikes(id)
}

func (s *userService) DecrementDislikes(id string) (*model.User, error) {
	return s.userRepository.DecrementDislikes(id)
}

func (s *userService) UploadImage(userId string) (string, string, error) {
	imageId := ksuid.New().String()
	key := fmt.Sprintf("user/%s/%s.jpg", userId, imageId)

	image, err := s.imageService.CreateImage(imageId, userId, key)
	if err != nil {
		return "", "", err
	}

	signedUrl, err := s.s3Service.GetSignedUploadURL(key)
	if err != nil {
		return "", "", err
	}

	return image.ID, signedUrl, nil
}

func (s *userService) FinalizeUploadImage(userId, imageId string) (string, bool, error) {
	now := time.Now()
	image, err := s.imageService.UpdateImage(userId, imageId, true, now, nil)
	if err != nil {
		return "", false, err
	}

	updates := bson.M{
		"profileImage":       image.Path,
		"isProfileImageSafe": image.IsSafe,
	}

	_, err = s.userRepository.FindAndUpdate(userId, updates)
	if err != nil {
		return "", false, err
	}

	err = s.publisher.Publish("createThumbnail", map[string]interface{}{
		"imageId": imageId,
	})

	if err != nil {
		log.Printf("Error publishing createThumbnail task: %v", err)
	}

	return os.Getenv("S3_PUBLIC_URL") + "/" + image.Path, image.IsSafe, nil
}

func (s *userService) RemoveProfileImage(userId string) error {
	_, err := s.userRepository.FindAndUpdate(userId, bson.M{
		"profileImage":       nil,
		"isProfileImageSafe": false,
	})

	return err
}

func (s *userService) GetUser(id string, currentUserId string) (*model.UserResponse, error) {
	isBlocked, err := s.blockedUserRepository.IsBlocked(currentUserId, id)
	if err != nil {
		return nil, err
	}

	if isBlocked {
		return nil, ErrUserNotFound
	}
	return s.userRepository.GetUserProfile(id, currentUserId)
}

func (s *userService) GetSimilarUsers(userId string, limit uint64) ([]*model.UserResponse, error) {
	similarUsers, err := s.qdrantService.Search(userId, limit, 0.2)
	if err != nil {
		return nil, err
	}
	for _, user := range similarUsers {
		log.Print(user.Score, user.UserID)
	}

	if len(similarUsers) == 0 {
		return []*model.UserResponse{}, nil
	}

	var similarUserIds []string
	for _, user := range similarUsers {
		similarUserIds = append(similarUserIds, user.UserID)
	}

	return s.userRepository.ListSimilarUsers(similarUserIds, userId)
}
