# 🎬 Adaptive Video Streaming Player

A production-quality video streaming player built with **vanilla JavaScript**. Features adaptive bitrate streaming (ABR), MediaSource Extensions (MSE), and real-time analytics for local testing with Docker and MinIO.

![License](https://img.shields.io/badge/license-MIT-blue)
![JavaScript](https://img.shields.io/badge/javascript-ES6+-green)

## ✨ Features

- **MediaSource Extensions (MSE)** for adaptive streaming
- **Hybrid ABR Algorithm** (throughput + buffer-based switching)
- **Multi-quality support** (360p, 540p, 720p, 1080p)
- **Custom video controls** with keyboard shortcuts
- **Real-time analytics dashboard** (QoE scoring, metrics)
- **Docker Compose setup** with MinIO S3 simulation

---

## 🚀 Quick Start

1. **Clone and setup**:
```bash
git clone <repository-url>
cd video-streaming-player
```

2. **Start infrastructure**:
```bash
docker-compose up -d
```

3. **Encode test video**:
```bash
# Place your source video in the project root as input.mp4
chmod +x scripts/encode-video.sh
./scripts/encode-video.sh
```

4. **Upload to MinIO**:
```bash
# Upload encoded segments to MinIO (localhost:9001)
# Use access key: minioadmin, secret key: minioadmin
```

5. **Test the player**:
```bash
# Open public/index.html in browser
# Player will fetch segments from MinIO via Nginx proxy
```

---

## 🔧 Technology Stack

- **Frontend**: Vanilla JavaScript ES6+, MediaSource Extensions API
- **Video**: H.264/AVC + AAC-LC in fragmented MP4 containers
- **Streaming**: HLS-style fMP4 segments with MSE integration
- **Storage**: MinIO (S3-compatible) for local development
- **Encoding**: FFmpeg with HLS fMP4 muxer
- **Infrastructure**: Docker Compose (MinIO + Nginx)
```

---

## 🚀 Getting Started

### Prerequisites
- Modern web browser (Chrome 23+, Firefox 42+, Safari 11+, Edge 13+)
- Local web server (for development)

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/yourusername/video-streaming-player.git
   cd video-streaming-player
   ```

2. **Start a local server:**
   
   **Option A - Python:**
   ```bash
   # Python 3
   python -m http.server 8000
   ```
   
   **Option B - Node.js:**
   ```bash
   npx http-server -p 8000
   ```
   
   **Option C - VS Code:**
   - Install "Live Server" extension
   - Right-click `index.html` → "Open with Live Server"

3. **Open in browser:**
   ```
   http://localhost:8000/public/index.html
   ```

---

## 📖 Usage

### Basic Usage

```javascript
// Initialize player
const videoElement = document.getElementById('video-player');
const player = new VideoPlayer(videoElement);
const ui = new PlayerUI(player);

// Load a manifest
player.loadManifest('test-manifests/sample-manifest.json');

// Control playback
player.play();
player.pause();
player.seek(30); // Seek to 30 seconds
player.setVolume(0.5); // 50% volume
```

### Manifest Format

The player accepts JSON manifests in this format:

```json
{
  "type": "vod",
  "duration": 120,
  "representations": [
    {
      "id": "720p",
      "width": 1280,
      "height": 720,
      "bitrate": 2500000,
      "mimeType": "video/mp4; codecs=\"avc1.42E01E,mp4a.40.2\"",
      "initSegment": "path/to/init.mp4",
      "segments": [
        {
          "url": "path/to/segment1.m4s",
          "duration": 4.0,
          "startTime": 0
        }
      ]
    }
  ]
}
```

## 🧠 Adaptive Bitrate Algorithm

### Hybrid ABR Strategy

The player implements a **hybrid adaptive bitrate algorithm** combining:

1. **Throughput-based selection**
   - Measures download speed for each segment
   - Estimates bandwidth using Exponential Moving Average (EMA)
   - Selects highest quality that fits within `throughput × safety_factor`

2. **Buffer-based adjustment**
   - Monitors buffer occupancy (seconds of video buffered)
   - Forces lower quality when buffer < 5s (prevent rebuffering)
   - Allows higher quality when buffer > 30s (maximize quality)

3. **Hysteresis**
   - Prevents frequent quality oscillations
   - Enforces minimum time between switches (2 seconds)
   - Only switches up if new quality is sustainable


## 🐳 Docker Setup

The `docker-compose.yml` provides:
- **MinIO** (ports 9000/9001): S3-compatible object storage
- **Nginx** (port 8080): Proxy for CORS and static serving

### Services

```yaml
# MinIO S3 simulation
minio:
  ports: "9000:9000", "9001:9001"
  
# Nginx proxy  
nginx:
  port: "8080:80"
```

### MinIO Configuration
- **Console**: http://localhost:9001
- **API**: http://localhost:9000
- **Credentials**: minioadmin / minioadmin
- **Bucket**: Create `videos` bucket for segments

---

## 📹 Video Encoding

The encoding script creates MSE-compatible segments:

```bash
./scripts/encode-video.sh [input-file] [output-dir]
```

### Output Structure
```
output/
├── 360p/
│   ├── init.mp4           # Initialization segment
│   ├── segment_001.m4s    # Media segments
│   └── segment_002.m4s
├── 720p/
│   └── ...
└── manifest.json          # Quality metadata
```

### Encoding Details
- **Format**: H.264 Main Profile + AAC-LC
- **Container**: Fragmented MP4 (fMP4)
- **Segments**: 4-second duration with forced keyframes
- **Qualities**: 360p, 540p, 720p, 1080p with appropriate bitrates

---

## 🧪 Testing

### Local Testing Flow
1. Start Docker services: `docker-compose up -d`
2. Encode test video: `./scripts/encode-video.sh input.mp4 output/`
3. Upload segments to MinIO bucket `videos`
4. Open `public/index.html` in browser
5. Load manifest and test quality switching

### Player Features to Test
- **Adaptive switching**: Quality changes based on bandwidth
- **Smooth playback**: No glitches during quality transitions  
- **Buffer management**: Maintains optimal buffer levels
- **Analytics**: Real-time metrics and QoE scoring

---


## 📁 Project Structure

```
video-streaming-player/
├── public/
│   ├── index.html          # Player demo page
│   └── styles.css          # UI styling
├── src/
│   ├── player.js           # Core player + MSE
│   ├── ui.js              # Controls + analytics
│   ├── manifest-parser.js  # JSON manifest handling
│   └── analytics.js        # Metrics collection
├── scripts/
│   └── encode-video.sh     # FFmpeg encoding
├── docker-compose.yml      # Local infrastructure
└── README.md
```

---

## 📊 Analytics Dashboard

The player includes real-time analytics:
- **Bandwidth**: Current/average throughput
- **Buffer Health**: Video/audio buffer levels  
- **Quality Metrics**: Current resolution, switches
- **QoE Score**: Calculated quality of experience
- **Playback Stats**: Stalls, seeks, dropped frames

## 🗂️ Project Structure

```
video-streaming-player/
├── public/
│   ├── index.html           # Main HTML page with player UI
│   └── styles.css           # Complete styling (responsive)
├── src/
│   ├── player.js            # Core playback engine (MSE, ABR, state machine)
│   ├── ui.js                # UI controller (controls, events, display)
│   ├── manifest-parser.js   # Manifest parsing (JSON, HLS, DASH)
│   └── analytics.js         # Metrics tracking and QoE calculation
├── test-manifests/
│   └── sample-manifest.json # Sample test manifest
├── README.md                # This file
└── TODO.md                  # Implementation roadmap
```

---

## 🛠️ Technology Stack

- **HTML5**: `<video>` element, semantic markup
- **CSS3**: Grid, Flexbox, animations, custom properties
- **JavaScript (ES6+)**: Modules, async/await, classes
- **MediaSource Extensions (MSE)**: Dynamic buffer management
- **Web APIs**: Fullscreen, Keyboard Events, Fetch, Performance

**No external libraries or frameworks!** Pure vanilla JavaScript.

---

## 🧪 Testing

### Manual Testing Checklist

- [ ] Load manifest and start playback
- [ ] Quality switches automatically based on network
- [ ] Seeking works at any position
- [ ] Pause/resume maintains state
- [ ] Volume and mute controls work
- [ ] Fullscreen mode works
- [ ] Keyboard shortcuts functional
- [ ] Analytics updates in real-time
- [ ] Mobile responsive layout
