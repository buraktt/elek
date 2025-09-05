package service

import (
	"github.com/stretchr/testify/mock"
)

type MockService struct {
	mock.Mock
}

func (m *MockService) Qdrant() QdrantServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(QdrantServiceInterface)
}

func (m *MockService) Reaction() ReactionServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(ReactionServiceInterface)
}

func (m *MockService) User() UserServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(UserServiceInterface)
}

func (m *MockService) Question() QuestionServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(QuestionServiceInterface)
}

func (m *MockService) S3() S3ServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(S3ServiceInterface)
}

func (m *MockService) Feed() FeedServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(FeedServiceInterface)
}

func (m *MockService) Vote() VoteServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(VoteServiceInterface)
}

func (m *MockService) Comment() CommentServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(CommentServiceInterface)
}

func (m *MockService) Identity() IdentityServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(IdentityServiceInterface)
}

func (m *MockService) BlockedUser() BlockedUserServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(BlockedUserServiceInterface)
}

func (m *MockService) Badge() BadgeServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(BadgeServiceInterface)
}

func (m *MockService) Category() CategoryServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(CategoryServiceInterface)
}

func (m *MockService) Chat() ChatServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(ChatServiceInterface)
}

func (m *MockService) Image() ImageServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(ImageServiceInterface)
}

func (m *MockService) Following() FollowingServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(FollowingServiceInterface)
}

func (m *MockService) Publisher() PublisherServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(PublisherServiceInterface)
}

func (m *MockService) Consumer() ConsumerServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(ConsumerServiceInterface)
}

func (m *MockService) Email() EmailServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(EmailServiceInterface)
}

func (m *MockService) RefreshToken() RefreshTokenServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(RefreshTokenServiceInterface)
}

func (m *MockService) Cache() CacheServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(CacheServiceInterface)
}

func (m *MockService) DeviceToken() DeviceTokenServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(DeviceTokenServiceInterface)
}

func (m *MockService) Notification() NotificationServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(NotificationServiceInterface)
}
