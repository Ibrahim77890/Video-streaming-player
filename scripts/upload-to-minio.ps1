# Upload encoded video content to MinIO (S3-compatible storage)
# PowerShell version

$CONTENT_DIR = if ($args[0]) { $args[0] } else { ".\video-content" }
$MINIO_ENDPOINT = if ($args[1]) { $args[1] } else { "http://localhost:9000" }
$MINIO_ACCESS_KEY = if ($args[2]) { $args[2] } else { "minioadmin" }
$MINIO_SECRET_KEY = if ($args[3]) { $args[3] } else { "minioadmin123" }
$BUCKET_NAME = "video-segments"

Write-Host "Uploading video content to MinIO" -ForegroundColor Green
Write-Host "Content directory: $CONTENT_DIR"
Write-Host "MinIO endpoint: $MINIO_ENDPOINT"
Write-Host ""

# Check if content directory exists
if (-not (Test-Path $CONTENT_DIR)) {
    Write-Host "Error: Content directory not found: $CONTENT_DIR" -ForegroundColor Red
    Write-Host "Please run .\encode-video.sh first"
    exit 1
}

# Check if mc (MinIO Client) is available
if (-not (Get-Command mc -ErrorAction SilentlyContinue)) {
    Write-Host "MinIO Client (mc) not found." -ForegroundColor Yellow
    Write-Host "Please install MinIO Client from: https://min.io/download" -ForegroundColor Red
    Write-Host "Or use Chocolatey: choco install minio-client" -ForegroundColor Yellow
    exit 1
}

# Configure MinIO alias
Write-Host "Configuring MinIO connection..." -ForegroundColor Yellow
mc alias set local $MINIO_ENDPOINT $MINIO_ACCESS_KEY $MINIO_SECRET_KEY

# Create bucket if it doesn't exist
Write-Host "Creating bucket: $BUCKET_NAME" -ForegroundColor Yellow
mc mb local/$BUCKET_NAME --ignore-existing

# Set bucket policy to public (for testing)
Write-Host "Setting bucket policy to public..." -ForegroundColor Yellow
mc anonymous set download local/$BUCKET_NAME

# Upload content
Write-Host "Uploading 360p content..." -ForegroundColor Yellow
mc cp --recursive "$CONTENT_DIR\360p\" "local/$BUCKET_NAME/360p/"

Write-Host "Uploading 540p content..." -ForegroundColor Yellow
mc cp --recursive "$CONTENT_DIR\540p\" "local/$BUCKET_NAME/540p/"

Write-Host "Uploading 720p content..." -ForegroundColor Yellow
mc cp --recursive "$CONTENT_DIR\720p\" "local/$BUCKET_NAME/720p/"

Write-Host "Uploading 1080p content..." -ForegroundColor Yellow
mc cp --recursive "$CONTENT_DIR\1080p\" "local/$BUCKET_NAME/1080p/"

# Upload manifest
Write-Host "Uploading manifest..." -ForegroundColor Yellow
mc cp "$CONTENT_DIR\manifest.json" "local/$BUCKET_NAME/manifest.json"

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "Upload Complete!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "Bucket contents:"
mc ls local/$BUCKET_NAME/
Write-Host ""
Write-Host "Manifest URL: $MINIO_ENDPOINT/$BUCKET_NAME/manifest.json"
Write-Host ""
Write-Host "You can now start the video player!" -ForegroundColor Green
