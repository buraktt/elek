package service

import (
	"context"
	"elek/api/pkg/data"
	"elek/api/pkg/model"
	jwtutil "elek/api/pkg/util/jwt"
	"encoding/json/v2"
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

type UserServiceInterface interface {
	SetSvc(svc ServiceInterface)
	Register(email string) (string, error)
	LoginWithEmail(email, password string, userAgent string) (string, string, error)
	RefreshAccessToken(refreshToken string) (string, error)
	GetMe(id string) (*model.User, error)
	UpdateCategories(userId string, categories []string) (model.MeResponse, error)
	UpdateInfo(userId, name string, birthdate time.Time) (model.MeResponse, error)
	IncrementLikes(ctx context.Context, id string) (*model.User, error)
	DecrementLikes(ctx context.Context, id string) (*model.User, error)
	IncrementDislikes(ctx context.Context, id string) (*model.User, error)
	DecrementDislikes(ctx context.Context, id string) (*model.User, error)
	UploadImage(userId string) (string, string, error)
	FinalizeUploadImage(userId, imageId string) (string, bool, error)
	RemoveProfileImage(userId string) error
	GetUser(id string, currentUserId string) (*model.UserProfile, error)
	GetSimilarUsers(userId string, limit uint64) ([]*model.UserResponse, error)
	GetCategoriesByUser(userID string) ([]string, error)
	GetQuestionFiltersByUser(userID string) ([]string, []string, error)
}

type UserService struct {
	data data.DataInterface
	svc  ServiceInterface
}

func NewUserService(data data.DataInterface) UserServiceInterface {
	return &UserService{
		data: data,
	}
}
func (s *UserService) SetSvc(svc ServiceInterface) {
	s.svc = svc
}

func (s *UserService) Register(email string) (string, error) {
	if !isEmailValid(email) {
		return "", model.ErrInvalidEmail
	}

	existingIdentity, err := s.svc.Identity().FindByIdentity(email)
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

	userID, err := s.data.User().Create(&model.User{
		IsActive:              true,
		RegistrationCompleted: true,
		SetupCompleted:        true,
		Birthdate:             &birthdate,
		Name:                  fake.UserName(),
	})
	if err != nil {
		return "", err
	}

	return userID, s.svc.Identity().Create(email, userID, "123456")
}

func (s *UserService) LoginWithEmail(email, password string, userAgent string) (string, string, error) {
	identityResult, err := s.svc.Identity().Login(email, password)
	if err != nil {
		return "", "", err
	}

	if identityResult == nil {
		return "", "", model.ErrInvalidCredentials
	}

	accessToken, err := jwtutil.GenerateAccessToken(identityResult.User)
	if err != nil {
		return "", "", err
	}

	refreshToken, err := s.svc.RefreshToken().Create(identityResult.User, userAgent)
	if err != nil {
		return "", "", err
	}

	return accessToken, refreshToken, nil
}

func (s *UserService) RefreshAccessToken(refreshToken string) (string, error) {
	userID, err := s.svc.RefreshToken().Validate(refreshToken)
	if err != nil {
		return "", err
	}

	return jwtutil.GenerateAccessToken(userID)
}

func (s *UserService) GetMe(id string) (*model.User, error) {
	return s.data.User().FindByID(id)
}

func (s *UserService) UpdateCategories(userId string, categories []string) (model.MeResponse, error) {
	updatedUser, err := s.data.User().UpdateCategories(userId, categories)
	if err != nil {
		return model.MeResponse{}, err
	}

	// Clear the cache for user categories
	cacheKey := fmt.Sprintf(model.UserCategoriesCacheKey, userId)
	ctx := context.Background()
	if err := s.svc.Cache().Delete(ctx, cacheKey); err != nil {
		log.Printf("Failed to delete cache for user categories: %v", err)
	}

	// Clear the cache for user filters (categories + labels)
	filtersCacheKey := fmt.Sprintf(model.UserFiltersCacheKey, userId)
	if err := s.svc.Cache().Delete(ctx, filtersCacheKey); err != nil {
		log.Printf("Failed to delete cache for user filters: %v", err)
	}

	return model.MeResponse{
		ID:                    updatedUser.ID,
		Name:                  updatedUser.Name,
		Birthdate:             updatedUser.Birthdate,
		Categories:            updatedUser.Categories,
		RegistrationCompleted: updatedUser.RegistrationCompleted,
		SetupCompleted:        updatedUser.SetupCompleted,
	}, nil
}

func (s *UserService) UpdateInfo(userId, name string, birthdate time.Time) (model.MeResponse, error) {
	now := time.Now()
	age := now.Year() - birthdate.Year()
	if now.YearDay() < birthdate.YearDay() {
		age--
	}

	if age < 18 {
		return model.MeResponse{}, model.ErrUserTooYoung
	}

	updatedUser, err := s.data.User().UpdateInfo(userId, name, birthdate)
	if err != nil {
		return model.MeResponse{}, err
	}

	return model.MeResponse{
		ID:                    updatedUser.ID,
		Name:                  updatedUser.Name,
		Birthdate:             updatedUser.Birthdate,
		Categories:            updatedUser.Categories,
		RegistrationCompleted: updatedUser.RegistrationCompleted,
		SetupCompleted:        updatedUser.SetupCompleted,
	}, nil
}

func isEmailValid(email string) bool {
	emailRegex := regexp.MustCompile(`^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,4}$`)
	return emailRegex.MatchString(email)
}

func (s *UserService) IncrementLikes(ctx context.Context, id string) (*model.User, error) {
	return s.data.User().IncrementLikes(ctx, id)
}

func (s *UserService) DecrementLikes(ctx context.Context, id string) (*model.User, error) {
	return s.data.User().DecrementLikes(ctx, id)
}

func (s *UserService) IncrementDislikes(ctx context.Context, id string) (*model.User, error) {
	return s.data.User().IncrementDislikes(ctx, id)
}

func (s *UserService) DecrementDislikes(ctx context.Context, id string) (*model.User, error) {
	return s.data.User().DecrementDislikes(ctx, id)
}

func (s *UserService) UploadImage(userId string) (string, string, error) {
	imageId := ksuid.New().String()
	key := fmt.Sprintf("user/%s/%s.jpg", userId, imageId)

	image, err := s.svc.Image().CreateImage(imageId, userId, key)
	if err != nil {
		return "", "", err
	}

	signedUrl, err := s.svc.S3().GetSignedUploadURL(key)
	if err != nil {
		return "", "", err
	}

	return image.ID, signedUrl, nil
}

func (s *UserService) FinalizeUploadImage(userId, imageId string) (string, bool, error) {
	now := time.Now()
	image, err := s.svc.Image().UpdateImage(userId, imageId, true, now, nil)
	if err != nil {
		return "", false, err
	}

	updates := bson.M{
		"profileImage":       image.Path,
		"isProfileImageSafe": image.IsSafe,
	}

	_, err = s.data.User().FindAndUpdate(userId, updates)
	if err != nil {
		return "", false, err
	}

	go func() {
		err := s.svc.Publisher().Publish("createThumbnail", map[string]interface{}{
			"imageId": imageId,
		})
		if err != nil {
			log.Printf("Error publishing createThumbnail task: %v", err)
		}
	}()

	return os.Getenv("S3_PUBLIC_URL") + "/" + image.Path, image.IsSafe, nil
}

func (s *UserService) RemoveProfileImage(userId string) error {
	_, err := s.data.User().FindAndUpdate(userId, bson.M{
		"profileImage":       nil,
		"isProfileImageSafe": false,
	})

	return err
}

func (s *UserService) GetUser(id string, currentUserId string) (*model.UserProfile, error) {
	isBlocked, err := s.data.BlockedUser().IsBlocked(currentUserId, id)
	if err != nil {
		return nil, err
	}

	if isBlocked {
		return nil, model.ErrUserNotFound
	}
	return s.data.User().GetUserProfile(id, currentUserId)
}

func (s *UserService) GetSimilarUsers(userId string, limit uint64) ([]*model.UserResponse, error) {
	similarUsers, err := s.svc.Qdrant().Search(userId, limit, 0.2)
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

	return s.data.User().ListSimilarUsers(similarUserIds, userId)
}

func (s *UserService) GetCategoriesByUser(userID string) ([]string, error) {
	cacheKey := fmt.Sprintf(model.UserCategoriesCacheKey, userID)
	ctx := context.Background()

	cachedCategories, err := s.svc.Cache().Get(ctx, cacheKey)
	if err == nil {
		var categories []string
		if err := json.Unmarshal([]byte(cachedCategories), &categories); err == nil {
			return categories, nil
		}
	}

	user, err := s.data.User().FindByID(userID)
	if err != nil {
		return nil, err
	}
	categories := user.Categories
	cacheTime := time.Hour * 24

	serializedCategories, err := json.Marshal(categories)
	if err == nil {
		go func() {
			err := s.svc.Cache().Set(ctx, cacheKey, serializedCategories, cacheTime)
			if err != nil {
				log.Printf("Failed to set cache for user categories: %v", err)
			}
		}()
	}

	return categories, nil
}

func (s *UserService) GetQuestionFiltersByUser(userID string) ([]string, []string, error) {
	cacheKey := fmt.Sprintf(model.UserFiltersCacheKey, userID)
	ctx := context.Background()

	cachedFilters, err := s.svc.Cache().Get(ctx, cacheKey)
	if err == nil {
		var filters struct {
			Categories []string `json:"categories"`
			Labels     []string `json:"labels"`
		}
		if err := json.Unmarshal([]byte(cachedFilters), &filters); err == nil {
			return filters.Categories, filters.Labels, nil
		}
	}

	user, err := s.data.User().FindByID(userID)
	if err != nil {
		return nil, nil, err
	}

	categories := user.Categories
	labels := user.Labels
	cacheTime := time.Hour * 24

	filters := struct {
		Categories []string `json:"categories"`
		Labels     []string `json:"labels"`
	}{
		Categories: categories,
		Labels:     labels,
	}

	serializedFilters, err := json.Marshal(filters)
	if err == nil {
		go func() {
			err := s.svc.Cache().Set(ctx, cacheKey, serializedFilters, cacheTime)
			if err != nil {
				log.Printf("Failed to set cache for user filters: %v", err)
			}
		}()
	}

	return categories, labels, nil
}
