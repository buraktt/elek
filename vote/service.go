package vote

type VoteService interface {
	SaveVote(userId string, questionId string, categoryId string, choiceId string) error
	GetMyVotes(userId string, before string, limit int) ([]MyVote, error)
	GetVoters(choiceId string, before string, after string, limit int) ([]VoteWithVoter, error)
	FindByUserAndQuestion(userId string, questionId string) (*Vote, error)
}

type voteService struct {
	repository VoteRepository
}

func NewService(repository VoteRepository) VoteService {
	return &voteService{
		repository: repository,
	}
}

func (s *voteService) SaveVote(userId string, questionId string, categoryId string, choiceId string) error {
	return s.repository.SaveVote(userId, questionId, categoryId, choiceId)
}

func (s *voteService) GetMyVotes(userId string, before string, limit int) ([]MyVote, error) {
	return s.repository.GetMyVotes(userId, before, limit)
}

func (s *voteService) GetVoters(choiceId string, before string, after string, limit int) ([]VoteWithVoter, error) {
	return s.repository.GetVoters(choiceId, before, after, limit)
}

func (s *voteService) FindByUserAndQuestion(userId string, questionId string) (*Vote, error) {
	return s.repository.FindByUserAndQuestion(userId, questionId)
}
