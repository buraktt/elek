package service

import (
	"context"
	"elek/api/pkg/model"
	"errors"
	"hash/fnv"
	"log"
	"sync"

	"github.com/qdrant/go-client/qdrant"
)

const (
	COLLECTION_NAME = "votes"
	VECTOR_SIZE     = 12288
)

type QdrantServiceInterface interface {
	SetSvc(svc ServiceInterface)
	UpdateUserVector(ctx context.Context, userId string, questionId string, choiceId string) error
	Search(ctx context.Context, userId string, limit uint64, scoreThreshold float32) ([]*model.SimilarUser, error)
	ResetVotesCollection(ctx context.Context) error
	BuildAndUpsertUserVector(ctx context.Context, userId string, votes []*model.UserVote) error
}

type qdrantService struct {
	client *qdrant.Client
	svc    ServiceInterface
}

var qdrantInstance *qdrantService
var qdrantOnce = &sync.Once{}

func NewQdrantService(qdrantUrl, tlsEnabled, apiKey string) QdrantServiceInterface {
	client, err := qdrant.NewClient(&qdrant.Config{
		Host:   qdrantUrl,
		Port:   6334,
		APIKey: apiKey,
		UseTLS: tlsEnabled == "true",
		// TLSConfig: &tls.Config{...},
		// GrpcOptions: []grpc.DialOption{},
	})

	if err != nil {
		log.Fatal("Failed to create Qdrant client:", err)
		return nil
	}

	s := &qdrantService{
		client: client,
	}

	if err := s.ensureCollection(context.Background()); err != nil {
		log.Fatal("Failed to ensure Qdrant collection:", err)
		return nil
	}

	log.Printf("Qdrant service initialized with URL: %s, TLS enabled: %s", qdrantUrl, tlsEnabled)

	qdrantOnce.Do(func() {
		qdrantInstance = &qdrantService{
			client: client,
		}
	})

	return qdrantInstance
}

func (s *qdrantService) UpdateUserVector(ctx context.Context, userId, questionId, choiceId string) error {
	if s.client == nil {
		return errors.New("qdrant client is not initialized")
	}

	userPointId := hashToUint64(userId)
	points, err := s.client.Get(ctx, &qdrant.GetPoints{
		CollectionName: COLLECTION_NAME,
		Ids:            []*qdrant.PointId{{PointIdOptions: &qdrant.PointId_Num{Num: userPointId}}},
		WithVectors:    &qdrant.WithVectorsSelector{SelectorOptions: &qdrant.WithVectorsSelector_Enable{Enable: true}},
	})
	if err != nil {
		return err
	}

	var userVector []float32
	if len(points) > 0 && points[0].GetVectors() != nil {
		userVector = points[0].GetVectors().GetVector().Data
	} else {
		userVector = make([]float32, VECTOR_SIZE)
	}

	questionIndex := hashToUint64(questionId) % VECTOR_SIZE
	choiceValue := hashToFloat(choiceId)
	userVector[questionIndex] = choiceValue

	wait := true
	_, err = s.client.Upsert(ctx, &qdrant.UpsertPoints{
		CollectionName: COLLECTION_NAME,
		Wait:           &wait,
		Points: []*qdrant.PointStruct{
			{
				Id:      &qdrant.PointId{PointIdOptions: &qdrant.PointId_Num{Num: userPointId}},
				Vectors: &qdrant.Vectors{VectorsOptions: &qdrant.Vectors_Vector{Vector: &qdrant.Vector{Data: userVector}}},
				Payload: map[string]*qdrant.Value{
					"userId": {Kind: &qdrant.Value_StringValue{StringValue: userId}},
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
	return (float32(h.Sum32()%20001)/10000.0 - 1.0)
}

func (s *qdrantService) Search(ctx context.Context, userId string, limit uint64, scoreThreshold float32) ([]*model.SimilarUser, error) {
	if s.client == nil {
		return nil, errors.New("qdrant client is not initialized")
	}

	userPointId := hashToUint64(userId)
	points, err := s.client.Get(ctx, &qdrant.GetPoints{
		CollectionName: COLLECTION_NAME,
		Ids:            []*qdrant.PointId{{PointIdOptions: &qdrant.PointId_Num{Num: userPointId}}},
		WithVectors:    &qdrant.WithVectorsSelector{SelectorOptions: &qdrant.WithVectorsSelector_Enable{Enable: true}},
	})
	if err != nil {
		return nil, err
	}

	if len(points) == 0 {
		return []*model.SimilarUser{}, nil
	}

	userVector := points[0].GetVectors().GetVector().Data

	limitPlusOne := limit + 1 // +1 to exclude the user himself
	searchResult, err := s.client.Query(ctx, &qdrant.QueryPoints{
		CollectionName: COLLECTION_NAME,
		Query:          qdrant.NewQuery(userVector...),
		Limit:          &limitPlusOne,
		WithPayload:    qdrant.NewWithPayload(true),
		ScoreThreshold: &scoreThreshold,
	})
	if err != nil {
		return nil, err
	}

	var similarUsers []*model.SimilarUser
	for _, point := range searchResult {
		foundUserId := point.GetPayload()["userId"].GetStringValue()
		if foundUserId != userId {
			similarUsers = append(similarUsers, &model.SimilarUser{
				UserID: foundUserId,
				Score:  point.Score,
			})
		}
	}

	return similarUsers, nil
}

func (s *qdrantService) ensureCollection(ctx context.Context) error {
	if s.client == nil {
		return errors.New("qdrant client is not initialized")
	}

	rsp, err := s.client.ListCollections(ctx)
	if err != nil {
		return err
	}
	for _, collection := range rsp {
		if collection == COLLECTION_NAME {
			return nil
		}
	}
	err = s.client.CreateCollection(ctx, &qdrant.CreateCollection{
		CollectionName: COLLECTION_NAME,
		VectorsConfig: qdrant.NewVectorsConfig(&qdrant.VectorParams{
			Size:     VECTOR_SIZE,
			Distance: qdrant.Distance_Dot,
		}),
	})

	return err
}

func (s *qdrantService) ResetVotesCollection(ctx context.Context) error {
	if s.client == nil {
		return errors.New("qdrant connection is not initialized")
	}

	err := s.client.DeleteCollection(ctx, COLLECTION_NAME)

	if err != nil {
		return err
	}

	return s.ensureCollection(ctx)
}

func (s *qdrantService) BuildAndUpsertUserVector(ctx context.Context, userId string, votes []*model.UserVote) error {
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
		userVector[questionIndex] = choiceValue
	}

	wait := true
	userPointId := hashToUint64(userId)
	_, err := s.client.Upsert(ctx, &qdrant.UpsertPoints{
		CollectionName: COLLECTION_NAME,
		Wait:           &wait,
		Points: []*qdrant.PointStruct{
			{
				Id:      &qdrant.PointId{PointIdOptions: &qdrant.PointId_Num{Num: userPointId}},
				Vectors: &qdrant.Vectors{VectorsOptions: &qdrant.Vectors_Vector{Vector: &qdrant.Vector{Data: userVector}}},
				Payload: map[string]*qdrant.Value{
					"userId": {Kind: &qdrant.Value_StringValue{StringValue: userId}},
					// "norm":   {Kind: &qdrant.Value_DoubleValue{DoubleValue: float64(norm)}},
				},
			},
		},
	})
	if err != nil {
		return err
	}

	return err
}

func (c *qdrantService) SetSvc(svc ServiceInterface) {
	c.svc = svc
}
