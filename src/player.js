/**
 * VideoPlayer - Main playback engine with MSE and ABR logic
 * Handles MediaSource, SourceBuffer, segment fetching, and adaptive bitrate switching
 */

import { ManifestParser } from './manifest-parser.js';
import { Analytics } from './analytics.js';

export class VideoPlayer {
    constructor(videoElement) {
        this.video = videoElement;
        this.manifestParser = new ManifestParser();
        this.analytics = new Analytics();
        
        // MediaSource and SourceBuffer
        this.mediaSource = null;
        this.sourceBuffer = null;
        this.sourceBufferQueue = [];
        this.isSourceBufferUpdating = false;
        
        // Manifest and representations
        this.manifest = null;
        this.representations = [];
        this.currentRepresentation = null;
        this.currentSegmentIndex = 0;
        
        // ABR (Adaptive Bitrate) state
        this.throughputHistory = [];
        this.estimatedThroughput = null;
        this.abrSafetyFactor = 0.8;
        this.switchCooldown = false;
        this.lastSwitchTime = 0;
        this.minSwitchInterval = 2000; // ms
        
        // Buffer management
        this.bufferTarget = 15; // seconds
        this.bufferMin = 5; // seconds
        this.bufferMax = 30; // seconds
        
        // Playback state
        this.state = 'IDLE'; // IDLE, LOADING, READY, PLAYING, PAUSED, BUFFERING, SEEKING, ERROR
        this.isLive = false;
        this.startupTime = null;
        this.seekTarget = null;
        
        // Fetch management
        this.currentFetch = null;
        this.fetchLoop = null;
        this.segmentRetryCount = 0;
        
    // Representation switching
    // When switching qualities, append the new init segment before the next media segment
    this.appendInitOnSwitch = false;
    this.lastInitRepresentationId = null;
        
        // Event handlers
        this.eventHandlers = new Map();
        
        this.init();
    }

    init() {
        this.setupVideoEventListeners();
        console.log('[Player] VideoPlayer initialized');
    }

    setupVideoEventListeners() {
        // Video element events
        this.video.addEventListener('loadedmetadata', () => this.onLoadedMetadata());
        this.video.addEventListener('canplay', () => this.onCanPlay());
        this.video.addEventListener('playing', () => this.onPlaying());
        this.video.addEventListener('pause', () => this.onPause());
        this.video.addEventListener('waiting', () => this.onWaiting());
        this.video.addEventListener('seeking', () => this.onSeeking());
        this.video.addEventListener('seeked', () => this.onSeeked());
        this.video.addEventListener('ended', () => this.onEnded());
        this.video.addEventListener('error', (e) => this.onError(e));
        this.video.addEventListener('timeupdate', () => this.onTimeUpdate());
        this.video.addEventListener('progress', () => this.onProgress());
    }

    /**
     * Load a manifest and initialize playback
     * @param {string} manifestUrl - URL or JSON string of the manifest
     */
    async loadManifest(manifestUrl) {
        try {
            this.setState('LOADING');
            this.startupTime = performance.now();
            
            console.log('[Player] Loading manifest:', manifestUrl);
            
            // Parse manifest
            this.manifest = await this.manifestParser.parse(manifestUrl);
            this.representations = this.manifest.representations;
            this.isLive = this.manifest.type === 'live';
            
            console.log('[Player] Manifest loaded:', this.manifest);
            console.log('[Player] Available representations:', this.representations);
            
            // Choose initial representation (lowest for fast startup)
            this.currentRepresentation = this.representations[0];
            
            // Initialize MediaSource
            await this.initializeMediaSource();
            
            // Emit manifest loaded event
            this.emit('manifestLoaded', this.manifest);
            
        } catch (error) {
            console.error('[Player] Failed to load manifest:', error);
            this.handleError('MANIFEST_LOAD_ERROR', error.message);
        }
    }

