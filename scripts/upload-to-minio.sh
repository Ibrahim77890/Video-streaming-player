#!/bin/bash

# Upload encoded video content to MinIO (S3-compatible storage)

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

CONTENT_DIR="${1:-./video-content}"
MINIO_ENDPOINT="${2:-http://localhost:9000}"
MINIO_ACCESS_KEY="${3:-minioadmin}"
MINIO_SECRET_KEY="${4:-minioadmin123}"
BUCKET_NAME="video-segments"

echo -e "${GREEN}Uploading video content to MinIO${NC}"
echo "Content directory: $CONTENT_DIR"
echo "MinIO endpoint: $MINIO_ENDPOINT"
echo ""

# Check if content directory exists
if [ ! -d "$CONTENT_DIR" ]; then
    echo -e "${RED}Error: Content directory not found: $CONTENT_DIR${NC}"
    echo "Please run ./scripts/encode-video.sh first"
    exit 1
fi

# Check if mc (MinIO Client) is available
if ! command -v mc &> /dev/null; then
    echo -e "${YELLOW}MinIO Client (mc) not found. Installing...${NC}"
    
    # Download mc based on OS
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        curl -O https://dl.min.io/client/mc/release/linux-amd64/mc
        chmod +x mc
        sudo mv mc /usr/local/bin/
    elif [[ "$OSTYPE" == "darwin"* ]]; then
        brew install minio/stable/mc
    elif [[ "$OSTYPE" == "msys" ]] || [[ "$OSTYPE" == "win32" ]]; then
        echo -e "${RED}Please download MinIO Client manually from: https://min.io/download${NC}"
        exit 1
    fi
fi

# Configure MinIO alias
echo -e "${YELLOW}Configuring MinIO connection...${NC}"
mc alias set local $MINIO_ENDPOINT $MINIO_ACCESS_KEY $MINIO_SECRET_KEY

# Create bucket if it doesn't exist
echo -e "${YELLOW}Creating bucket: $BUCKET_NAME${NC}"
mc mb local/$BUCKET_NAME --ignore-existing

# Set bucket policy to public (for testing)
echo -e "${YELLOW}Setting bucket policy to public...${NC}"
mc anonymous set download local/$BUCKET_NAME

# Upload content
echo -e "${YELLOW}Uploading 360p content...${NC}"
mc cp --recursive "$CONTENT_DIR/360p/" "local/$BUCKET_NAME/360p/"

echo -e "${YELLOW}Uploading 540p content...${NC}"
mc cp --recursive "$CONTENT_DIR/540p/" "local/$BUCKET_NAME/540p/"

echo -e "${YELLOW}Uploading 720p content...${NC}"
mc cp --recursive "$CONTENT_DIR/720p/" "local/$BUCKET_NAME/720p/"

echo -e "${YELLOW}Uploading 1080p content...${NC}"
mc cp --recursive "$CONTENT_DIR/1080p/" "local/$BUCKET_NAME/1080p/"

# Upload manifest
echo -e "${YELLOW}Uploading manifest...${NC}"
mc cp "$CONTENT_DIR/manifest.json" "local/$BUCKET_NAME/manifest.json"

echo -e "\n${GREEN}========================================${NC}"
echo -e "${GREEN}Upload Complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "Bucket contents:"
mc ls local/$BUCKET_NAME/
echo ""
echo "Manifest URL: $MINIO_ENDPOINT/$BUCKET_NAME/manifest.json"
echo ""
echo -e "${GREEN}You can now start the video player!${NC}"
