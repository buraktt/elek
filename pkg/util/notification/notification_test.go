package notification

import (
	"context"
	"errors"
	"testing"

	"firebase.google.com/go/v4/messaging"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

// MockMessagingClient is a mock implementation of MessagingClient
type MockMessagingClient struct {
	mock.Mock
}

func (m *MockMessagingClient) Send(ctx context.Context, message *messaging.Message) (string, error) {
	args := m.Called(ctx, message)
	return args.String(0), args.Error(1)
}

func (m *MockMessagingClient) SendEach(ctx context.Context, messages []*messaging.Message) (*messaging.BatchResponse, error) {
	args := m.Called(ctx, messages)
	return args.Get(0).(*messaging.BatchResponse), args.Error(1)
}

type NotificationTestSuite struct {
	suite.Suite
	mockClient *MockMessagingClient
	service    *NotificationService
}

func (suite *NotificationTestSuite) SetupTest() {
	suite.mockClient = new(MockMessagingClient)
	suite.service = &NotificationService{
		client: suite.mockClient,
	}
}

func (suite *NotificationTestSuite) TestNewNotificationService_InvalidJSON() {
	ctx := context.Background()
	_, err := NewNotificationService(ctx, "invalid json")
	assert.Error(suite.T(), err)
	assert.Contains(suite.T(), err.Error(), "error getting messaging client")
}

func (suite *NotificationTestSuite) TestSendNotification_Success() {
	ctx := context.Background()
	token := "test_token"
	title := "Test Title"
	body := "Test Body"
	data := map[string]string{"key": "value"}

	suite.mockClient.On("Send", ctx, mock.AnythingOfType("*messaging.Message")).Return("message_id", nil)

	err := suite.service.SendNotification(ctx, token, title, body, data)

	assert.NoError(suite.T(), err)
	suite.mockClient.AssertExpectations(suite.T())
}

func (suite *NotificationTestSuite) TestSendNotification_Error() {
	ctx := context.Background()
	token := "test_token"
	title := "Test Title"
	body := "Test Body"
	data := map[string]string{"key": "value"}

	suite.mockClient.On("Send", ctx, mock.AnythingOfType("*messaging.Message")).Return("", errors.New("send error"))

	err := suite.service.SendNotification(ctx, token, title, body, data)

	assert.Error(suite.T(), err)
	assert.Contains(suite.T(), err.Error(), "send error")
	suite.mockClient.AssertExpectations(suite.T())
}

func (suite *NotificationTestSuite) TestSendMulticastNotification_Success() {
	ctx := context.Background()
	tokens := []string{"token1", "token2"}
	title := "Test Title"
	body := "Test Body"
	data := map[string]string{"key": "value"}

	batchResponse := &messaging.BatchResponse{
		SuccessCount: 2,
		FailureCount: 0,
	}

	suite.mockClient.On("SendEach", ctx, mock.AnythingOfType("[]*messaging.Message")).Return(batchResponse, nil)

	response, err := suite.service.SendMulticastNotification(ctx, tokens, title, body, data)

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), batchResponse, response)
	suite.mockClient.AssertExpectations(suite.T())
}

func (suite *NotificationTestSuite) TestSendMulticastNotification_Error() {
	ctx := context.Background()
	tokens := []string{"token1", "token2"}
	title := "Test Title"
	body := "Test Body"
	data := map[string]string{"key": "value"}

	suite.mockClient.On("SendEach", ctx, mock.AnythingOfType("[]*messaging.Message")).Return((*messaging.BatchResponse)(nil), errors.New("send each error"))

	_, err := suite.service.SendMulticastNotification(ctx, tokens, title, body, data)

	assert.Error(suite.T(), err)
	assert.Contains(suite.T(), err.Error(), "send each error")
	suite.mockClient.AssertExpectations(suite.T())
}

func (suite *NotificationTestSuite) TestSendMulticastNotification_EmptyTokens() {
	ctx := context.Background()
	tokens := []string{}
	title := "Test Title"
	body := "Test Body"
	data := map[string]string{"key": "value"}

	batchResponse := &messaging.BatchResponse{
		SuccessCount: 0,
		FailureCount: 0,
	}

	suite.mockClient.On("SendEach", ctx, mock.AnythingOfType("[]*messaging.Message")).Return(batchResponse, nil)

	response, err := suite.service.SendMulticastNotification(ctx, tokens, title, body, data)

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), batchResponse, response)
	suite.mockClient.AssertExpectations(suite.T())
}

func TestNotification(t *testing.T) {
	suite.Run(t, new(NotificationTestSuite))
}