    /**
     * Initialize MediaSource and SourceBuffer
     */
    initializeMediaSource() {
        return new Promise((resolve, reject) => {
            if (!window.MediaSource) {
                reject(new Error('MediaSource API not supported'));
                return;
            }

            this.mediaSource = new MediaSource();
            this.video.src = URL.createObjectURL(this.mediaSource);

            this.mediaSource.addEventListener('sourceopen', async () => {
                try {
                    console.log('[Player] MediaSource opened');
                    
                    // Add SourceBuffer
                    const mimeType = this.currentRepresentation.mimeType || 'video/mp4; codecs="avc1.42E01E,mp4a.40.2"';
                    this.sourceBuffer = this.mediaSource.addSourceBuffer(mimeType);
                    
                    this.sourceBuffer.addEventListener('updateend', () => this.onSourceBufferUpdateEnd());
                    this.sourceBuffer.addEventListener('error', (e) => this.onSourceBufferError(e));
                    
                    // Fetch and append initialization segment
                    await this.fetchInitSegment();
                    
                    // Start fetch loop
                    this.startFetchLoop();
                    
                    this.setState('READY');
                    resolve();
                    
                } catch (error) {
                    reject(error);
                }
            });

            this.mediaSource.addEventListener('sourceended', () => {
                console.log('[Player] MediaSource ended');
            });

            this.mediaSource.addEventListener('error', (e) => {
                console.error('[Player] MediaSource error:', e);
                reject(e);
            });
        });
    }

    /**
     * Fetch initialization segment and append to SourceBuffer
     */
    async fetchInitSegment() {
        try {
            const initUrl = this.currentRepresentation.initSegment;
            if (!initUrl) {
                throw new Error('No init segment URL found');
            }

            console.log('[Player] Fetching init segment:', initUrl);
            const startTime = performance.now();
            
            const response = await fetch(initUrl);
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const arrayBuffer = await response.arrayBuffer();
            const downloadTime = performance.now() - startTime;
            
            console.log(`[Player] Init segment downloaded: ${arrayBuffer.byteLength} bytes in ${downloadTime.toFixed(0)}ms`);
            
            // Append init segment to SourceBuffer
            this.appendToSourceBuffer(arrayBuffer);
            
            return true;
        } catch (error) {
            console.error('[Player] Init segment fetch failed:', error);
            this.handleError('INIT_SEGMENT_ERROR', error.message);
            throw error;
        }
    }

    /**
     * Start the segment fetch loop
     */
    startFetchLoop() {
        if (this.fetchLoop) return;
        
        this.fetchLoop = setInterval(() => {
            this.fetchNextSegmentIfNeeded();
            this.trimBuffer(); // Trim old buffer to prevent memory bloat
        }, 500);
    }

    /**
     * Stop the segment fetch loop
     */
    stopFetchLoop() {
        if (this.fetchLoop) {
            clearInterval(this.fetchLoop);
            this.fetchLoop = null;
        }
    }

    /**
     * Check buffer and fetch next segment if needed
     */
    async fetchNextSegmentIfNeeded() {
        // Check if we should fetch more data
        const bufferedSeconds = this.getBufferedSeconds();
        
        if (bufferedSeconds >= this.bufferTarget) {
            return; // Buffer is full enough
        }

        if (this.currentFetch) {
            return; // Already fetching
        }

        // Choose representation via ABR
        this.runABRAlgorithm(bufferedSeconds);
        
        // TODO: Fetch next segment
        await this.fetchNextSegment();
    }

