package service

import (
	"bytes"
	"context"
	"elek/api/pkg/data"
	"elek/api/pkg/model"
	"elek/api/pkg/util/apple"
	"encoding/json/v2"
	"fmt"
	"image"
	imagejpeg "image/jpeg"
	"log"
	"os"
	"path/filepath"
	"strings"

	"github.com/aws/aws-sdk-go/aws"
	"github.com/aws/aws-sdk-go/aws/session"
	"github.com/aws/aws-sdk-go/service/sqs"
	"github.com/nfnt/resize"
	"go.mongodb.org/mongo-driver/bson"
)

const (
	TaskSendEmail            = "sendEmail"
	TaskCreateThumbnail      = "createThumbnail"
	TaskResetVoteVectors     = "resetVoteVectors"
	TaskSyncVoteVectors      = "syncVoteVectors"
	TaskDeleteUserData       = "deleteUserData"
	TaskSendChatNotification = "sendChatNotification"
)

type ConsumerServiceInterface interface {
	SetSvc(svc ServiceInterface)
	Consume()
}

type ConsumerService struct {
	data         data.DataInterface
	svc          ServiceInterface
	sqsSvc       *sqs.SQS
	queueURL     string
	taskHandlers map[string]func(ctx context.Context, message map[string]any) error
}

func NewConsumerService(data data.DataInterface, sess *session.Session, queueURL string) ConsumerServiceInterface {
	c := &ConsumerService{
		data:     data,
		sqsSvc:   sqs.New(sess),
		queueURL: queueURL,
	}
	c.taskHandlers = map[string]func(ctx context.Context, message map[string]any) error{
		TaskSendEmail:            c.sendEmail,
		TaskCreateThumbnail:      c.createThumbnail,
		TaskResetVoteVectors:     c.resetVoteVectors,
		TaskSyncVoteVectors:      c.syncVoteVectors,
		TaskDeleteUserData:       c.deleteUserData,
		TaskSendChatNotification: c.sendChatNotification,
	}
	go c.Consume()
	return c
}
func (s *ConsumerService) SetSvc(svc ServiceInterface) {
	s.svc = svc
}

func (c *ConsumerService) Consume() {
	log.Println("Starting consumer...")
	for {
		log.Println("Waiting for messages...")
		output, err := c.sqsSvc.ReceiveMessage(&sqs.ReceiveMessageInput{
			QueueUrl:        &c.queueURL,
			WaitTimeSeconds: aws.Int64(20),
		})
		if err != nil {
			log.Println("Error receiving message:", err)
			continue
		}

		if len(output.Messages) == 0 {
			log.Println("No messages received.")
			continue
		}

		for _, message := range output.Messages {
			log.Println("Received message:", *message.Body)
			var messageBody map[string]any
			err := json.Unmarshal([]byte(*message.Body), &messageBody)
			if err != nil {
				log.Println("Error unmarshalling message:", err)
				continue
			}

			task, ok := messageBody["task"].(string)
			if !ok {
				log.Println("Task not found in message")
				continue
			}

			handler, ok := c.taskHandlers[task]
			if !ok {
				log.Println("No handler for task:", task)
				continue
			}

			err = handler(context.Background(), messageBody)
			if err != nil {
				log.Println("Error handling message:", err)
				continue
			}

			_, err = c.sqsSvc.DeleteMessage(&sqs.DeleteMessageInput{
				QueueUrl:      &c.queueURL,
				ReceiptHandle: message.ReceiptHandle,
			})
			if err != nil {
				fmt.Println("Error deleting message:", err)
			}
		}
	}
}

