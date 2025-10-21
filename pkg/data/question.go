package data

import (
	"context"
	"elek/api/pkg/model"
	"elek/api/pkg/util/database"
	"sync"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type QuestionRepositoryInterface interface {
	GetQuestion(ctx context.Context, id string) (*model.Question, error)
	GetMyQuestion(ctx context.Context, id string, userId string) (*model.MyQuestion, error)
	GetNextQuestion(ctx context.Context, userId string, categoryId string, userLabels []string) (*model.Question, error)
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
		bson.D{{Key: "$lookup", Value: bson.D{
			{Key: "from", Value: "users"},
			{Key: "let", Value: bson.D{{Key: "createdById", Value: "$createdBy"}}},
			{Key: "pipeline", Value: mongo.Pipeline{
				bson.D{{Key: "$match", Value: bson.D{
					{Key: "$expr", Value: bson.D{
						{Key: "$eq", Value: bson.A{"$_id", "$$createdById"}},
					}},
				}}},
				bson.D{{Key: "$project", Value: bson.D{
					{Key: "_id", Value: 1},
					{Key: "name", Value: 1},
					{Key: "profileImage", Value: 1},
					{Key: "isProfileImageSafe", Value: 1},
				}}},
			}},
			{Key: "as", Value: "creator"},
		}}},
		bson.D{{Key: "$unwind", Value: bson.D{{Key: "path", Value: "$vote"}, {Key: "preserveNullAndEmptyArrays", Value: true}}}},
		bson.D{{Key: "$unwind", Value: bson.D{{Key: "path", Value: "$creator"}, {Key: "preserveNullAndEmptyArrays", Value: true}}}},
		bson.D{
			{Key: "$addFields",
				Value: bson.M{
					"reaction": bson.M{
						"$cond": bson.M{
							"if": bson.M{
								"$gt": []interface{}{bson.M{"$size": "$reaction"}, 0},
							},
							"then": bson.M{"$arrayElemAt": []interface{}{"$reaction.reaction", 0}},
							"else": nil,
						},
					},
					"isFollowing": bson.M{
						"$cond": bson.M{
							"if": bson.M{
								"$gt": []interface{}{bson.M{"$size": "$following"}, 0},
							},
							"then": true,
							"else": false,
						},
					},
					"createdByName":         "$creator.name",
					"createdByProfileImage": database.ProfileImage(userId, "$creator._id", "$creator.profileImage", "$creator.isProfileImageSafe"),
				},
			},
		},
		bson.D{
			{Key: "$project",
				Value: bson.D{
					{Key: "_id", Value: 1},
					{Key: "text", Value: 1},
					{Key: "category", Value: 1},
					{Key: "createdAt", Value: 1},
					{Key: "choices", Value: 1},
					{Key: "votes", Value: 1},
					{Key: "likes", Value: 1},
					{Key: "dislikes", Value: 1},
					{Key: "skips", Value: 1},
					{Key: "createdBy", Value: 1},
					{Key: "createdByName", Value: 1},
					{Key: "createdByProfileImage", Value: 1},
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

	if question.Choice == "" {
		return nil, nil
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

	opts := options.FindOneAndUpdate().SetUpsert(true).SetReturnDocument(options.After)
	var question model.Question
	err := r.collection.FindOneAndUpdate(ctx, bson.M{"_id": id}, bson.M{"$inc": bson.M{"likes": 1}}, opts).Decode(&question)
	if err != nil {
		return nil, err
	}
	return &question, nil
}

func (r *QuestionRepository) DecrementLikes(ctx context.Context, id string) (*model.Question, error) {
	questionRepositoryMutex.Lock()
	defer questionRepositoryMutex.Unlock()

	opts := options.FindOneAndUpdate().SetUpsert(true).SetReturnDocument(options.After)
	var question model.Question
	err := r.collection.FindOneAndUpdate(ctx, bson.M{"_id": id}, bson.M{"$inc": bson.M{"likes": -1}}, opts).Decode(&question)
	if err != nil {
		return nil, err
	}
	return &question, nil
}

func (r *QuestionRepository) IncrementDislikes(ctx context.Context, id string) (*model.Question, error) {
	questionRepositoryMutex.Lock()
	defer questionRepositoryMutex.Unlock()

	opts := options.FindOneAndUpdate().SetUpsert(true).SetReturnDocument(options.After)
	var question model.Question
	err := r.collection.FindOneAndUpdate(ctx, bson.M{"_id": id}, bson.M{"$inc": bson.M{"dislikes": 1}}, opts).Decode(&question)
	if err != nil {
		return nil, err
	}
	return &question, nil
}

func (r *QuestionRepository) DecrementDislikes(ctx context.Context, id string) (*model.Question, error) {
	questionRepositoryMutex.Lock()
	defer questionRepositoryMutex.Unlock()

	opts := options.FindOneAndUpdate().SetUpsert(true).SetReturnDocument(options.After)
	var question model.Question
	err := r.collection.FindOneAndUpdate(ctx, bson.M{"_id": id}, bson.M{"$inc": bson.M{"dislikes": -1}}, opts).Decode(&question)
	if err != nil {
		return nil, err
	}
	return &question, nil
}

func (r *QuestionRepository) GetNextQuestion(ctx context.Context, userId string, categoryId string, userLabels []string) (*model.Question, error) {
	// Build match conditions for questions
	// Either:
	// 1. Question has no targetLabel field, OR
	// 2. Question has an empty targetLabel, OR
	// 3. Question has a targetLabel that is in the user's labels

	var orConditions []bson.D
	orConditions = append(orConditions,
		bson.D{{Key: "targetLabel", Value: bson.D{{Key: "$exists", Value: false}}}},
		bson.D{{Key: "targetLabel", Value: ""}})

	// Only add the $in condition if user has labels
	if len(userLabels) > 0 {
		orConditions = append(orConditions,
			bson.D{{Key: "targetLabel", Value: bson.D{{Key: "$in", Value: userLabels}}}})
	}

	pipeline := mongo.Pipeline{
		// Step 1: Pick a category (pass in from app after randomizing) and check labels
		bson.D{{Key: "$match", Value: bson.D{
			{Key: "category", Value: categoryId},
			{Key: "isActive", Value: true},
			{Key: "$or", Value: orConditions},
		}}},
		// Step 2: Join with user_answers to see if already answered
		bson.D{{Key: "$lookup", Value: bson.D{
			{Key: "from", Value: "votes"},
			{Key: "let", Value: bson.D{{Key: "qid", Value: "$_id"}}},
			{Key: "pipeline", Value: mongo.Pipeline{
				bson.D{{Key: "$match", Value: bson.D{
					{Key: "$expr", Value: bson.D{
						{Key: "$and", Value: bson.A{
							bson.D{{Key: "$eq", Value: bson.A{"$question", "$$qid"}}},
							bson.D{{Key: "$eq", Value: bson.A{"$user", userId}}},
						}},
					}},
				}}},
				bson.D{{Key: "$limit", Value: 1}},
			}},
			{Key: "as", Value: "ua"},
		}}},
		// Step 3: Keep only unanswered
		bson.D{{Key: "$match", Value: bson.D{
			{Key: "ua", Value: bson.D{{Key: "$size", Value: 0}}},
		}}},
		// Step 4: Sort by k-sortable _id ascending (fixed order)
		bson.D{{Key: "$sort", Value: bson.D{{Key: "_id", Value: 1}}}},
		// Step 5: Take the next question in order
		bson.D{{Key: "$limit", Value: 1}},
		// Optional: remove the joined array from output
		bson.D{{Key: "$project", Value: bson.D{{Key: "ua", Value: 0}}}},
	}

	cursor, err := r.collection.Aggregate(ctx, pipeline)
	if err != nil {
		return nil, err
	}
	if !cursor.Next(ctx) {
		return nil, nil
	}
	var question model.Question
	if err := cursor.Decode(&question); err != nil {
		return nil, err
	}
	return &question, nil
}