    /**
     * Fetch the next media segment
     */
    async fetchNextSegment() {
        if (this.currentFetch) return;
        
        try {
            // Check if we have segments
            const segments = this.currentRepresentation.segments;
            if (!segments || segments.length === 0) {
                console.log('[Player] No segments available');
                return;
            }

            // Check if we've reached the end
            if (this.currentSegmentIndex >= segments.length) {
                console.log('[Player] Reached end of video, ending stream');
                if (this.mediaSource && this.mediaSource.readyState === 'open') {
                    this.mediaSource.endOfStream();
                }
                return;
            }

            // Get segment URL
            const segment = segments[this.currentSegmentIndex];
            const segmentUrl = segment.url;
            
            console.log(`[Player] Fetching segment ${this.currentSegmentIndex}/${segments.length} from ${this.currentRepresentation.id}:`, segmentUrl);
            
            // Start timing
            const startTime = performance.now();
            
            // Create AbortController for this fetch
            const abortController = new AbortController();
            this.currentFetch = abortController;
            
            // Fetch the segment
            const response = await fetch(segmentUrl, {
                signal: abortController.signal
            });
            
            this.currentFetch = null;
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            // Get the data
            const arrayBuffer = await response.arrayBuffer();
            const downloadTime = performance.now() - startTime;
            
            console.log(`[Player] Segment ${this.currentSegmentIndex} downloaded: ${arrayBuffer.byteLength} bytes in ${downloadTime.toFixed(0)}ms`);
            
            // Update throughput estimate
            this.updateThroughput(arrayBuffer.byteLength, downloadTime);
            
            // Update analytics
            this.analytics.updateBitrate(this.currentRepresentation.bitrate);
            this.analytics.trackThroughput(arrayBuffer.byteLength / (downloadTime / 1000));
            
            // Append to SourceBuffer queue
            this.appendToSourceBuffer(arrayBuffer);
            
            // Increment segment index
            this.currentSegmentIndex++;
            
            // Reset retry count on success
            this.segmentRetryCount = 0;
            
        } catch (error) {
            if (error.name === 'AbortError') {
                console.log('[Player] Segment fetch aborted');
                this.currentFetch = null;
                return;
            }
            
            console.error('[Player] Segment fetch failed:', error);
            this.currentFetch = null;
            
            // Retry logic
            if (this.segmentRetryCount < 3) {
                this.segmentRetryCount++;
                console.log(`[Player] Retrying segment fetch (${this.segmentRetryCount}/3)`);
                setTimeout(() => this.fetchNextSegment(), 1000 * this.segmentRetryCount);
            } else {
                // Try fallback to lower quality
                const currentIndex = this.representations.indexOf(this.currentRepresentation);
                if (currentIndex > 0) {
                    console.log('[Player] Falling back to lower quality');
                    this.switchRepresentation(this.representations[currentIndex - 1]);
                    this.segmentRetryCount = 0;
                } else {
                    this.handleError('SEGMENT_FETCH_ERROR', error.message);
                }
            }
        }
    }

    /**
     * Trim old buffer data to prevent memory bloat
     * Keeps buffer around current playback position
     */
    trimBuffer() {
        if (!this.sourceBuffer || this.sourceBuffer.updating) {
            return;
        }

        const currentTime = this.video.currentTime;
        const bufferedRanges = this.video.buffered;
        
        // Define buffer limits
        const BACK_BUFFER_LIMIT = 30; // Keep 30 seconds behind
        const FORWARD_BUFFER_LIMIT = 60; // Keep 60 seconds ahead
        
        for (let i = 0; i < bufferedRanges.length; i++) {
            const start = bufferedRanges.start(i);
            const end = bufferedRanges.end(i);
            
            // Remove old buffer behind current time
            if (end < currentTime - BACK_BUFFER_LIMIT) {
                try {
                    console.log(`[Player] Trimming old buffer: ${start.toFixed(2)}s - ${end.toFixed(2)}s`);
                    this.sourceBuffer.remove(start, end);
                    return; // Only remove one range at a time
                } catch (e) {
                    console.warn('[Player] Failed to trim buffer:', e);
                }
            }
            
            // Remove far-ahead buffer (rare case)
            if (start > currentTime + FORWARD_BUFFER_LIMIT) {
                try {
                    console.log(`[Player] Trimming far-ahead buffer: ${start.toFixed(2)}s - ${end.toFixed(2)}s`);
                    this.sourceBuffer.remove(start, end);
                    return; // Only remove one range at a time
                } catch (e) {
                    console.warn('[Player] Failed to trim buffer:', e);
                }
            }
        }
    }

