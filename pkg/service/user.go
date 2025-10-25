package service

import (
	"context"
	"elek/api/pkg/data"
	"elek/api/pkg/model"
	jwtutil "elek/api/pkg/util/jwt"
	"encoding/json/v2"
	"fmt"
	"log"
	"os"
	"regexp"
	"sync"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"golang.org/x/sync/errgroup"
)

type UserServiceInterface interface {
	SetSvc(svc ServiceInterface)
	Register(ctx context.Context, email string) (string, error)
	LoginWithEmail(ctx context.Context, email, password string, userAgent string) (string, string, error)
	LoginWithGoogle(ctx context.Context, idToken string, userAgent string) (string, string, error)
	LoginWithApple(ctx context.Context, idToken, authorizationCode string, userAgent string) (string, string, error)
	RefreshAccessToken(ctx context.Context, refreshToken string) (string, error)
	GetMe(ctx context.Context, id string) (*model.User, error)
	GetUserByID(ctx context.Context, id string) (*model.User, error)
	UpdateCategories(ctx context.Context, userId string, categories []string, isOnboarding bool) (model.MeResponse, error)
	UpdateInfo(ctx context.Context, userId, name string, birthdate time.Time) (model.MeResponse, error)
	UpdateCommunicationSettings(ctx context.Context, userId string, chatThreshold int, notifyOnPublish, notifyOnFollow, notifyOnReply bool, isOnboarding bool) (model.MeResponse, error)
	IncrementLikes(ctx context.Context, id string) (*model.User, error)
	DecrementLikes(ctx context.Context, id string) (*model.User, error)
	IncrementDislikes(ctx context.Context, id string) (*model.User, error)
	DecrementDislikes(ctx context.Context, id string) (*model.User, error)
	UploadImage(ctx context.Context, userId string) (string, string, error)
	FinalizeUploadImage(ctx context.Context, userId, imageId string) (string, bool, error)
	RemoveProfileImage(ctx context.Context, userId string) error
	GetUser(ctx context.Context, id string, currentUserId string) (*model.UserProfile, error)
	GetSimilarUsers(ctx context.Context, userId string, limit uint64) ([]*model.UserResponse, error)
	GetQuestionFiltersByUser(ctx context.Context, userID string) ([]string, []string, error)
	DeleteAccount(ctx context.Context, userId string) error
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

func (s *UserService) Register(ctx context.Context, email string) (string, error) {
	if !isEmailValid(email) {
		return "", model.ErrInvalidEmail
	}

	existingIdentity, err := s.svc.Identity().FindByIdentity(ctx, email)
	if err != nil {
		return "", err
	}

	if existingIdentity != nil {
		return "", nil // User already exists
	}

	// minAgeDays := 18 * 365
	// maxAgeDays := 60 * 365
	// randomDays := rand.Intn(maxAgeDays-minAgeDays) + minAgeDays
	// birthdate := time.Now().AddDate(0, 0, -randomDays)

	// set initial onboarding state to "register"
	state := model.UserStateRegister
	userID, err := s.data.User().Create(ctx, &model.User{
		IsActive:              true,
		RegistrationCompleted: false,
		SetupCompleted:        false,
		State:                 &state,
	})
	if err != nil {
		return "", err
	}

	return userID, s.svc.Identity().Create(ctx, email, userID, "123456")
}

func (s *UserService) LoginWithEmail(ctx context.Context, email, password string, userAgent string) (string, string, error) {
	identityResult, err := s.svc.Identity().Login(ctx, email, password)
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

	refreshToken, err := s.svc.RefreshToken().Create(ctx, identityResult.User, userAgent)
	if err != nil {
		return "", "", err
	}

	return accessToken, refreshToken, nil
}

func (s *UserService) LoginWithGoogle(ctx context.Context, idToken string, userAgent string) (string, string, error) {
	identityResult, err := s.svc.Identity().LoginWithGoogle(ctx, idToken)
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

	refreshToken, err := s.svc.RefreshToken().Create(ctx, identityResult.User, userAgent)
	if err != nil {
		return "", "", err
	}

	return accessToken, refreshToken, nil
}

func (s *UserService) LoginWithApple(ctx context.Context, idToken, authorizationCode string, userAgent string) (string, string, error) {
	identityResult, err := s.svc.Identity().LoginWithApple(ctx, idToken, authorizationCode)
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

	refreshToken, err := s.svc.RefreshToken().Create(ctx, identityResult.User, userAgent)
	if err != nil {
		return "", "", err
	}

	return accessToken, refreshToken, nil
}

func (s *UserService) RefreshAccessToken(ctx context.Context, refreshToken string) (string, error) {
	userID, err := s.svc.RefreshToken().Validate(ctx, refreshToken)
	if err != nil {
		return "", err
	}

	return jwtutil.GenerateAccessToken(userID)
}

func (s *UserService) GetMe(ctx context.Context, id string) (*model.User, error) {
	return s.data.User().FindByID(ctx, id)
}

func (s *UserService) GetUserByID(ctx context.Context, id string) (*model.User, error) {
	return s.data.User().FindByID(ctx, id)
}

func (s *UserService) UpdateCategories(ctx context.Context, userId string, categories []string, isOnboarding bool) (model.MeResponse, error) {
	updatedUser, err := s.data.User().UpdateCategories(ctx, userId, categories, isOnboarding)
	if err != nil {
		return model.MeResponse{}, err
	}

	// Clear the cache for user filters (categories + labels) in a goroutine
	go func() {
		ctx := context.Background()
		filtersCacheKey := fmt.Sprintf(model.UserFiltersCacheKey, userId)
		if err := s.svc.Cache().Delete(ctx, filtersCacheKey); err != nil {
			log.Printf("Failed to delete cache for user filters: %v", err)
		}
	}()

	return model.MeResponse{
		ID:                    updatedUser.ID,
		Name:                  updatedUser.Name,
		Birthdate:             updatedUser.Birthdate,
		Categories:            updatedUser.Categories,
		RegistrationCompleted: updatedUser.RegistrationCompleted,
		SetupCompleted:        updatedUser.SetupCompleted,
	}, nil
}

func (s *UserService) UpdateInfo(ctx context.Context, userId, name string, birthdate time.Time) (model.MeResponse, error) {
	now := time.Now()
	age := now.Year() - birthdate.Year()
	if now.YearDay() < birthdate.YearDay() {
		age--
	}

	if age < 18 {
		return model.MeResponse{}, model.ErrUserTooYoung
	}

	updatedUser, err := s.data.User().UpdateInfo(ctx, userId, name, birthdate)
	if err != nil {
		return model.MeResponse{}, err
	}

	state := ""
	if updatedUser.State != nil {
		state = string(*updatedUser.State)
	}

	return model.MeResponse{
		ID:                    updatedUser.ID,
		Name:                  updatedUser.Name,
		Birthdate:             updatedUser.Birthdate,
		Categories:            updatedUser.Categories,
		RegistrationCompleted: updatedUser.RegistrationCompleted,
		SetupCompleted:        updatedUser.SetupCompleted,
		State:                 state,
	}, nil
}

func (s *UserService) UpdateCommunicationSettings(ctx context.Context, userId string, chatThreshold int, notifyOnPublish, notifyOnFollow, notifyOnReply bool, isOnboarding bool) (model.MeResponse, error) {
	if chatThreshold < 0 || chatThreshold > 100 {
		return model.MeResponse{}, model.ErrInvalidChatThreshold
	}

	updatedUser, err := s.data.User().UpdateCommunicationSettings(ctx, userId, chatThreshold, notifyOnPublish, notifyOnFollow, notifyOnReply)
	if err != nil {
		return model.MeResponse{}, err
	}

	// If this call was part of onboarding flow and isOnboarding is true,
	// unset the user state (clear it) to move past onboarding.
	if isOnboarding {
		// clear state field
		updates := bson.M{"state": nil, "updatedAt": time.Now()}
		if _, err := s.data.User().FindAndUpdate(ctx, userId, updates); err != nil {
			return model.MeResponse{}, err
		}
		// refresh the updatedUser with latest values
		latest, err := s.data.User().FindByID(ctx, userId)
		if err != nil {
			return model.MeResponse{}, err
		}
		if latest != nil {
			updatedUser = *latest
		}
	}

	state := ""
	if updatedUser.State != nil {
		state = string(*updatedUser.State)
	}

	return model.MeResponse{
		ID:                    updatedUser.ID,
		Name:                  updatedUser.Name,
		Birthdate:             updatedUser.Birthdate,
		Categories:            updatedUser.Categories,
		RegistrationCompleted: updatedUser.RegistrationCompleted,
		SetupCompleted:        updatedUser.SetupCompleted,
		ProfileImage:          updatedUser.ProfileImage,
		IsProfileImageSafe:    updatedUser.IsProfileImageSafe,
		ChatThreshold:         updatedUser.ChatThreshold,
		NotifyOnPublish:       updatedUser.NotifyOnPublish,
		NotifyOnFollow:        updatedUser.NotifyOnFollow,
		NotifyOnReply:         updatedUser.NotifyOnReply,
		State:                 state,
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

func (s *UserService) UploadImage(ctx context.Context, userId string) (string, string, error) {
	imageId := ksuid.New().String()
	key := fmt.Sprintf("user/%s/%s.jpg", userId, imageId)

	image, err := s.svc.Image().CreateImage(ctx, imageId, userId, key)
	if err != nil {
		return "", "", err
	}

	signedUrl, err := s.svc.S3().GetSignedUploadURL(ctx, key)
	if err != nil {
		return "", "", err
	}

	return image.ID, signedUrl, nil
}

func (s *UserService) FinalizeUploadImage(ctx context.Context, userId, imageId string) (string, bool, error) {
	now := time.Now()
	image, err := s.svc.Image().UpdateImage(ctx, userId, imageId, true, now, nil)
	if err != nil {
		return "", false, err
	}

	updates := bson.M{
		"profileImage":       image.Path,
		"isProfileImageSafe": image.IsSafe,
	}

	_, err = s.data.User().FindAndUpdate(ctx, userId, updates)
	if err != nil {
		return "", false, err
	}

	go func() {
		err := s.svc.Publisher().Publish(TaskCreateThumbnail, map[string]any{
			"imageId": imageId,
		})
		if err != nil {
			log.Printf("Error publishing createThumbnail task: %v", err)
		}
	}()

	return os.Getenv("S3_PUBLIC_URL") + "/" + image.Path, image.IsSafe, nil
}

func (s *UserService) RemoveProfileImage(ctx context.Context, userId string) error {
	_, err := s.data.User().FindAndUpdate(ctx, userId, bson.M{
		"profileImage":       nil,
		"isProfileImageSafe": false,
	})

	return err
}

func (s *UserService) GetUser(ctx context.Context, id string, currentUserId string) (*model.UserProfile, error) {
	var (
		isBlocked bool
		profile   *model.UserProfile
		err       error
	)

	// Run blocked check and profile fetch concurrently to reduce latency.
	eg, egCtx := errgroup.WithContext(ctx)

	eg.Go(func() error {
		isBlocked, err = s.data.BlockedUser().IsBlocked(egCtx, currentUserId, id)
		return err
	})

	eg.Go(func() error {
		profile, err = s.data.User().GetUserProfile(egCtx, id, currentUserId)
		return err
	})

	if err = eg.Wait(); err != nil {
		return nil, err
	}

	if isBlocked {
		return nil, model.ErrUserNotFound
	}

	// If we have a current user and it's not the same as the requested user,
	// fetch similarity and chat concurrently. Errors are ignored per original behavior.
	if currentUserId != "" && currentUserId != id {
		var wg sync.WaitGroup
		wg.Add(2)

		go func() {
			defer wg.Done()
			similarityResp, err := s.svc.Vote().GetSimilarity(ctx, currentUserId, id)
			if err == nil && similarityResp != nil {
				profile.Similarity = similarityResp.Similarity
			}
		}()

		go func() {
			defer wg.Done()
			chat, err := s.data.Chat().GetByParticipants(ctx, []string{currentUserId, id})
			if err == nil && chat != nil {
				profile.ChatId = chat.ID
			}
		}()

		wg.Wait()
	}

	// If the current user requested their own profile, set similarity to 100.
	if currentUserId == id {
		profile.Similarity = 100.0
	}

	return profile, nil
}

func (s *UserService) GetSimilarUsers(ctx context.Context, userId string, limit uint64) ([]*model.UserResponse, error) {
	similarUsers, err := s.svc.Qdrant().Search(ctx, userId, limit, 0.2)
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

	return s.data.User().ListSimilarUsers(ctx, similarUserIds, userId)
}

func (s *UserService) GetQuestionFiltersByUser(ctx context.Context, userID string) ([]string, []string, error) {
	cacheKey := fmt.Sprintf(model.UserFiltersCacheKey, userID)

	cachedFilters, err := s.svc.Cache().Get(ctx, cacheKey)
	if err == nil {
		var filters model.UserFilters
		if err := json.Unmarshal([]byte(cachedFilters), &filters); err == nil {
			return filters.Categories, filters.Labels, nil
		}
	}

	user, err := s.data.User().FindByID(ctx, userID)
	if err != nil {
		return nil, nil, err
	}

	categories := user.Categories
	labels := user.Labels
	cacheTime := time.Hour * 24

	filters := model.UserFilters{
		Categories: categories,
		Labels:     labels,
	}

	serializedFilters, err := json.Marshal(filters)
	if err == nil {
		go func() {
			ctx := context.Background()
			err := s.svc.Cache().Set(ctx, cacheKey, serializedFilters, cacheTime)
			if err != nil {
				log.Printf("Failed to set cache for user filters: %v", err)
			}
		}()
	}

	return categories, labels, nil
}

func (s *UserService) DeleteAccount(ctx context.Context, userId string) error {
	// Delete the user immediately
	err := s.data.User().Delete(ctx, userId)
	if err != nil {
		return err
	}

	// Publish message to delete related data asynchronously
	go func() {
		err := s.svc.Publisher().Publish(TaskDeleteUserData, map[string]any{
			"userId": userId,
		})
		if err != nil {
			log.Printf("Error publishing deleteUserData task: %v", err)
		}
	}()

	return nil
}
