package queue

import (
	"bytes"
	"image"
	imagejpeg "image/jpeg"
	"log"
	"path/filepath"
	"strings"

	"github.com/nfnt/resize"
)

func (c *Consumer) createThumbnail(message map[string]interface{}) error {
	payload, ok := message["payload"].(map[string]interface{})
	if !ok {
		log.Println("Payload not found in message")
		return nil
	}

	imageId, ok := payload["imageId"].(string)
	if !ok {
		log.Println("Image ID not found in message")
		return nil
	}

	log.Printf("Creating thumbnail for image %s", imageId)

	// Get image from DB
	img, err := c.imageSvc.GetImage(imageId)
	if err != nil {
		log.Printf("Error getting image %s: %v", imageId, err)
		return err
	}

	// Download image from S3
	file, err := c.s3Svc.DownloadFile(img.Path)
	if err != nil {
		log.Printf("Error downloading image %s from S3: %v", img.Path, err)
		return err
	}

	// Decode image
	originalImage, _, err := image.Decode(bytes.NewReader(file))
	if err != nil {
		log.Printf("Error decoding image %s: %v", imageId, err)
		return err
	}

	// Resize image
	thumbnail := resize.Thumbnail(128, 128, originalImage, resize.Lanczos3)

	// Encode image to buffer
	buf := new(bytes.Buffer)
	err = imagejpeg.Encode(buf, thumbnail, nil)
	if err != nil {
		log.Printf("Error encoding thumbnail for image %s: %v", imageId, err)
		return err
	}

	// Upload thumbnail to S3
	thumbnailPath := strings.TrimSuffix(img.Path, filepath.Ext(img.Path)) + "_t" + filepath.Ext(img.Path)
	_, err = c.s3Svc.UploadFile(thumbnailPath, "image/jpeg", bytes.NewReader(buf.Bytes()))
	if err != nil {
		log.Printf("Error uploading thumbnail for image %s to S3: %v", imageId, err)
		return err
	}

	// Update image in DB
	_, err = c.imageSvc.UpdateImage(img.CreatedBy, img.ID, true, *img.UploadedAt, &thumbnailPath)
	if err != nil {
		log.Printf("Error updating image %s with thumbnail path: %v", imageId, err)
		return err
	}

	log.Printf("Thumbnail created for image %s", imageId)

	return nil
}
