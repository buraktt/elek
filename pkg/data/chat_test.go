package data

import (
	"context"
	"elek/api/pkg/model"
	"sync"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/suite"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo/integration/mtest"
)

type ChatRepositoryTestSuite struct {
	suite.Suite
	mt *mtest.T
}

func (suite *ChatRepositoryTestSuite) SetupTest() {
	suite.mt = SetupWithDB(suite.T())
	// Reset the singleton instance for each test
	chatRepositoryInstance = nil
	chatRepositoryOnce = sync.Once{}
}

func TestChatRepositoryTestSuite(t *testing.T) {
	suite.Run(t, new(ChatRepositoryTestSuite))
}

func (suite *ChatRepositoryTestSuite) TestCreateChat() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse(), mtest.CreateSuccessResponse())
		repo := NewChatRepository(*mt.DB)
		mt.AddMockResponses(mtest.CreateSuccessResponse())

		err := repo.CreateChat(context.Background(), &model.Chat{})

		assert.NoError(suite.T(), err)
	})
}

func (suite *ChatRepositoryTestSuite) TestUpdateLastViewedAt() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse(), mtest.CreateSuccessResponse())
		repo := NewChatRepository(*mt.DB)
		mt.AddMockResponses(mtest.CreateSuccessResponse(bson.D{{Key: "n", Value: 1}}...))

		err := repo.UpdateLastViewedAt(context.Background(), "chat-1", "user-1")

		assert.NoError(suite.T(), err)
	})
}

func (suite *ChatRepositoryTestSuite) TestCreateMessage() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse(), mtest.CreateSuccessResponse())
		repo := NewChatRepository(*mt.DB)
		mt.AddMockResponses(mtest.CreateSuccessResponse(), mtest.CreateSuccessResponse(bson.D{{Key: "n", Value: 1}}...))

		err := repo.CreateMessage(context.Background(), &model.Message{ChatID: "chat-1"})

		assert.NoError(suite.T(), err)
	})
}

func (suite *ChatRepositoryTestSuite) TestGetChat() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse(), mtest.CreateSuccessResponse())
		repo := NewChatRepository(*mt.DB)
		chat := model.Chat{ID: "chat-1"}
		first := mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{
			{Key: "_id", Value: chat.ID},
		})
		killCursors := mtest.CreateCursorResponse(0, "foo.bar", mtest.NextBatch)
		mt.AddMockResponses(first, killCursors)

		result, err := repo.GetChat(context.Background(), "chat-1", "user-1")

		assert.NoError(suite.T(), err)
		assert.NotNil(suite.T(), result)
		assert.Equal(suite.T(), "chat-1", result.ID)
	})
}

func (suite *ChatRepositoryTestSuite) TestGetMessages() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse(), mtest.CreateSuccessResponse())
		repo := NewChatRepository(*mt.DB)
		msg1 := model.Message{ID: "msg-1", Content: "Hello"}
		msg2 := model.Message{ID: "msg-2", Content: "World"}
		first := mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{
			{Key: "_id", Value: msg1.ID},
			{Key: "content", Value: msg1.Content},
		})
		second := mtest.CreateCursorResponse(1, "foo.bar", mtest.NextBatch, bson.D{
			{Key: "_id", Value: msg2.ID},
			{Key: "content", Value: msg2.Content},
		})
		killCursors := mtest.CreateCursorResponse(0, "foo.bar", mtest.NextBatch)
		mt.AddMockResponses(first, second, killCursors)

		messages, err := repo.GetMessages(context.Background(), "chat-1", nil)

		assert.NoError(suite.T(), err)
		assert.Len(suite.T(), messages, 2)
	})
}

func (suite *ChatRepositoryTestSuite) TestGetChats() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse(), mtest.CreateSuccessResponse())
		repo := NewChatRepository(*mt.DB)
		chat1 := model.Chat{ID: "chat-1"}
		chat2 := model.Chat{ID: "chat-2"}
		first := mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{
			{Key: "_id", Value: chat1.ID},
		})
		second := mtest.CreateCursorResponse(1, "foo.bar", mtest.NextBatch, bson.D{
			{Key: "_id", Value: chat2.ID},
		})
		killCursors := mtest.CreateCursorResponse(0, "foo.bar", mtest.NextBatch)
		mt.AddMockResponses(first, second, killCursors)

		chats, err := repo.GetChats(context.Background(), "user-1", nil)

		assert.NoError(suite.T(), err)
		assert.Len(suite.T(), chats, 2)
	})
}

func (suite *ChatRepositoryTestSuite) TestGetByParticipants() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse(), mtest.CreateSuccessResponse())
		repo := NewChatRepository(*mt.DB)
		chat := model.Chat{ID: "chat-1"}
		first := mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{
			{Key: "_id", Value: chat.ID},
		})
		killCursors := mtest.CreateCursorResponse(0, "foo.bar", mtest.NextBatch)
		mt.AddMockResponses(first, killCursors)

		result, err := repo.GetByParticipants(context.Background(), []string{"user-1", "user-2"})

		assert.NoError(suite.T(), err)
		assert.NotNil(suite.T(), result)
		assert.Equal(suite.T(), "chat-1", result.ID)
	})
}
