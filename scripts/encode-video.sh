#!/bin/bash
# filepath: e:\Personal Projects\video-streaming-player\scripts\encode-video.sh

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Configuration
INPUT_VIDEO="${1:-sample.mp4}"
OUTPUT_DIR="${2:-./video-content}"
SEGMENT_DURATION=4

echo -e "${GREEN}Starting video encoding for adaptive streaming${NC}"
echo "Input: $INPUT_VIDEO"
echo "Output: $OUTPUT_DIR"
echo ""

# Check if FFmpeg is installed
if ! command -v ffmpeg &> /dev/null; then
    echo -e "${RED}Error: FFmpeg is not installed${NC}"
    exit 1
fi

# Check if input file exists
if [ ! -f "$INPUT_VIDEO" ]; then
    echo -e "${RED}Error: Input file not found: $INPUT_VIDEO${NC}"
    exit 1
fi

# Create output directory structure
mkdir -p "$OUTPUT_DIR"/{360p,540p,720p,1080p}

echo -e "${YELLOW}Step 1: Encoding 360p (640x360, 800 kbps, HLS fMP4)${NC}"
ffmpeg -y -i "$INPUT_VIDEO" \
  -c:v libx264 -preset medium -b:v 800k -maxrate 900k -bufsize 1600k \
  -vf "scale=640:360" -profile:v main -level 3.1 -pix_fmt yuv420p -r 30 \
  -g $((SEGMENT_DURATION*30)) -keyint_min $((SEGMENT_DURATION*30)) -sc_threshold 0 \
  -force_key_frames "expr:gte(t,n_forced*$SEGMENT_DURATION)" \
  -c:a aac -b:a 96k -ar 48000 -ac 2 \
  -hls_time $SEGMENT_DURATION -hls_playlist_type vod \
  -hls_segment_type fmp4 -hls_flags independent_segments \
  -hls_fmp4_init_filename init.mp4 \
  -hls_segment_filename "$OUTPUT_DIR/360p/segment_%03d.m4s" \
  "$OUTPUT_DIR/360p/stream.m3u8"

echo -e "${YELLOW}Step 2: Encoding 540p (960x540, 1400 kbps, HLS fMP4)${NC}"
ffmpeg -y -i "$INPUT_VIDEO" \
  -c:v libx264 -preset medium -b:v 1400k -maxrate 1500k -bufsize 2800k \
  -vf "scale=960:540" -profile:v main -level 3.1 -pix_fmt yuv420p -r 30 \
  -g $((SEGMENT_DURATION*30)) -keyint_min $((SEGMENT_DURATION*30)) -sc_threshold 0 \
  -force_key_frames "expr:gte(t,n_forced*$SEGMENT_DURATION)" \
  -c:a aac -b:a 128k -ar 48000 -ac 2 \
  -hls_time $SEGMENT_DURATION -hls_playlist_type vod \
  -hls_segment_type fmp4 -hls_flags independent_segments \
  -hls_fmp4_init_filename init.mp4 \
  -hls_segment_filename "$OUTPUT_DIR/540p/segment_%03d.m4s" \
  "$OUTPUT_DIR/540p/stream.m3u8"

echo -e "${YELLOW}Step 3: Encoding 720p (1280x720, 2500 kbps, HLS fMP4)${NC}"
ffmpeg -y -i "$INPUT_VIDEO" \
  -c:v libx264 -preset medium -b:v 2500k -maxrate 2700k -bufsize 5000k \
  -vf "scale=1280:720" -profile:v main -level 3.1 -pix_fmt yuv420p -r 30 \
  -g $((SEGMENT_DURATION*30)) -keyint_min $((SEGMENT_DURATION*30)) -sc_threshold 0 \
  -force_key_frames "expr:gte(t,n_forced*$SEGMENT_DURATION)" \
  -c:a aac -b:a 128k -ar 48000 -ac 2 \
  -hls_time $SEGMENT_DURATION -hls_playlist_type vod \
  -hls_segment_type fmp4 -hls_flags independent_segments \
  -hls_fmp4_init_filename init.mp4 \
  -hls_segment_filename "$OUTPUT_DIR/720p/segment_%03d.m4s" \
  "$OUTPUT_DIR/720p/stream.m3u8"

echo -e "${YELLOW}Step 4: Encoding 1080p (1920x1080, 5000 kbps, HLS fMP4)${NC}"
ffmpeg -y -i "$INPUT_VIDEO" \
  -c:v libx264 -preset medium -b:v 5000k -maxrate 5500k -bufsize 10000k \
  -vf "scale=1920:1080" -profile:v main -level 3.1 -pix_fmt yuv420p -r 30 \
  -g $((SEGMENT_DURATION*30)) -keyint_min $((SEGMENT_DURATION*30)) -sc_threshold 0 \
  -force_key_frames "expr:gte(t,n_forced*$SEGMENT_DURATION)" \
  -c:a aac -b:a 192k -ar 48000 -ac 2 \
  -hls_time $SEGMENT_DURATION -hls_playlist_type vod \
  -hls_segment_type fmp4 -hls_flags independent_segments \
  -hls_fmp4_init_filename init.mp4 \
  -hls_segment_filename "$OUTPUT_DIR/1080p/segment_%03d.m4s" \
  "$OUTPUT_DIR/1080p/stream.m3u8"

