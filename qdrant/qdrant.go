package qdrant

import (
	"context"
	"errors"
	"hash/fnv"
	"strings"

	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"

	pb "github.com/qdrant/go-client/qdrant"
)

const (
	COLLECTION_NAME = "votes"
	VECTOR_SIZE     = 12288
)

type UserVote struct {
	Question string
	Choice   string
}

type SimilarUser struct {
	UserID string
	Score  float32
}

type Service interface {
	UpdateUserVector(userId string, questionId string, choiceId string) error
	Search(userId string, limit uint64, scoreThreshold float32) ([]*SimilarUser, error)
	ResetVotesCollection() error
	BuildAndUpsertUserVector(userId string, votes []*UserVote) error
}

type qdrantService struct {
	conn   *grpc.ClientConn
	client pb.PointsClient
}

type perRPCCredentials struct {
	apiKey string
}

func (c perRPCCredentials) GetRequestMetadata(ctx context.Context, uri ...string) (map[string]string, error) {
	return map[string]string{
		"api-key": c.apiKey,
	}, nil
}

func (c perRPCCredentials) RequireTransportSecurity() bool {
	return false
}

func NewService(qdrantUrl, apiKey string) (Service, error) {
	addr := strings.TrimPrefix(qdrantUrl, "http://")
	addr = strings.TrimPrefix(addr, "https://")

	opts := []grpc.DialOption{
		grpc.WithTransportCredentials(insecure.NewCredentials()),
	}

	if apiKey != "" {
		opts = append(opts, grpc.WithPerRPCCredentials(perRPCCredentials{apiKey: apiKey}))
	}

	conn, err := grpc.NewClient(addr, opts...)
	if err != nil {
		return nil, err
	}

	s := &qdrantService{
		conn:   conn,
		client: pb.NewPointsClient(conn),
	}

	err = s.ensureCollection(context.Background())
	if err != nil {
		return nil, err
	}

	return s, nil
}

func (s *qdrantService) UpdateUserVector(userId, questionId, choiceId string) error {
	if s.client == nil {
		return errors.New("qdrant client is not initialized")
	}

	userPointId := hashToUint64(userId)
	points, err := s.client.Get(context.Background(), &pb.GetPoints{
		CollectionName: COLLECTION_NAME,
		Ids:            []*pb.PointId{{PointIdOptions: &pb.PointId_Num{Num: userPointId}}},
		WithVectors:    &pb.WithVectorsSelector{SelectorOptions: &pb.WithVectorsSelector_Enable{Enable: true}},
	})
	if err != nil {
		return err
	}

	var userVector []float32
	if len(points.GetResult()) > 0 && points.GetResult()[0].GetVectors() != nil {
		userVector = points.GetResult()[0].GetVectors().GetVector().Data
	} else {
		userVector = make([]float32, VECTOR_SIZE)
	}

	voteVector := make([]float32, VECTOR_SIZE)
	questionIndex := hashToUint64(questionId) % VECTOR_SIZE
	choiceValue := hashToFloat(choiceId) // a value between -1 and 1
	voteVector[questionIndex] = choiceValue

	for i := range userVector {
		userVector[i] += voteVector[i]
	}

	wait := true
	_, err = s.client.Upsert(context.Background(), &pb.UpsertPoints{
		CollectionName: COLLECTION_NAME,
		Wait:           &wait,
		Points: []*pb.PointStruct{
			{
				Id:      &pb.PointId{PointIdOptions: &pb.PointId_Num{Num: userPointId}},
				Vectors: &pb.Vectors{VectorsOptions: &pb.Vectors_Vector{Vector: &pb.Vector{Data: userVector}}},
				Payload: map[string]*pb.Value{
					"userId": {Kind: &pb.Value_StringValue{StringValue: userId}},
				},
			},
		},
	})

	return err
}