func (c *ConsumerService) createThumbnail(ctx context.Context, message map[string]any) error {
	payload, ok := message["payload"].(map[string]any)
	if !ok {
		log.Println("Payload not found in message")
		return nil
	}

	imageId, ok := payload["imageId"].(string)
	if !ok {
		log.Println("Image ID not found in message")
		return nil
	}

	log.Printf("Creating thumbnail for image %s", imageId)

	// Get image from DB
	img, err := c.svc.Image().GetImage(ctx, imageId)
	if err != nil {
		log.Printf("Error getting image %s: %v", imageId, err)
		return err
	}

	// Download image from S3
	file, err := c.svc.S3().DownloadFile(ctx, img.Path)
	if err != nil {
		log.Printf("Error downloading image %s from S3: %v", img.Path, err)
		return err
	}

	// Decode image
	originalImage, _, err := image.Decode(bytes.NewReader(file))
	if err != nil {
		log.Printf("Error decoding image %s: %v", imageId, err)
		return err
	}

	// Resize image
	thumbnail := resize.Thumbnail(128, 128, originalImage, resize.Lanczos3)

	// Encode image to buffer
	buf := new(bytes.Buffer)
	err = imagejpeg.Encode(buf, thumbnail, nil)
	if err != nil {
		log.Printf("Error encoding thumbnail for image %s: %v", imageId, err)
		return err
	}

	// Upload thumbnail to S3
	thumbnailPath := strings.TrimSuffix(img.Path, filepath.Ext(img.Path)) + "_t" + filepath.Ext(img.Path)
	_, err = c.svc.S3().UploadFile(ctx, thumbnailPath, "image/jpeg", bytes.NewReader(buf.Bytes()))
	if err != nil {
		log.Printf("Error uploading thumbnail for image %s to S3: %v", imageId, err)
		return err
	}

	// Update image in DB
	_, err = c.svc.Image().UpdateImage(ctx, img.CreatedBy, img.ID, true, *img.UploadedAt, &thumbnailPath)
	if err != nil {
		log.Printf("Error updating image %s with thumbnail path: %v", imageId, err)
		return err
	}

	log.Printf("Thumbnail created for image %s", imageId)

	return nil
}

func (c *ConsumerService) resetVoteVectors(ctx context.Context, message map[string]any) error {
	log.Println("Resetting vote vectors...")

	err := c.svc.Qdrant().ResetVotesCollection(ctx)
	if err != nil {
		log.Printf("Failed to reset votes collection: %v", err)
		return err
	}

	log.Println("Successfully reset votes collection.")

	users, err := c.data.Vote().GetDistinctUsers(ctx)
	if err != nil {
		log.Printf("Failed to get distinct users: %v", err)
		return err
	}

	log.Printf("Found %d users to sync.", len(users))

	for _, userId := range users {
		err := c.svc.Publisher().Publish(TaskSyncVoteVectors, map[string]any{
			"userId": userId,
		})
		if err != nil {
			log.Printf("Failed to publish syncVoteVectors task for user %s: %v", userId, err)
			// continue to next user
		} else {
			log.Printf("Successfully published syncVoteVectors task for user %s", userId)
		}
	}

	log.Println("Finished publishing sync tasks.")
	return nil
}

func (c *ConsumerService) syncVoteVectors(ctx context.Context, message map[string]any) error {
	payload, ok := message["payload"].(map[string]any)
	if !ok {
		return fmt.Errorf("payload not found in message")
	}

	userId, ok := payload["userId"].(string)
	if !ok {
		return fmt.Errorf("userId not found in message")
	}

	log.Printf("Syncing vote vector for user %s", userId)

	votes, err := c.data.Vote().GetAllUserVotes(ctx, userId)
	if err != nil {
		log.Printf("Failed to get all user votes for user %s: %v", userId, err)
		return err
	}

	// convert to model.UserVote
	qdrantVotes := make([]*model.UserVote, 0, len(votes))
	for _, v := range votes {
		qdrantVotes = append(qdrantVotes, &model.UserVote{
			Question: v.Question,
			Choice:   v.Choice,
		})
	}

	err = c.svc.Qdrant().BuildAndUpsertUserVector(ctx, userId, qdrantVotes)
	if err != nil {
		log.Printf("Failed to build and upsert user vector for user %s: %v", userId, err)
		return err
	}

	log.Printf("Successfully synced vote vector for user %s", userId)

	return nil
}

func (c *ConsumerService) sendEmail(ctx context.Context, message map[string]any) error {
	to, _ := message["to"].(string)
	subject, _ := message["subject"].(string)
	body, _ := message["body"].(string)
	from, _ := message["from"].(string)
	fromName, _ := message["fromName"].(string)

	log.Printf("Sending email to %s", to)

	return c.svc.Email().Send(to, subject, body, from, fromName)
}

