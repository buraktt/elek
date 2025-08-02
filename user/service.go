package user

import (
	"elek/api/blocked_user"
	"elek/api/category"
	"elek/api/following"
	"elek/api/identity"
	"elek/api/image"
	"elek/api/qdrant"
	"elek/api/queue"
	"elek/api/s3"
	"errors"
	"fmt"
	"log"
	"os"
	"regexp"
	"sync"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
)

type UserService interface {
	Register(email string) (string, error)
	LoginWithEmail(email, password string) (string, string, error)
	RefreshAccessToken(refreshToken string) (string, error)
	GetMe(id string) (*User, error)
	UpdateCategories(userId string, categories []UserCategoryInput) (MeResponse, error)
	UpdateInfo(userId, name string, birthdate time.Time, orientation Orientation) (MeResponse, error)
	IncrementLikes(id string) (*User, error)
	DecrementLikes(id string) (*User, error)
	IncrementDislikes(id string) (*User, error)
	DecrementDislikes(id string) (*User, error)
	UploadImage(userId string) (string, string, error)
	FinalizeUploadImage(userId, imageId string) (string, bool, error)
	RemoveProfileImage(userId string) error
	GetUser(id string, currentUserId string) (*UserResponse, error)
	GetSimilarUsers(userId string, limit uint64) ([]*UserResponse, error)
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
	qdrantService         qdrant.Service
}

func NewService(userRepository UserRepository, categoryRepository category.Repository, identityService identity.IdentityService, refreshTokenService identity.RefreshTokenService, imageService image.ImageService, s3Service *s3.Service, followingService following.FollowingService, blockedUserRepository blocked_user.BlockedUserRepository, publisher *queue.Publisher, qdrantService qdrant.Service) UserService {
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

	userID, err := s.userRepository.Create(&User{IsActive: true})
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

func (s *userService) GetMe(id string) (*User, error) {
	return s.userRepository.FindByID(id)
}

func (s *userService) UpdateCategories(userId string, categories []UserCategoryInput) (MeResponse, error) {
	var user *User
	var categoryList []category.ListCategory
	var wg sync.WaitGroup
	var userErr, categoriesErr error

	wg.Add(2)

	go func() {
		defer wg.Done()
		user, userErr = s.userRepository.FindByID(userId)
	}()

	go func() {
		defer wg.Done()
		categoryList, categoriesErr = s.categoryRepository.ListAllActive()
	}()

	wg.Wait()

	// log.Printf("User: %+v, Categories: %+v", user, categoryList)
	// log.Printf("input categories: %+v", categories)

	if userErr != nil {
		return MeResponse{}, userErr
	}
	if categoriesErr != nil {
		return MeResponse{}, categoriesErr
	}

	if user == nil {
		return MeResponse{}, errors.New("User not found")
	}

	var userCategories []UserCategory
	for _, category := range categoryList {
		isActive := false
		for _, cat := range categories {
			if cat.ID == category.ID {
				isActive = cat.IsActive
				break
			}
		}

		var lastQuestionId string
		if user.Categories != nil {
			for _, uc := range user.Categories {
				if uc.ID == category.ID {
					lastQuestionId = uc.LastQuestionId
					break
				}
			}
		}

		userCategories = append(userCategories, UserCategory{
			UserCategoryBase: UserCategoryBase{
				ID:       category.ID,
				IsActive: isActive,
			},
			LastQuestionId: lastQuestionId,
		})
	}

	log.Printf("User categories before filtering: %+v", userCategories)

	var finalUserCategories []UserCategory
	for _, uc := range userCategories {
		if uc.LastQuestionId != "" || uc.IsActive {
			finalUserCategories = append(finalUserCategories, uc)
		}
	}
	log.Printf("Final user categories: %+v", finalUserCategories)
	updatedUser, err := s.userRepository.UpdateCategories(userId, finalUserCategories)
	if err != nil {
		return MeResponse{}, err
	}
	var updatedCategories []MeUserCategory
	for _, cat := range updatedUser.Categories {
		updatedCategories = append(updatedCategories, MeUserCategory{
			UserCategoryBase: UserCategoryBase{
				ID:       cat.ID,
				IsActive: cat.IsActive,
			},
		})
	}

	return MeResponse{
		ID:                    updatedUser.ID,
		Name:                  updatedUser.Name,
		Birthdate:             updatedUser.Birthdate,
		Orientation:           updatedUser.Orientation,
		Categories:            updatedCategories,
		RegistrationCompleted: updatedUser.RegistrationCompleted,
		SetupCompleted:        updatedUser.SetupCompleted,
	}, nil
}

func (s *userService) UpdateInfo(userId, name string, birthdate time.Time, orientation Orientation) (MeResponse, error) {
	now := time.Now()
	age := now.Year() - birthdate.Year()
	if now.YearDay() < birthdate.YearDay() {
		age--
	}

	if age < 18 {
		return MeResponse{}, ErrUserTooYoung
	}

	if !orientation.IsValid() {
		return MeResponse{}, ErrInvalidOrientation
	}

	updatedUser, err := s.userRepository.UpdateInfo(userId, name, birthdate, orientation)
	if err != nil {
		return MeResponse{}, err
	}

	var updatedCategories []MeUserCategory
	for _, cat := range updatedUser.Categories {
		updatedCategories = append(updatedCategories, MeUserCategory{
			UserCategoryBase: UserCategoryBase{
				ID:       cat.ID,
				IsActive: cat.IsActive,
			},
		})
	}

	return MeResponse{
		ID:                    updatedUser.ID,
		Name:                  updatedUser.Name,
		Birthdate:             updatedUser.Birthdate,
		Orientation:           updatedUser.Orientation,
		Categories:            updatedCategories,
		RegistrationCompleted: updatedUser.RegistrationCompleted,
		SetupCompleted:        updatedUser.SetupCompleted,
	}, nil
}

func isEmailValid(email string) bool {
	emailRegex := regexp.MustCompile(`^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,4}$`)
	return emailRegex.MatchString(email)
}

func (s *userService) IncrementLikes(id string) (*User, error) {
	return s.userRepository.IncrementLikes(id)
}

func (s *userService) DecrementLikes(id string) (*User, error) {
	return s.userRepository.DecrementLikes(id)
}

func (s *userService) IncrementDislikes(id string) (*User, error) {
	return s.userRepository.IncrementDislikes(id)
}

func (s *userService) DecrementDislikes(id string) (*User, error) {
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

func (s *userService) GetUser(id string, currentUserId string) (*UserResponse, error) {
	isBlocked, err := s.blockedUserRepository.IsBlocked(currentUserId, id)
	if err != nil {
		return nil, err
	}

	if isBlocked {
		return nil, ErrUserNotFound
	}
	return s.userRepository.GetUserProfile(id, currentUserId)
}

func (s *userService) GetSimilarUsers(userId string, limit uint64) ([]*UserResponse, error) {
	similarUsers, err := s.qdrantService.Search(userId, limit, 0.2)
	if err != nil {
		return nil, err
	}
	for _, user := range similarUsers {
		log.Print(user.Score, user.UserID)
	}

	if len(similarUsers) == 0 {
		return []*UserResponse{}, nil
	}

	var similarUserIds []string
	for _, user := range similarUsers {
		similarUserIds = append(similarUserIds, user.UserID)
	}

	return s.userRepository.ListSimilarUsers(similarUserIds, userId)
}
