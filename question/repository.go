package question

import (
	"context"
	"elek/api/vote"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)


type QuestionRepository interface {
	GetQuestion(ctx context.Context, id string) (*Question, error)
	GetMyQuestion(ctx context.Context, id string, userId string) (*MyQuestion, error)
	GetNextQuestion(ctx context.Context, userId string, categoryId string) (*Question, error)
	IncrementLikes(ctx context.Context, id string) (*Question, error)
	DecrementLikes(ctx context.Context, id string) (*Question, error)
	IncrementDislikes(ctx context.Context, id string) (*Question, error)
	DecrementDislikes(ctx context.Context, id string) (*Question, error)
}

type questionRepository struct {
	collection *mongo.Collection
}

func NewRepository(db *mongo.Database) QuestionRepository {
	return &questionRepository{
		collection: db.Collection("questions"),
	}
}

func (r *questionRepository) GetQuestion(ctx context.Context, id string) (*Question, error) {
	var question Question
	err := r.collection.FindOne(ctx, bson.M{"_id": id}).Decode(&question)
	if err != nil {
		return nil, err
	}
	return &question, nil
}

func (r *questionRepository) GetMyQuestion(ctx context.Context, id string, userId string) (*MyQuestion, error) {
	var question MyQuestion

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
		bson.D{
			{Key: "$lookup",
				Value: bson.D{
					{Key: "from", Value: "following"},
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
														bson.D{{Key: "$eq", Value: bson.A{"$type", "question"}}},
													},
												},
											},
										},
									},
								},
							},
						},
					},
					{Key: "as", Value: "following"},
				}},
		},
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
		var plainQuestion Question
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

func (r *questionRepository) IncrementLikes(ctx context.Context, id string) (*Question, error) {
	var question Question
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.collection.FindOneAndUpdate(ctx, bson.M{"_id": id}, bson.M{"$inc": bson.M{"likes": 1}}, opts).Decode(&question)
	return &question, err
}

func (r *questionRepository) DecrementLikes(ctx context.Context, id string) (*Question, error) {
	var question Question
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.collection.FindOneAndUpdate(ctx, bson.M{"_id": id}, bson.M{"$inc": bson.M{"likes": -1}}, opts).Decode(&question)
	return &question, err
}

func (r *questionRepository) IncrementDislikes(ctx context.Context, id string) (*Question, error) {
	var question Question
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.collection.FindOneAndUpdate(ctx, bson.M{"_id": id}, bson.M{"$inc": bson.M{"dislikes": 1}}, opts).Decode(&question)
	return &question, err
}

func (r *questionRepository) DecrementDislikes(ctx context.Context, id string) (*Question, error) {
	var question Question
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.collection.FindOneAndUpdate(ctx, bson.M{"_id": id}, bson.M{"$inc": bson.M{"dislikes": -1}}, opts).Decode(&question)
	return &question, err
}

func (r *questionRepository) GetNextQuestion(ctx context.Context, userId string, categoryId string) (*Question, error) {
	votesCollection := r.collection.Database().Collection("votes")

	var lastVote vote.Vote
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

	var question Question
	err = r.collection.FindOne(ctx, query, findOpts).Decode(&question)

	if err != nil {
		if err == mongo.ErrNoDocuments {
			return nil, nil
		}
		return nil, err
	}

	return &question, nil
}
