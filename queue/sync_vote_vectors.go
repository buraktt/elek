package queue

import (
	"elek/api/pkg/model"
	"fmt"
	"log"
)

func (c *Consumer) syncVoteVectors(message map[string]interface{}) error {
	payload, ok := message["payload"].(map[string]interface{})
	if !ok {
		return fmt.Errorf("payload not found in message")
	}

	userId, ok := payload["userId"].(string)
	if !ok {
		return fmt.Errorf("userId not found in message")
	}

	log.Printf("Syncing vote vector for user %s", userId)

	votes, err := c.voteRepo.GetAllUserVotes(userId)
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

	err = c.qdrantService.BuildAndUpsertUserVector(userId, qdrantVotes)
	if err != nil {
		log.Printf("Failed to build and upsert user vector for user %s: %v", userId, err)
		return err
	}

	log.Printf("Successfully synced vote vector for user %s", userId)

	return nil
}