# Function to create init segments
create_init_segment() {
    local quality=$1
    local output_dir="$OUTPUT_DIR/$quality"
    
    echo -e "${YELLOW}Creating init segment for $quality...${NC}"
    
  # Prefer init.mp4 created by HLS fMP4. If missing, try to derive from first segment as fallback.
  if [ -f "$output_dir/init.mp4" ]; then
    echo -e "${GREEN}✓ $quality init.mp4 already present${NC}"
  else
    first_segment=$(ls "$output_dir"/segment_*.m4s 2>/dev/null | head -n 1)
    if [ -n "$first_segment" ]; then
      head -c 8192 "$first_segment" > "$output_dir/init.mp4" || true
      echo -e "${GREEN}✓ $quality init segment derived from first segment${NC}"
    else
      echo -e "${RED}✗ No segments found for $quality to derive init.mp4${NC}"
    fi
  fi
  # Remove any temporary playlists (if any)
  rm -f "$output_dir/playlist.txt" 2>/dev/null || true
}

echo -e "\n${YELLOW}Step 5: Creating init segments${NC}"
create_init_segment "360p"
create_init_segment "540p"
create_init_segment "720p"
create_init_segment "1080p"

# Get video duration
DURATION=$(ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "$INPUT_VIDEO")
DURATION_INT=$(printf "%.0f" "$DURATION")

echo -e "\n${YELLOW}Step 6: Generating manifest${NC}"

# Function to generate segment entries for a quality
generate_segment_entries() {
    local quality=$1
    local output=""
    local segment_num=0
    
    for segment in "$OUTPUT_DIR/$quality"/segment_*.m4s; do
        if [ -f "$segment" ]; then
            segment_name=$(basename "$segment")
            start_time=$((segment_num * SEGMENT_DURATION))
            
            if [ $segment_num -gt 0 ]; then
                output+=",
        "
            fi
            
            output+="{
          \"url\": \"http://localhost:9000/video-segments/$quality/$segment_name\",
          \"duration\": $SEGMENT_DURATION,
          \"startTime\": $start_time
        }"
            
            segment_num=$((segment_num + 1))
        fi
    done
    
    echo "$output"
}

# Create manifest.json
cat > "$OUTPUT_DIR/manifest.json" << EOF
{
  "type": "vod",
  "duration": $DURATION_INT,
  "title": "Sample Video - Adaptive Streaming",
  "description": "Multi-bitrate video for adaptive streaming demonstration",
  "poster": null,
  "representations": [
    {
      "id": "360p",
      "width": 640,
      "height": 360,
      "bitrate": 800000,
      "frameRate": 30,
      "segmentDuration": $SEGMENT_DURATION,
      "mimeType": "video/mp4; codecs=\"avc1.4D401F,mp4a.40.2\"",
      "codecs": "avc1.4D401F,mp4a.40.2",
      "label": "360p",
      "initSegment": "http://localhost:9000/video-segments/360p/init.mp4",
      "segments": [
$(generate_segment_entries "360p")
      ]
    },
    {
      "id": "540p",
      "width": 960,
      "height": 540,
      "bitrate": 1500000,
      "frameRate": 30,
      "segmentDuration": $SEGMENT_DURATION,
      "mimeType": "video/mp4; codecs=\"avc1.4D401F,mp4a.40.2\"",
      "codecs": "avc1.4D401F,mp4a.40.2",
      "label": "540p",
      "initSegment": "http://localhost:9000/video-segments/540p/init.mp4",
      "segments": [
$(generate_segment_entries "540p")
      ]
    },
    {
      "id": "720p",
      "width": 1280,
      "height": 720,
      "bitrate": 2500000,
      "frameRate": 30,
      "segmentDuration": $SEGMENT_DURATION,
      "mimeType": "video/mp4; codecs=\"avc1.4D401F,mp4a.40.2\"",
      "codecs": "avc1.4D401F,mp4a.40.2",
      "label": "720p",
      "initSegment": "http://localhost:9000/video-segments/720p/init.mp4",
      "segments": [
$(generate_segment_entries "720p")
      ]
    },
    {
      "id": "1080p",
      "width": 1920,
      "height": 1080,
      "bitrate": 5000000,
      "frameRate": 30,
      "segmentDuration": $SEGMENT_DURATION,
      "mimeType": "video/mp4; codecs=\"avc1.4D401F,mp4a.40.2\"",
      "codecs": "avc1.4D401F,mp4a.40.2",
      "label": "1080p",
      "initSegment": "http://localhost:9000/video-segments/1080p/init.mp4",
      "segments": [
$(generate_segment_entries "1080p")
      ]
    }
  ]
}
EOF

echo -e "${GREEN}✓ Manifest generated: $OUTPUT_DIR/manifest.json${NC}"

# Print summary
echo -e "\n${GREEN}========================================${NC}"
echo -e "${GREEN}Encoding Complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo "Output directory: $OUTPUT_DIR"
echo ""
echo "Quality levels:"
ls "$OUTPUT_DIR"/360p/segment_*.m4s 2>/dev/null | wc -l | xargs echo "  360p segments:"
ls "$OUTPUT_DIR"/540p/segment_*.m4s 2>/dev/null | wc -l | xargs echo "  540p segments:"
ls "$OUTPUT_DIR"/720p/segment_*.m4s 2>/dev/null | wc -l | xargs echo "  720p segments:"
ls "$OUTPUT_DIR"/1080p/segment_*.m4s 2>/dev/null | wc -l | xargs echo "  1080p segments:"
echo ""
echo -e "${YELLOW}Next steps:${NC}"
echo "1. Upload content to MinIO: ./upload-to-minio.sh"
echo "2. Start the player: docker-compose up -d"
echo "3. Load manifest in UI: http://localhost:9000/video-segments/manifest.json"