func (s *qdrantService) ensureCollection(ctx context.Context) error {
	if s.conn == nil {
		return errors.New("qdrant connection is not initialized")
	}

	collectionsClient := pb.NewCollectionsClient(s.conn)
	rsp, err := collectionsClient.List(ctx, &pb.ListCollectionsRequest{})
	if err != nil {
		return err
	}

	for _, collection := range rsp.GetCollections() {
		if collection.GetName() == COLLECTION_NAME {
			return nil
		}
	}
	_, err = collectionsClient.Create(ctx, &pb.CreateCollection{
		CollectionName: COLLECTION_NAME,
		VectorsConfig: &pb.VectorsConfig{
			Config: &pb.VectorsConfig_Params{
				Params: &pb.VectorParams{
					Size:     VECTOR_SIZE,
					Distance: pb.Distance_Cosine,
				},
			},
		},
	})

	return err
}

func hashToUint64(s string) uint64 {
	h := fnv.New64a()
	h.Write([]byte(s))
	return h.Sum64()
}

func hashToFloat(s string) float32 {
	h := fnv.New32a()
	h.Write([]byte(s))
	// a "random" float between -1 and 1
	return (float32(h.Sum32()%20000) / 10000.0) - 1.0
}

func (s *qdrantService) Search(userId string, limit uint64, scoreThreshold float32) ([]*SimilarUser, error) {
	if s.client == nil {
		return nil, errors.New("qdrant client is not initialized")
	}

	userPointId := hashToUint64(userId)
	points, err := s.client.Get(context.Background(), &pb.GetPoints{
		CollectionName: COLLECTION_NAME,
		Ids:            []*pb.PointId{{PointIdOptions: &pb.PointId_Num{Num: userPointId}}},
		WithVectors:    &pb.WithVectorsSelector{SelectorOptions: &pb.WithVectorsSelector_Enable{Enable: true}},
	})
	if err != nil {
		return nil, err
	}

	if len(points.GetResult()) == 0 {
		return []*SimilarUser{}, nil
	}

	userVector := points.GetResult()[0].GetVectors().GetVector().Data

	searchResult, err := s.client.Search(context.Background(), &pb.SearchPoints{
		CollectionName: COLLECTION_NAME,
		Vector:         userVector,
		Limit:          limit + 1, // +1 to exclude the user himself
		WithPayload: &pb.WithPayloadSelector{
			SelectorOptions: &pb.WithPayloadSelector_Enable{Enable: true},
		},
		ScoreThreshold: &scoreThreshold,
	})
	if err != nil {
		return nil, err
	}

	var similarUsers []*SimilarUser
	for _, point := range searchResult.GetResult() {
		foundUserId := point.GetPayload()["userId"].GetStringValue()
		if foundUserId != userId {
			similarUsers = append(similarUsers, &SimilarUser{
				UserID: foundUserId,
				Score:  point.Score,
			})
		}
	}

	return similarUsers, nil
}

func (s *qdrantService) ResetVotesCollection() error {
	if s.conn == nil {
		return errors.New("qdrant connection is not initialized")
	}

	collectionsClient := pb.NewCollectionsClient(s.conn)

	_, _ = collectionsClient.Delete(context.Background(), &pb.DeleteCollection{
		CollectionName: COLLECTION_NAME,
	})

	return s.ensureCollection(context.Background())
}

func (s *qdrantService) BuildAndUpsertUserVector(userId string, votes []*UserVote) error {
	if s.client == nil {
		return errors.New("qdrant client is not initialized")
	}

	userVector := make([]float32, VECTOR_SIZE)

	for _, v := range votes {
		if v.Choice == "" {
			continue
		}
		questionIndex := hashToUint64(v.Question) % VECTOR_SIZE
		choiceValue := hashToFloat(v.Choice) // a value between -1 and 1
		userVector[questionIndex] += choiceValue
	}

	wait := true
	userPointId := hashToUint64(userId)
	_, err := s.client.Upsert(context.Background(), &pb.UpsertPoints{
		CollectionName: COLLECTION_NAME,
		Wait:           &wait,
		Points: []*pb.PointStruct{
			{
				Id:      &pb.PointId{PointIdOptions: &pb.PointId_Num{Num: userPointId}},
				Vectors: &pb.Vectors{VectorsOptions: &pb.Vectors_Vector{Vector: &pb.Vector{Data: userVector}}},
				Payload: map[string]*pb.Value{
					"userId": {Kind: &pb.Value_StringValue{StringValue: userId}},
				},
			},
		},
	})

	return err
}