    /**
     * Adaptive Bitrate algorithm (Hybrid: throughput + buffer-based)
     */
    runABRAlgorithm(bufferedSeconds) {
        // Get estimated throughput (bits per second)
        const throughput = this.estimatedThroughput || 1000000; // Default 1 Mbps
        
        // Calculate safe bitrate (with safety factor)
        const safeBitrate = throughput * this.abrSafetyFactor;
        
        // Find highest quality that fits within safe bitrate
        let chosenRep = this.representations[0];
        for (const rep of this.representations) {
            if (rep.bitrate <= safeBitrate) {
                chosenRep = rep;
            } else {
                break;
            }
        }
        
        // Buffer-based adjustment
        if (bufferedSeconds < this.bufferMin) {
            // Low buffer: force lowest quality
            chosenRep = this.representations[0];
        } else if (bufferedSeconds > this.bufferMax) {
            // High buffer: allow highest quality within throughput
            // (already handled above)
        }
        
        // Apply hysteresis to avoid frequent switching
        if (chosenRep.id !== this.currentRepresentation.id) {
            const now = Date.now();
            if (now - this.lastSwitchTime < this.minSwitchInterval) {
                return; // Too soon to switch
            }
            
            this.switchRepresentation(chosenRep);
        }
    }

    /**
     * Switch to a different representation
     */
    switchRepresentation(newRepresentation) {
        console.log('[Player] Switching quality:', this.currentRepresentation.id, '->', newRepresentation.id);
        
        const oldRep = this.currentRepresentation;
        this.currentRepresentation = newRepresentation;
        this.lastSwitchTime = Date.now();
        
        // Mark that we must append the init segment for the new representation before further media segments
        if (!this.lastInitRepresentationId || this.lastInitRepresentationId !== newRepresentation.id) {
            this.appendInitOnSwitch = true;
        }
        
        // IMPORTANT: When switching quality, we just change the currentRepresentation
        // The next segment will be fetched from the new quality level
        // Since we're using fragmented MP4 with the same init segment structure,
        // the browser can handle switching between qualities without issues
        
        // However, if qualities have different codec profiles, we would need to:
        // 1. Create a new SourceBuffer with the new mimeType
        // 2. Copy over the current playback position
        // 3. Re-fetch init segment for new quality
        // For now, we keep it simple and rely on compatible codecs
        
        // Track quality switch
        this.analytics.trackQualitySwitch(oldRep, newRepresentation);
        this.emit('qualityChanged', newRepresentation);
    }

    /**
     * Update throughput estimate based on segment download
     */
    updateThroughput(bytes, durationMs) {
        const bitsPerSecond = (bytes * 8) / (durationMs / 1000);
        
        // Exponential moving average
        const alpha = 0.2;
        if (this.estimatedThroughput === null) {
            this.estimatedThroughput = bitsPerSecond;
        } else {
            this.estimatedThroughput = alpha * bitsPerSecond + (1 - alpha) * this.estimatedThroughput;
        }
        
        // Keep history
        this.throughputHistory.push({
            timestamp: Date.now(),
            throughput: bitsPerSecond
        });
        
        // Limit history size
        if (this.throughputHistory.length > 20) {
            this.throughputHistory.shift();
        }
        
        this.emit('throughputUpdated', this.estimatedThroughput);
    }

    /**
     * Append data to SourceBuffer (with queueing)
     */
    appendToSourceBuffer(data) {
        this.sourceBufferQueue.push(data);
        this.processSourceBufferQueue();
    }

    /**
     * Process SourceBuffer queue
     */
    processSourceBufferQueue() {
        if (this.isSourceBufferUpdating || this.sourceBufferQueue.length === 0) {
            return;
        }
        
        if (!this.sourceBuffer || this.sourceBuffer.updating) {
            return;
        }
        
        try {
            const data = this.sourceBufferQueue.shift();
            this.isSourceBufferUpdating = true;
            this.sourceBuffer.appendBuffer(data);
        } catch (error) {
            console.error('[Player] Error appending to SourceBuffer:', error);
            this.handleError('SOURCEBUFFER_ERROR', error.message);
        }
    }

