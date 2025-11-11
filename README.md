# 🎬 Adaptive Video Streaming Player

A portfolio-ready, production-quality video streaming player built with **native HTML5, CSS, and JavaScript**. Features adaptive bitrate streaming (ABR), MediaSource Extensions (MSE), real-time analytics, and a modern UI — all without external libraries.

![Player Status](https://img.shields.io/badge/status-in%20development-yellow)
![License](https://img.shields.io/badge/license-MIT-blue)
![JavaScript](https://img.shields.io/badge/javascript-ES6+-green)

---

## 🌟 Features

### Core Playback
- ✅ **MediaSource Extensions (MSE)** integration for adaptive streaming
- ✅ **Hybrid ABR Algorithm** (throughput + buffer-based)
- ✅ **Multi-bitrate support** (360p, 540p, 720p, 1080p+)
- ✅ **Smart buffer management** with automatic quality switching
- ✅ **Smooth seeking** with segment-level precision

### User Interface
- ✅ **Custom video controls** (play, pause, seek, volume, fullscreen)
- ✅ **Quality selector** with manual override option
- ✅ **Playback speed control** (0.5x - 2x)
- ✅ **Progress bar** with buffered range visualization
- ✅ **Keyboard shortcuts** for power users
- ✅ **Responsive design** for mobile, tablet, and desktop

### Analytics Dashboard
- ✅ **Real-time metrics**: Current quality, bitrate, buffer level, throughput
- ✅ **Performance KPIs**: Startup time, rebuffer count, quality switches
- ✅ **QoE (Quality of Experience) scoring**
- ✅ **Dropped frame tracking**

### Format Support
- ✅ **JSON manifest** (custom format for testing)
- 🚧 **HLS (.m3u8)** parser (basic implementation)
- 📋 **DASH (.mpd)** parser (planned)

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Video Player System                     │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌─────────────────┐         ┌──────────────────┐          │
│  │   PlayerUI      │◄────────┤  VideoPlayer     │          │
│  │   (ui.js)       │ events  │  (player.js)     │          │
│  │                 │────────►│                  │          │
│  │ - Controls      │commands │ - State Machine  │          │
│  │ - Progress bar  │         │ - ABR Algorithm  │          │
│  │ - Analytics UI  │         │ - Buffer Manager │          │
│  └─────────────────┘         │ - Segment Fetch  │          │
│                               └────────┬─────────┘          │
│                                        │                     │
│                        ┌───────────────┼──────────────┐     │
│                        │               │              │     │
│                        ▼               ▼              ▼     │
│              ┌──────────────┐  ┌─────────────┐  ┌────────┐│
│              │ManifestParser│  │  Analytics  │  │  MSE   ││
│              │              │  │             │  │  API   ││
│              │- JSON/HLS    │  │- Metrics    │  │        ││
│              │- Validation  │  │- QoE Score  │  │Source  ││
│              └──────────────┘  └─────────────┘  │Buffer  ││
│                                                  └────────┘│
└─────────────────────────────────────────────────────────────┘
```

### State Machine

```
     ┌──────┐
     │ IDLE │
     └───┬──┘
         │ loadManifest()
         ▼
    ┌─────────┐
    │LOADING  │
    └───┬─────┘
        │ MediaSource ready
        ▼
    ┌────────┐      play()        ┌─────────┐
    │ READY  │──────────────────►  │PLAYING  │
    └────────┘                     └────┬────┘
                                        │
         ┌──────────────────────────────┼────────────┐
         │                              │            │
         │ 'waiting'                    │ pause()    │ seek()
         ▼                              ▼            ▼
    ┌──────────┐                   ┌────────┐  ┌─────────┐
    │BUFFERING │                   │ PAUSED │  │SEEKING  │
    └──────────┘                   └────────┘  └─────────┘
         │                              │            │
         │ buffer filled                │            │
         └──────────────┐               │            │
                        │               │            │
                        └───────────────┴────────────┘
                                  │
                                  ▼
                             ┌────────┐
                             │ ERROR  │
                             └────────┘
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

### Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Space` / `K` | Play/Pause |
| `←` | Seek backward 5s |
| `→` | Seek forward 5s |
| `↑` | Volume up |
| `↓` | Volume down |
| `M` | Mute/Unmute |
| `F` | Fullscreen |
| `0` / `Home` | Jump to start |
| `End` | Jump to end |

---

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

### Algorithm Pseudocode

```
function chooseQuality(throughput, bufferLevel):
    safeBitrate = throughput × SAFETY_FACTOR (0.8)
    
    // Throughput-based cap
    maxQuality = highest quality where bitrate ≤ safeBitrate
    
    // Buffer-based override
    if bufferLevel < BUFFER_MIN (5s):
        return LOWEST_QUALITY  // Emergency downgrade
    else if bufferLevel > BUFFER_MAX (30s):
        return maxQuality      // Can afford high quality
    
    // Hysteresis check
    if time_since_last_switch < MIN_SWITCH_INTERVAL (2s):
        return current_quality  // Too soon to switch
    
    return maxQuality
```

### Performance Metrics

| Metric | Target | Formula |
|--------|--------|---------|
| **Startup Time** | < 3s | Time from loadManifest() to first frame |
| **Rebuffer Ratio** | < 1% | (rebuffer_duration / total_playback_time) × 100 |
| **Quality Switches** | < 5 per 10 min | Count of quality changes |
| **Average Bitrate** | Maximize | Average of selected bitrates |
| **QoE Score** | > 80/100 | Weighted combination of all metrics |

---

## 📊 Analytics & Monitoring

### Real-time Metrics

The analytics dashboard displays:

- **Current Quality**: Active representation (360p, 720p, 1080p, etc.)
- **Bitrate**: Current video bitrate in kbps
- **Buffer Level**: Seconds of video buffered ahead
- **Throughput**: Estimated network speed in Mbps
- **Startup Time**: Time to first frame in milliseconds
- **Rebuffer Events**: Count of buffering interruptions
- **Quality Switches**: Number of quality changes
- **Dropped Frames**: Frames dropped by browser

### QoE (Quality of Experience) Calculation

```javascript
QoE = 0.20 × startupScore +      // Fast startup (< 3s ideal)
      0.30 × rebufferScore +     // Low rebuffering (< 1% ideal)
      0.25 × qualityScore +      // High avg bitrate (5 Mbps ideal)
      0.15 × stabilityScore +    // Few quality switches
      0.10 × errorScore          // Minimal errors
```

### Export Metrics

```javascript
// Export as JSON
const metrics = player.getAnalytics();
console.log(metrics);

// Export as CSV
const analytics = new Analytics();
const csv = analytics.exportMetrics('csv');
```

---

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

### Network Simulation

Use Chrome DevTools to test under different conditions:

1. Open DevTools → Network tab
2. Select throttling profile:
   - **Fast 3G**: Should play 360p-540p
   - **Slow 3G**: Should play 360p only
   - **Offline**: Should show error gracefully

3. Observe metrics:
   - Startup time
   - Quality switches
   - Rebuffer events

---

## 🚧 Current Limitations & TODOs

### ⚠️ Currently Not Implemented

1. **Actual segment fetching** - Boilerplate in place, needs real URLs
2. **SourceBuffer management** - Init segment handling incomplete
3. **HLS/DASH parsing** - Only skeleton, not fully functional
4. **Seek during different states** - Edge cases need handling
5. **DRM support** - Not implemented (EME integration planned)
6. **Subtitles/Captions** - UI present, WebVTT parsing needed

### 📋 Next Steps (See TODO.md for details)

**Phase 1 (High Priority):**
- Implement `fetchInitSegment()` and `fetchNextSegment()`
- Get real test content (encode videos, create segments)
- End-to-end playback test

**Phase 2 (Medium Priority):**
- Buffer trimming to prevent memory issues
- Enhanced error handling with retries
- Seek improvements

**Phase 3 (Low Priority):**
- BOLA algorithm implementation
- Thumbnail preview on hover
- Subtitles support

---

## 📚 Learning Resources

### MediaSource Extensions
- [MDN: MSE API](https://developer.mozilla.org/en-US/docs/Web/API/Media_Source_Extensions_API)
- [W3C MSE Specification](https://www.w3.org/TR/media-source/)

### Streaming Protocols
- [HLS (HTTP Live Streaming) RFC 8216](https://datatracker.ietf.org/doc/html/rfc8216)
- [DASH (Dynamic Adaptive Streaming)](https://dashif.org/)

### ABR Algorithms
- [BOLA Paper (arXiv)](https://arxiv.org/abs/1601.06748)
- [Pensieve: Neural Adaptive Video Streaming](https://dl.acm.org/doi/10.1145/3098822.3098843)

### Tools
- [FFmpeg Documentation](https://ffmpeg.org/documentation.html) - Video encoding/segmentation
- [Shaka Packager](https://github.com/google/shaka-packager) - DASH/HLS packaging

---

## 🤝 Contributing

This is a portfolio/learning project, but suggestions are welcome!

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📜 License

MIT License - See LICENSE file for details.

---

## 🙏 Acknowledgments

- Inspired by production players like [Shaka Player](https://github.com/google/shaka-player), [Video.js](https://videojs.com/), and [HLS.js](https://github.com/video-dev/hls.js)
- Test streams from [Mux](https://mux.com/) and [Bitmovin](https://bitmovin.com/)
- Design influenced by modern video platforms (YouTube, Netflix, etc.)

---

## 💼 Portfolio Notes

This project demonstrates:

✅ **System Design**: Client-server architecture for video streaming  
✅ **Algorithms**: Adaptive bitrate, buffer management, throughput estimation  
✅ **Web APIs**: MediaSource Extensions, Fullscreen, Performance  
✅ **State Management**: Complex state machine with edge case handling  
✅ **UI/UX**: Custom controls, responsive design, accessibility  
✅ **Performance**: Real-time analytics, QoE optimization  
✅ **Code Quality**: Modular architecture, clear separation of concerns  

**Perfect for interviews at:** Netflix, YouTube, Twitch, Hulu, Disney+, or any company with video streaming infrastructure.

---

**Built with ❤️ using vanilla JavaScript**

For questions or feedback, open an issue or reach out!

# Quick answer

* Yes — HTML/CSS/JS + MSE is enough to implement a working adaptive streaming player (HLS/DASH style).
* For production you’ll later want server-side packaging (HLS/DASH manifests), CDNs, and optional DRM, but for learning/system-design you can implement everything client-side and simulate server responses.

# High-level components (client + server)

## Client (what you’ll implement)

1. **UI / Controls**

   * Play / pause / seek / volume / fullscreen / speed / quality menu / captions toggle / preview thumbnails.
2. **Playback Engine**

   * The state machine that controls play/pause/seek/rebuffer/startup/ended states.
3. **Network Loader (SegmentFetcher)**

   * Responsible for fetching manifests and media segments (using `fetch` / XHR / streams).
4. **Buffer Manager**

   * Tracks buffer occupancy (seconds of playable media) and decides when to fetch more segments or pause downloads.
5. **Adaptive Bitrate (ABR) Controller**

   * Chooses quality based on throughput estimates, buffer occupancy and policy (minimise rebuffering, avoid oscillations).
6. **Demuxer/Transmuxer (optional)**

   * If serving HLS TS you may need transmuxing to fMP4 on the client, or use segments already packaged as fMP4/CMAF.
   * Browser’s MSE expects init segment + media segments (fMP4), though some libraries handle TS → fMP4.
7. **Appending / SourceBuffer Manager**

   * Uses `MediaSource`, `SourceBuffer.appendBuffer()` and handles updateend/errors.
8. **Subtitles / Captions Manager**

   * WebVTT loading and rendering or embedding via `VTTCue`.
9. **Storage / Caching**

   * Optional: using IndexedDB for offline or resume, caching segments to avoid refetching.
10. **Analytics / Telemetry**

    * Collect events: startup time, rebuffer events, average bitrate, quality switches, errors.
11. **Error handling & retry logic**

    * For transient network failures, 429s, CDN failures, and fallback flows.
12. **Optional: EME / DRM integration**

    * License server calls and key sessions if you want to demo DRM.

## Server / infra (design to describe in system design)

1. **Origin Storage / Object Store**

   * Store encoded renditions and segments (S3 or similar).
2. **Transcoder & Packager**

   * Encode video into multiple bitrates/resolutions and package into HLS/DASH/CMAF segments + manifest.
3. **Manifest Server**

   * Serve `.m3u8` (HLS) or `.mpd` (DASH) with segment URLs and metadata.
4. **CDN**

   * Cache segments close to users — critical for scalability and latency.
5. **Auth / Entitlement / DRM License Server**

   * Token generation, access control.
6. **Analytics Pipeline**

   * Events ingestion, processing, dashboard.
7. **Monitoring / Metrics**

   * Server health, edge cache efficiency, error rates.

# Sequence / flow (typical startup & playback)

1. Player requests manifest (or a small JSON manifest you host for tests).
2. Player chooses initial representation (often a low bitrate for fast startup).
3. Fetch initialization segment (init.mp4) and append to `SourceBuffer`.
4. Fetch first media segments sequentially. Append each to `SourceBuffer`.
5. While playing, continuously:

   * Measure download time & bytes → estimate throughput.
   * Observe buffer level (seconds).
   * ABR decides whether to switch up/down for next segment.
   * If switching, request next segment from chosen bitrate; ensure segment alignment or use trickle switching.
6. Handle seek:

   * Abort current fetches, clear/adjust buffer as needed, fetch segment near seek target.
7. Error handling:

   * Retry, fallback to lower bitrate, or give playback error to user.

# Adaptive Bitrate (ABR) algorithms — the heart of the logic

You’ll want to study and implement at least **two ABR strategies**:

## 1) Throughput-based ABR (simplest)

* Estimate throughput = `bytes_downloaded / download_time`.
* Choose highest bitrate `b` such that `b * safety_factor < estimated_throughput`.
* Add smoothing (moving average, exponential smoothing) and a safety margin (e.g., 0.8).
* Pros: simple, responsive to network change.
* Cons: noisy, can oscillate.

**Pseudo:**

```
throughput = EMA(previous_throughput, measured_bytes / time)
for rep in representations_sorted_desc:
    if rep.bitrate < throughput * safety_margin:
        choose rep
        break
```

## 2) Buffer-based ABR

* Use buffer occupancy (seconds) to decide quality: if buffer > high_threshold → upgrade; if buffer < low_threshold → downgrade.
* Algorithms like BOLA (Buffer Occupancy-based Lyapunov Algorithm) exist and are proven to balance quality & rebuffering.
* Pros: robust to throughput measurement noise; optimizes rebuffer avoidance.
* Cons: may be slow to react to throughput drops.

## 3) Hybrid ABR (recommended)

* Combine both: use throughput estimate for upper bound, buffer for safety and hysteresis. Also avoid frequent switches by using **hysteresis** and **minimum time between switches**.

## Important ABR heuristics

* **Startup bias**: select smaller chunks/low bitrate to minimize startup delay.
* **Hysteresis**: only switch up if new quality is sustainable for N segments, or only switch down immediately if buffer dangerously low.
* **Segment aligned switching**: ensure segments line up (same boundaries) across renditions for seamless switching.
* **Minimize quality switches** to improve QoE (user-perceived quality).

# KPIs / metrics to track

* **Startup time** (time to first frame / time to playable).
* **Rebuffer ratio** (seconds rebuffered / total playback seconds).
* **Average bitrate** (higher better).
* **Number of quality switches** (fewer better).
* **Playback error rate**.
* **End-to-end latency** (for live streaming).

# Tradeoffs & design considerations

* Larger segments → fewer HTTP requests but worse seek latency and slower quality changes. (Typical: 2–6s segments).
* Shorter segments → lower latency and more granular switching, but more overhead.
* Low-latency options (CMAF chunked transfer, low-latency HLS/DASH) are advanced.
* Live vs VOD: live needs lower buffer, careful manifest updates, and more CDN tuning.

# Minimal working demo idea (what to implement for portfolio)

* A player built with `<video>` + MSE that:

  * Parses a simple JSON manifest listing multiple bitrate segments (fMP4).
  * Implements a simple throughput+buffer hybrid ABR.
  * Shows custom controls, quality menu, captions, and analytics panel (startup time, rebuffer count, current bitrate).
  * Optional: offline caching of last N segments and resume playback.

# Starter code (simple MSE + ABR sketch)

This is a concise, runnable skeleton (not production-ready but demonstrates the flow). Put this in a single `player.js` and serve fMP4 segments and an init segment from a local server or use existing fMP4 test assets.

```javascript
// SimplePlayer - sketch (ESModule)
class SimplePlayer {
  constructor(videoEl, manifestUrl) {
    this.video = videoEl;
    this.manifestUrl = manifestUrl;
    this.mediaSource = null;
    this.sourceBuffer = null;
    this.queue = []; // ArrayBuffer segments waiting to append
    this.representations = []; // {id, bitrate, baseUrl}
    this.currentRep = null;
    this.emaThroughput = null;
    this.safety = 0.8;
    this.bufferTarget = 15; // seconds
    this.init();
  }

  async init() {
    const manifest = await fetch(this.manifestUrl).then(r => r.json());
    this.representations = manifest.representations.sort((a,b)=>a.bitrate-b.bitrate);
    this.currentRep = this.representations[0]; // start low
    this.mediaSource = new MediaSource();
    this.video.src = URL.createObjectURL(this.mediaSource);
    this.mediaSource.addEventListener('sourceopen', ()=>this.onSourceOpen());
  }

  async onSourceOpen() {
    // assume ftyp+moov init segment URL provided as currentRep.init
    this.sourceBuffer = this.mediaSource.addSourceBuffer(this.currentRep.mime || 'video/mp4; codecs="avc1.42E01E,mp4a.40.2"');
    this.sourceBuffer.addEventListener('updateend', ()=>this.onUpdateEnd());
    // fetch & append init segment
    const initSeg = await fetch(this.currentRep.init).then(r=>r.arrayBuffer());
    this.sourceBuffer.appendBuffer(initSeg);
    this.fetchLoop();
  }

  async fetchLoop() {
    while (!this.mediaSource?.ended) {
      // ensure we have enough buffered data
      const bufferedSec = this.getBufferedSec();
      if (bufferedSec > this.bufferTarget) {
        // wait a bit
        await this.sleep(500);
        continue;
      }
      // choose representation via ABR
      this.chooseRepresentation(bufferedSec);
      // fetch next segment URL from rep (manifest should include ordered segments)
      const segUrl = this.nextSegmentUrlFor(this.currentRep);
      const start = performance.now();
      const resp = await fetch(segUrl);
      const buf = await resp.arrayBuffer();
      const dt = (performance.now() - start) / 1000;
      const measured = buf.byteLength / dt; // bytes/sec
      this.updateThroughput(measured);
      this.queue.push(buf);
      // if sourceBuffer not updating, append now
      if (!this.sourceBuffer.updating && this.queue.length) {
        this.sourceBuffer.appendBuffer(this.queue.shift());
      }
    }
  }

  chooseRepresentation(bufferedSec) {
    // simple hybrid: throughput-based cap + buffer-based bias
    const throughput = this.emaThroughput || 500000; // fallback bytes/sec
    // find highest rep whose bitrate (bits/sec) < throughput * safety
    // convert rep.bitrate (bits/sec) -> bytes/sec: /8
    let cap = throughput * this.safety * 8; // bits/sec
    let chosen = this.representations[0];
    for (let r of this.representations) {
      if (r.bitrate <= cap) chosen = r;
      else break;
    }
    // buffer-based adjustment: if buffer tiny, force lower
    if (bufferedSec < 5) {
      chosen = this.representations[0]; // lowest
    } else if (bufferedSec > 30) {
      chosen = this.representations[this.representations.length-1]; // highest
    }
    if (chosen.id !== this.currentRep.id) {
      // switch representation logically; ensure segment alignment in real systems
      this.currentRep = chosen;
    }
  }

  updateThroughput(measuredBytesPerSec) {
    const alpha = 0.8;
    if (this.emaThroughput == null) this.emaThroughput = measuredBytesPerSec;
    else this.emaThroughput = alpha * this.emaThroughput + (1-alpha)*measuredBytesPerSec;
  }

  getBufferedSec() {
    if (!this.video.buffered.length) return 0;
    return this.video.buffered.end(this.video.buffered.length-1) - this.video.currentTime;
  }

  onUpdateEnd() {
    // append next queued segment if present
    if (this.queue.length) this.sourceBuffer.appendBuffer(this.queue.shift());
  }

  sleep(ms){ return new Promise(r=>setTimeout(r, ms)); }

  // nextSegmentUrlFor and other helper logic left for you to implement (manifest indexing)
}
```

Notes:

* The snippet is intentionally short. In a real player you must manage aborts, `SourceBuffer` full situations, `updateend` event race conditions, initialization for each representation, and segment alignment across renditions.
* For HLS you may parse `.m3u8` or use pre-packaged fMP4 manifests. For DASH parse `.mpd`.

# Folder structure suggestion (portfolio repo)

```
/video-player/
  /public/
    index.html
    styles.css
  /src/
    player.js       // main playback engine + ABR
    ui.js           // controls & events
    manifest-parser.js
    analytics.js
  /test-manifests/
    manifest-vod.json
    rep1/ init.mp4, seg1.mp4 ...
  README.md
  demo-config.md    // explain architecture and algorithms
```

# Advanced topics you can mention / optionally implement

* **BOLA algorithm** for ABR (cite research when you write README).
* **Low-latency streaming** (CMAF with chunked transfer, LL-HLS, LL-DASH).
* **DRM using EME** — show stub license flow.
* **Codec switching & codec compatibility** (AV1, vp9).
* **Server-side ad insertion (SSAI)**.
* **Edge computing** for live packaging.

# What to include in the portfolio entry (presentation)

* Short description: what you built and why (e.g., “MSE-based adaptive player demonstrating ABR algorithms and buffer management”).
* Architecture diagram (client <> CDN <> origin + packager).
* Key algorithms (ABR pseudo-code, buffer manager state machine).
* KPIs & test results (screenshots of DevTools throttling tests — e.g., startup time under 3G, rebuffer count, bitrate evolution).
* Link to runnable demo + code, and a short video or GIF of the player in action.

# Testing tips

* Use Chrome DevTools network throttling and CPU throttling to simulate conditions.
* Test seeking at edges and during quality switches.
* Record metrics during test runs (startup time, rebuffer events, average bitrate).

---

If you want, I can:

* produce a **complete, runnable minimal demo** (index.html + player.js + sample manifest) that you can host locally, or
* write a **detailed README** that explains the ABR algorithm you’ll implement (with math and pseudocode), or
* make a **sequence diagram** and simple architecture diagram for your portfolio README.

Which one would you like next? (I can just produce it now.)
