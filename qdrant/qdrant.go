package qdrant

import (
	"context"
	"errors"
	"fmt"
	"hash/fnv"
	"strings"

	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"

	pb "github.com/qdrant/go-client/qdrant"
)

const (
	COLLECTION_NAME = "votes"
)

type Service interface {
	SaveVote(userId string, questionId string, choiceId string) error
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

func (s *qdrantService) SaveVote(userId string, questionId string, choiceId string) error {
	if s.client == nil {
		return errors.New("qdrant client is not initialized")
	}

	compositeId := fmt.Sprintf("%s-%s", userId, questionId)
	h := fnv.New64a()
	h.Write([]byte(compositeId))
	pointId := h.Sum64()

	points := []*pb.PointStruct{
		{
			Id: &pb.PointId{
				PointIdOptions: &pb.PointId_Num{
					Num: pointId,
				},
			},
			Payload: map[string]*pb.Value{
				"user_id": {
					Kind: &pb.Value_StringValue{
						StringValue: userId,
					},
				},
				"question_id": {
					Kind: &pb.Value_StringValue{
						StringValue: questionId,
					},
				},
				"choice_id": {
					Kind: &pb.Value_StringValue{
						StringValue: choiceId,
					},
				},
			},
			Vectors: &pb.Vectors{
				VectorsOptions: &pb.Vectors_Vector{
					Vector: &pb.Vector{
						Data: []float32{1.0},
					},
				},
			},
		},
	}

	wait := true
	_, err := s.client.Upsert(context.Background(), &pb.UpsertPoints{
		CollectionName: COLLECTION_NAME,
		Wait:           &wait,
		Points:         points,
	})

	if err != nil {
		return err
	}

	return nil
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

	// create collection
	_, err = collectionsClient.Create(ctx, &pb.CreateCollection{
		CollectionName: COLLECTION_NAME,
		VectorsConfig: &pb.VectorsConfig{
			Config: &pb.VectorsConfig_Params{
				Params: &pb.VectorParams{
					Size:     1,
					Distance: pb.Distance_Cosine,
				},
			},
		},
	})

	return err
}