    /**
     * Get buffered seconds ahead of current playback position
     */
    getBufferedSeconds() {
        if (!this.video.buffered.length) {
            return 0;
        }
        
        const currentTime = this.video.currentTime;
        for (let i = 0; i < this.video.buffered.length; i++) {
            const start = this.video.buffered.start(i);
            const end = this.video.buffered.end(i);
            
            if (currentTime >= start && currentTime <= end) {
                return end - currentTime;
            }
        }
        
        return 0;
    }

    // ========== Playback Control Methods ==========

    play() {
        if (this.state === 'ERROR') return;
        
        const promise = this.video.play();
        if (promise) {
            promise.catch(error => {
                console.error('[Player] Play failed:', error);
                this.handleError('PLAY_ERROR', error.message);
            });
        }
    }

    pause() {
        this.video.pause();
    }

    seek(time) {
        if (this.state === 'ERROR') return;
        
        // Abort any in-flight fetch
        if (this.currentFetch) {
            this.currentFetch.abort();
            this.currentFetch = null;
        }
        
        // Clear pending buffers
        this.bufferQueue = [];
        
        // Calculate which segment we need for this time
        const targetSegmentIndex = this.calculateSegmentIndex(time);
            // Append init on switch before fetching media segment
            if (this.appendInitOnSwitch) {
                console.log('[Player] Appending init segment for switched representation:', this.currentRepresentation.id);
                const repId = this.currentRepresentation.id;
                fetch(this.currentRepresentation.initSegment)
                    .then(r => {
                        if (!r.ok) throw new Error('HTTP ' + r.status);
                        return r.arrayBuffer();
                    })
                    .then(buf => {
                        this.appendToSourceBuffer(buf);
                        this.lastInitRepresentationId = repId;
                    })
                    .catch(e => console.warn('[Player] Error fetching init after switch:', e))
                    .finally(() => {
                        this.appendInitOnSwitch = false;
                    });
                // Wait until next loop to fetch media so init goes first
                return;
            }

        
        // Remove buffered ranges that are not needed (keep ±30 seconds)
        if (this.sourceBuffer && !this.sourceBuffer.updating) {
            const bufferedRanges = this.video.buffered;
            for (let i = 0; i < bufferedRanges.length; i++) {
                const start = bufferedRanges.start(i);
                const end = bufferedRanges.end(i);
                
                if (end < time - 30 || start > time + 30) {
                    try {
                        this.sourceBuffer.remove(start, end);
                    } catch (e) {
                        console.warn('[Player] Failed to remove buffer range:', e);
                    }
                }
            }
        }
        
        // Update segment index
        this.currentSegmentIndex = targetSegmentIndex;
        
        // Analytics
        this.analytics.trackSeek(this.lastSeekTime || 0, time);
        this.lastSeekTime = time;
        
        this.seekTarget = time;
        this.setState('SEEKING');
        this.video.currentTime = time;
        
        // Restart fetch loop
        this.startFetchLoop();
    }
    
    /**
     * Calculate which segment index corresponds to a given time
     */
    calculateSegmentIndex(time) {
        const segmentDuration = this.currentRepresentation.segmentDuration || 4;
        return Math.floor(time / segmentDuration);
    }

    setVolume(volume) {
        this.video.volume = Math.max(0, Math.min(1, volume));
    }

    setMuted(muted) {
        this.video.muted = muted;
    }

    setPlaybackRate(rate) {
        this.video.playbackRate = rate;
    }

    // ========== Video Event Handlers ==========

    onLoadedMetadata() {
        console.log('[Player] Metadata loaded');
        this.emit('loadedmetadata');
    }

    onCanPlay() {
        console.log('[Player] Can play');
        this.emit('canplay');
    }