func (c *ConsumerService) deleteUserData(ctx context.Context, message map[string]any) error {
	payload, ok := message["payload"].(map[string]any)
	if !ok {
		log.Println("Payload not found in message")
		return nil
	}

	userId, ok := payload["userId"].(string)
	if !ok {
		log.Println("User ID not found in message")
		return nil
	}

	log.Printf("Deleting data for user %s", userId)

	db := c.data.Database()

	// Fetch user's identities before deleting
	identities, err := c.data.Identity().FindByUser(ctx, userId)
	if err != nil {
		log.Printf("Error fetching identities for user %s: %v", userId, err)
		return err
	}

	// Check for Apple identity and revoke if found
	for _, identity := range identities {
		if identity.Provider == model.Apple {
			log.Printf("User %s has Apple login, revoking Apple auth", userId)
			if refreshToken, ok := identity.Data["apple_refresh_token"].(string); ok && refreshToken != "" {
				err := apple.RevokeAppleAuth(refreshToken)
				if err != nil {
					log.Printf("Error revoking Apple auth for user %s: %v", userId, err)
					// Continue with deletion even if revocation fails
				}
			} else {
				log.Printf("No Apple refresh token found for user %s", userId)
			}
			break
		}
	}

	// Delete from collections with "user" field
	userCollections := []string{"identities", "refresh_tokens", "reactions", "votes", "badges"}
	for _, coll := range userCollections {
		_, err := db.Collection(coll).DeleteMany(ctx, bson.M{"user": userId})
		if err != nil {
			log.Printf("Error deleting from %s: %v", coll, err)
			return err
		}
	}

	// Delete comments by createdBy
	_, err = db.Collection("comments").DeleteMany(ctx, bson.M{"createdBy": userId})
	if err != nil {
		log.Printf("Error deleting comments: %v", err)
		return err
	}

	// Delete followings by user or parent
	_, err = db.Collection("followings").DeleteMany(ctx, bson.M{"$or": []bson.M{{"user": userId}, {"parent": userId}}})
	if err != nil {
		log.Printf("Error deleting followings: %v", err)
		return err
	}

	// Delete blocked_users by userId or blockedUserId
	_, err = db.Collection("blocked_users").DeleteMany(ctx, bson.M{"$or": []bson.M{{"userId": userId}, {"blockedUserId": userId}}})
	if err != nil {
		log.Printf("Error deleting blocked_users: %v", err)
		return err
	}

	// // Delete questions by createdBy
	// _, err = db.Collection("questions").DeleteMany(ctx, bson.M{"createdBy": userId})
	// if err != nil {
	// 	log.Printf("Error deleting questions: %v", err)
	// 	return err
	// }

	// Delete images by createdBy
	_, err = db.Collection("images").DeleteMany(ctx, bson.M{"createdBy": userId})
	if err != nil {
		log.Printf("Error deleting images: %v", err)
		return err
	}

	// Delete feed items where users array contains userId
	_, err = db.Collection("feed").DeleteMany(ctx, bson.M{"users": userId})
	if err != nil {
		log.Printf("Error deleting feed: %v", err)
		return err
	}

	// Delete device tokens for the user
	err = c.svc.DeviceToken().DeleteUserTokens(ctx, userId)
	if err != nil {
		log.Printf("Error deleting device tokens: %v", err)
		return err
	}

	log.Printf("Successfully deleted data for user %s", userId)
	return nil
}

func (c *ConsumerService) sendChatNotification(ctx context.Context, message map[string]any) error {
	payload, ok := message["payload"].(map[string]any)
	if !ok {
		log.Println("Payload not found in message")
		return nil
	}

	chatId, ok := payload["chatId"].(string)
	if !ok {
		log.Println("Chat ID not found in message")
		return nil
	}

	senderId, ok := payload["senderId"].(string)
	if !ok {
		log.Println("Sender ID not found in message")
		return nil
	}

	messageContent, ok := payload["messageContent"].(string)
	if !ok {
		log.Println("Message content not found in message")
		return nil
	}

	log.Printf("Sending chat notification for chat %s from sender %s", chatId, senderId)

	// Get chat participants
	chat, err := c.svc.Chat().GetChat(ctx, chatId, senderId)
	if err != nil {
		return err
	}

	// Get sender info
	sender, err := c.svc.User().GetUserByID(ctx, senderId)
	if err != nil {
		return err
	}

	// Send to all participants except sender
	for _, participant := range chat.Participants {
		if participant.UserID == senderId {
			continue
		}

		// Get user's device tokens
		tokens, err := c.svc.DeviceToken().GetUserTokens(ctx, participant.UserID)
		if err != nil {
			continue
		}

		if len(tokens) == 0 {
			continue
		}

		// Send notification
		title := sender.Name
		body := messageContent

		// Prepare profile image URL if safe
		image := ""
		if sender.IsProfileImageSafe && sender.ProfileImage != "" {
			image = os.Getenv("S3_PUBLIC_URL") + "/" + sender.ProfileImage
		}

		data := map[string]string{
			"chatId": chatId,
			"type":   "chat_message",
			"image":  image,
		}

		log.Printf("Sending chat notification to user %s: title=%q, body=%q, data=%v", participant.UserID, title, body, data)

		err = c.svc.Notification().SendNotificationToTokens(ctx, tokens, title, body, data)
		if err != nil {
			log.Printf("Error sending notification: %v", err)
		}
	}

	return nil
}
