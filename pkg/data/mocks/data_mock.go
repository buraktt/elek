package mocks

import (
	"elek/api/pkg/data"

	"github.com/stretchr/testify/mock"
	"go.mongodb.org/mongo-driver/mongo"
)

type MockData struct {
	mock.Mock
}

func (m *MockData) Reaction() data.ReactionRepositoryInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(data.ReactionRepositoryInterface)
}

func (m *MockData) Question() data.QuestionRepositoryInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(data.QuestionRepositoryInterface)
}

func (m *MockData) User() data.UserRepositoryInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(data.UserRepositoryInterface)
}

func (m *MockData) Vote() data.VoteRepositoryInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(data.VoteRepositoryInterface)
}

func (m *MockData) Feed() data.FeedRepositoryInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(data.FeedRepositoryInterface)
}

func (m *MockData) Comment() data.CommentRepositoryInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(data.CommentRepositoryInterface)
}

func (m *MockData) RefreshToken() data.RefreshTokenRepositoryInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(data.RefreshTokenRepositoryInterface)
}

func (m *MockData) Identity() data.IdentityRepositoryInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(data.IdentityRepositoryInterface)
}

func (m *MockData) BlockedUser() data.BlockedUserRepositoryInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(data.BlockedUserRepositoryInterface)
}

func (m *MockData) Badge() data.BadgeRepositoryInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(data.BadgeRepositoryInterface)
}

func (m *MockData) Category() data.CategoryRepositoryInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(data.CategoryRepositoryInterface)
}

func (m *MockData) Chat() data.ChatRepositoryInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(data.ChatRepositoryInterface)
}

func (m *MockData) Following() data.FollowingRepositoryInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(data.FollowingRepositoryInterface)
}

func (m *MockData) Image() data.ImageRepositoryInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(data.ImageRepositoryInterface)
}

func (m *MockData) DeviceToken() data.DeviceTokenRepositoryInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(data.DeviceTokenRepositoryInterface)
}

func (m *MockData) Database() mongo.Database {
	args := m.Called()
	if args.Get(0) == nil {
		return mongo.Database{}
	}
	return args.Get(0).(mongo.Database)
}