    onPlaying() {
        console.log('[Player] Playing');
        this.setState('PLAYING');
        
        if (this.startupTime !== null) {
            const startup = performance.now() - this.startupTime;
            this.analytics.trackStartupTime(startup);
            this.startupTime = null;
        }
    }

    onPause() {
        console.log('[Player] Paused');
        this.setState('PAUSED');
    }

    onWaiting() {
        console.log('[Player] Waiting/Buffering');
        this.setState('BUFFERING');
        this.analytics.trackRebufferStart();
    }

    onSeeking() {
        console.log('[Player] Seeking to', this.video.currentTime);
        this.setState('SEEKING');
    }

    onSeeked() {
        console.log('[Player] Seeked');
        this.seekTarget = null;
        // State will be updated by playing/paused events
    }

    onEnded() {
        console.log('[Player] Ended');
        this.setState('IDLE');
        this.emit('ended');
    }

    onError(e) {
        console.error('[Player] Video error:', e);
        const error = this.video.error;
        if (error) {
            this.handleError('VIDEO_ERROR', `Code: ${error.code}, Message: ${error.message}`);
        }
    }

    onTimeUpdate() {
        this.emit('timeupdate', this.video.currentTime);
        
        // Update analytics
        this.analytics.updatePlaybackTime(this.video.currentTime);
    }

    onProgress() {
        this.emit('progress');
    }

    onSourceBufferUpdateEnd() {
        this.isSourceBufferUpdating = false;
        this.processSourceBufferQueue();
    }

    onSourceBufferError(e) {
        console.error('[Player] SourceBuffer error:', e);
        this.handleError('SOURCEBUFFER_ERROR', 'SourceBuffer encountered an error');
    }

    // ========== State Management ==========

    setState(newState) {
        const oldState = this.state;
        this.state = newState;
        console.log('[Player] State:', oldState, '->', newState);
        this.emit('stateChanged', { oldState, newState });
    }

    // ========== Error Handling ==========

    handleError(errorCode, message) {
        console.error('[Player] Error:', errorCode, message);
        this.setState('ERROR');
        this.stopFetchLoop();
        
        this.analytics.trackError(errorCode, message);
        this.emit('error', { code: errorCode, message });
    }

    // ========== Event Emitter ==========

    on(event, handler) {
        if (!this.eventHandlers.has(event)) {
            this.eventHandlers.set(event, []);
        }
        this.eventHandlers.get(event).push(handler);
    }

    off(event, handler) {
        if (!this.eventHandlers.has(event)) return;
        const handlers = this.eventHandlers.get(event);
        const index = handlers.indexOf(handler);
        if (index > -1) {
            handlers.splice(index, 1);
        }
    }

    emit(event, data) {
        if (!this.eventHandlers.has(event)) return;
        const handlers = this.eventHandlers.get(event);
        handlers.forEach(handler => {
            try {
                handler(data);
            } catch (error) {
                console.error('[Player] Error in event handler:', error);
            }
        });
    }

    // ========== Getters ==========

    getCurrentTime() {
        return this.video.currentTime;
    }

    getDuration() {
        return this.video.duration || 0;
    }

    getVolume() {
        return this.video.volume;
    }

    isMuted() {
        return this.video.muted;
    }

    isPaused() {
        return this.video.paused;
    }

    getState() {
        return this.state;
    }

    getRepresentations() {
        return this.representations;
    }

    getCurrentRepresentation() {
        return this.currentRepresentation;
    }

    getAnalytics() {
        return this.analytics.getMetrics();
    }

    // ========== Cleanup ==========

    destroy() {
        console.log('[Player] Destroying player');
        
        this.stopFetchLoop();
        
        if (this.currentFetch) {
            // TODO: Abort current fetch
        }
        
        if (this.mediaSource && this.mediaSource.readyState === 'open') {
            try {
                this.mediaSource.endOfStream();
            } catch (e) {
                console.error('[Player] Error ending stream:', e);
            }
        }
        
        this.video.src = '';
        this.eventHandlers.clear();
        
        console.log('[Player] Player destroyed');
    }
}
