package data

import (
	"context"
	"elek/api/pkg/model"
	"sync"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type QuestionRepositoryInterface interface {
	GetQuestion(ctx context.Context, id string) (*model.Question, error)
	GetMyQuestion(ctx context.Context, id string, userId string) (*model.MyQuestion, error)
	GetNextQuestion(ctx context.Context, userId string, categoryId string) (*model.Question, error)
	GetLastQuestion(ctx context.Context, userId string) (*model.MyQuestion, error)
	IncrementLikes(ctx context.Context, id string) (*model.Question, error)
	DecrementLikes(ctx context.Context, id string) (*model.Question, error)
	IncrementDislikes(ctx context.Context, id string) (*model.Question, error)
	DecrementDislikes(ctx context.Context, id string) (*model.Question, error)
}

type QuestionRepository struct {
	collection *mongo.Collection
	database   mongo.Database
}

const (
	QUESTION_COLLECTION_NAME = "questions"
)

var (
	questionRepositoryInstance *QuestionRepository
	questionRepositoryOnce     sync.Once
	questionRepositoryMutex    = &sync.Mutex{}
)

func NewQuestionRepository(db mongo.Database) QuestionRepositoryInterface {
	questionRepositoryOnce.Do(func() {
		collection := db.Collection(QUESTION_COLLECTION_NAME)

		index := mongo.IndexModel{
			Keys: bson.D{
				{Key: "category", Value: 1},
				{Key: "isActive", Value: 1},
				{Key: "_id", Value: 1},
			},
		}

		_, err := collection.Indexes().CreateOne(context.Background(), index)
		if err != nil {
			panic(err)
		}
		questionRepositoryInstance = &QuestionRepository{
			database:   db,
			collection: collection,
		}
	})

	return questionRepositoryInstance
}

func (r *QuestionRepository) GetQuestion(ctx context.Context, id string) (*model.Question, error) {
	var question model.Question
	err := r.collection.FindOne(ctx, bson.M{"_id": id}).Decode(&question)
	if err != nil {
		return nil, err
	}
	return &question, nil
}

func (r *QuestionRepository) GetMyQuestion(ctx context.Context, id string, userId string) (*model.MyQuestion, error) {
	var question model.MyQuestion

	pipeline := mongo.Pipeline{
		bson.D{{Key: "$match", Value: bson.D{{Key: "_id", Value: id}}}},
		bson.D{
			{Key: "$lookup",
				Value: bson.D{
					{Key: "from", Value: "votes"},
					{Key: "let", Value: bson.D{{Key: "questionId", Value: "$_id"}}},
					{Key: "pipeline",
						Value: mongo.Pipeline{
							bson.D{
								{Key: "$match",
									Value: bson.D{
										{Key: "$expr",
											Value: bson.D{
												{Key: "$and",
													Value: bson.A{
														bson.D{{Key: "$eq", Value: bson.A{"$question", "$$questionId"}}},
														bson.D{{Key: "$eq", Value: bson.A{"$user", userId}}},
													},
												},
											},
										},
									},
								},
							},
						},
					},
					{Key: "as", Value: "vote"},
				}},
		},
		bson.D{
			{Key: "$lookup",
				Value: bson.D{
					{Key: "from", Value: "reactions"},
					{Key: "let", Value: bson.D{{Key: "questionId", Value: "$_id"}}},
					{Key: "pipeline",
						Value: mongo.Pipeline{
							bson.D{
								{Key: "$match",
									Value: bson.D{
										{Key: "$expr",
											Value: bson.D{
												{Key: "$and",
													Value: bson.A{
														bson.D{{Key: "$eq", Value: bson.A{"$parent", "$$questionId"}}},
														bson.D{{Key: "$eq", Value: bson.A{"$user", userId}}},
													},
												},
											},
										},
									},
								},
							},
						},
					},
					{Key: "as", Value: "reaction"},
				}},
		},
		bson.D{{Key: "$lookup", Value: bson.D{
			{Key: "from", Value: "followings"},
			{Key: "let", Value: bson.D{{Key: "questionId", Value: "$_id"}}},
			{Key: "pipeline", Value: mongo.Pipeline{
				bson.D{{Key: "$match", Value: bson.D{
					{Key: "$expr", Value: bson.D{
						{Key: "$and", Value: []bson.D{
							{{Key: "$eq", Value: []string{"$parent", "$$questionId"}}},
							{{Key: "$eq", Value: []string{"$user", userId}}},
						}},
					}},
				}}},
			}},
			{Key: "as", Value: "following"},
		}}},
		bson.D{{Key: "$unwind", Value: bson.D{{Key: "path", Value: "$vote"}, {Key: "preserveNullAndEmptyArrays", Value: true}}}},
		bson.D{
			{Key: "$addFields",
				Value: bson.D{
					{Key: "reaction",
						Value: bson.D{
							{Key: "$cond",
								Value: bson.D{
									{Key: "if", Value: bson.D{{Key: "$gt", Value: bson.A{bson.D{{Key: "$size", Value: "$reaction"}}, 0}}}},
									{Key: "then", Value: bson.D{{Key: "$arrayElemAt", Value: bson.A{"$reaction.reaction", 0}}}},
									{Key: "else", Value: nil},
								},
							},
						},
					},
					{Key: "isFollowing",
						Value: bson.D{
							{Key: "$cond",
								Value: bson.D{
									{Key: "if", Value: bson.D{{Key: "$gt", Value: bson.A{bson.D{{Key: "$size", Value: "$following"}}, 0}}}},
									{Key: "then", Value: true},
									{Key: "else", Value: false},
								},
							},
						},
					},
				},
			},
		},
		bson.D{
			{Key: "$project",
				Value: bson.D{
					{Key: "_id", Value: 1},
					{Key: "label", Value: 1},
					{Key: "category", Value: 1},
					{Key: "createdAt", Value: 1},
					{Key: "choices", Value: 1},
					{Key: "votes", Value: 1},
					{Key: "likes", Value: 1},
					{Key: "dislikes", Value: 1},
					{Key: "skips", Value: 1},
					{Key: "createdBy", Value: 1},
					{Key: "choice", Value: "$vote.choice"},
					{Key: "reaction", Value: 1},
					{Key: "comments", Value: 1},
					{Key: "isFollowing", Value: 1},
				}},
		},
	}

	cursor, err := r.collection.Aggregate(ctx, pipeline)
	if err != nil {
		return nil, err
	}

	if !cursor.Next(ctx) {
		var plainQuestion model.Question
		err := r.collection.FindOne(ctx, bson.M{"_id": id}).Decode(&plainQuestion)
		if err != nil {
			return nil, err
		}
		return nil, nil
	}

	if err = cursor.Decode(&question); err != nil {
		return nil, err
	}

	return &question, nil
}

func (r *QuestionRepository) GetLastQuestion(ctx context.Context, userId string) (*model.MyQuestion, error) {
	votesCollection := r.database.Collection("votes")

	var lastVote model.Vote
	opts := options.FindOne().SetSort(bson.D{{Key: "createdAt", Value: -1}})
	err := votesCollection.FindOne(ctx, bson.M{"user": userId}, opts).Decode(&lastVote)

	if err != nil {
		if err == mongo.ErrNoDocuments {
			return nil, nil
		}
		return nil, err
	}

	return r.GetMyQuestion(ctx, lastVote.Question, userId)
}

func (r *QuestionRepository) IncrementLikes(ctx context.Context, id string) (*model.Question, error) {
	questionRepositoryMutex.Lock()
	defer questionRepositoryMutex.Unlock()
	var question model.Question
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.collection.FindOneAndUpdate(ctx, bson.M{"_id": id}, bson.M{"$inc": bson.M{"likes": 1}}, opts).Decode(&question)
	return &question, err
}

func (r *QuestionRepository) DecrementLikes(ctx context.Context, id string) (*model.Question, error) {
	questionRepositoryMutex.Lock()
	defer questionRepositoryMutex.Unlock()
	var question model.Question
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.collection.FindOneAndUpdate(ctx, bson.M{"_id": id}, bson.M{"$inc": bson.M{"likes": -1}}, opts).Decode(&question)
	return &question, err
}

func (r *QuestionRepository) IncrementDislikes(ctx context.Context, id string) (*model.Question, error) {
	questionRepositoryMutex.Lock()
	defer questionRepositoryMutex.Unlock()
	var question model.Question
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.collection.FindOneAndUpdate(ctx, bson.M{"_id": id}, bson.M{"$inc": bson.M{"dislikes": 1}}, opts).Decode(&question)
	return &question, err
}

func (r *QuestionRepository) DecrementDislikes(ctx context.Context, id string) (*model.Question, error) {
	questionRepositoryMutex.Lock()
	defer questionRepositoryMutex.Unlock()
	var question model.Question
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.collection.FindOneAndUpdate(ctx, bson.M{"_id": id}, bson.M{"$inc": bson.M{"dislikes": -1}}, opts).Decode(&question)
	return &question, err
}

func (r *QuestionRepository) GetNextQuestion(ctx context.Context, userId string, categoryId string) (*model.Question, error) {
	votesCollection := r.database.Collection("votes")

	var lastVote model.Vote
	opts := options.FindOne().SetSort(bson.D{{Key: "createdAt", Value: -1}})
	err := votesCollection.FindOne(ctx, bson.M{"user": userId, "category": categoryId}, opts).Decode(&lastVote)

	query := bson.M{
		"category": categoryId,
		"isActive": true,
	}

	if err == nil {
		query["_id"] = bson.M{"$gt": lastVote.Question}
	}

	findOpts := options.FindOne().SetSort(bson.D{{Key: "_id", Value: 1}})

	var question model.Question
	err = r.collection.FindOne(ctx, query, findOpts).Decode(&question)

	if err != nil {
		if err == mongo.ErrNoDocuments {
			return nil, nil
		}
		return nil, err
	}

	return &question, nil
}
