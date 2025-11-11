/**
 * PlayerUI - UI Controller for video player
 * Handles all user interactions, control updates, and visual feedback
 */

export class PlayerUI {
    constructor(player) {
        this.player = player;
        
        // Get all UI elements
        this.videoElement = document.getElementById('video-player');
        this.playPauseButton = document.getElementById('play-pause-button');
        this.centerPlayButton = document.getElementById('center-play-button');
        this.progressBar = document.getElementById('progress-bar');
        this.progressPlayed = document.getElementById('progress-played');
        this.progressBuffered = document.getElementById('progress-buffered');
        this.progressHandle = document.getElementById('progress-handle');
        this.timeTooltip = document.getElementById('time-tooltip');
        this.currentTimeDisplay = document.getElementById('current-time');
        this.durationDisplay = document.getElementById('duration');
        this.volumeButton = document.getElementById('volume-button');
        this.volumeSlider = document.getElementById('volume-slider');
        this.qualityButton = document.getElementById('quality-button');
        this.qualityLabel = document.getElementById('quality-label');
        this.qualityMenu = document.getElementById('quality-menu');
        this.speedButton = document.getElementById('speed-button');
        this.speedLabel = document.getElementById('speed-label');
        this.speedMenu = document.getElementById('speed-menu');
        this.fullscreenButton = document.getElementById('fullscreen-button');
        this.settingsButton = document.getElementById('settings-button');
        this.loadingSpinner = document.getElementById('loading-spinner');
        this.bufferingIndicator = document.getElementById('buffering-indicator');
        this.errorMessage = document.getElementById('error-message');
        this.retryButton = document.getElementById('retry-button');
        this.playerContainer = document.querySelector('.player-container');
        this.progressContainer = document.querySelector('.progress-container');
        
        // Analytics UI elements
        this.statQuality = document.getElementById('stat-quality');
        this.statBitrate = document.getElementById('stat-bitrate');
        this.statBuffer = document.getElementById('stat-buffer');
        this.statThroughput = document.getElementById('stat-throughput');
        this.statStartup = document.getElementById('stat-startup');
        this.statRebuffer = document.getElementById('stat-rebuffer');
        this.statSwitches = document.getElementById('stat-switches');
        this.statDropped = document.getElementById('stat-dropped');
        this.toggleAnalytics = document.getElementById('toggle-analytics');
        this.analyticsContent = document.querySelector('.analytics-content');
        
        // Demo controls
        this.manifestUrlInput = document.getElementById('manifest-url');
        this.loadManifestButton = document.getElementById('load-manifest');
        this.useSampleButton = document.getElementById('use-sample');
        
        // UI State
        this.isDraggingProgress = false;
        this.isHoveringProgress = false;
        this.controlsVisible = true;
        this.controlsTimeout = null;
        this.lastMouseMove = Date.now();
        
        // Analytics update interval
        this.analyticsUpdateInterval = null;
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.setupPlayerEventListeners();
        this.startAnalyticsUpdates();
        this.updateVolumeIcon();
        
        console.log('[UI] PlayerUI initialized');
    }

    // ========== Event Listeners Setup ==========

    setupEventListeners() {
        // Play/Pause
        this.playPauseButton.addEventListener('click', () => this.togglePlayPause());
        this.centerPlayButton.addEventListener('click', () => this.togglePlayPause());
        this.videoElement.addEventListener('click', () => this.togglePlayPause());
        
        // Progress bar
        this.progressContainer.addEventListener('mousedown', (e) => this.onProgressMouseDown(e));
        this.progressContainer.addEventListener('mousemove', (e) => this.onProgressMouseMove(e));
        this.progressContainer.addEventListener('mouseleave', () => this.onProgressMouseLeave());
        document.addEventListener('mousemove', (e) => this.onDocumentMouseMove(e));
        document.addEventListener('mouseup', () => this.onDocumentMouseUp());
        
        // Volume
        this.volumeButton.addEventListener('click', () => this.toggleMute());
        this.volumeSlider.addEventListener('input', (e) => this.onVolumeChange(e));
        
        // Quality selector
        this.qualityButton.addEventListener('click', (e) => {
            e.stopPropagation();
            this.qualityMenu.classList.toggle('active');
        });
        
        // Speed selector
        const speedOptions = this.speedMenu.querySelectorAll('.speed-option');
        speedOptions.forEach(option => {
            option.addEventListener('click', () => this.onSpeedChange(option));
        });
        
        // Fullscreen
        this.fullscreenButton.addEventListener('click', () => this.toggleFullscreen());
        document.addEventListener('fullscreenchange', () => this.onFullscreenChange());
        
        // Retry button
        this.retryButton.addEventListener('click', () => this.onRetry());
        
        // Analytics toggle
        this.toggleAnalytics.addEventListener('click', () => this.onToggleAnalytics());
        
        // Demo controls
        this.loadManifestButton.addEventListener('click', () => this.onLoadManifest());
        this.useSampleButton.addEventListener('click', () => this.onUseSample());
        this.manifestUrlInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.onLoadManifest();
        });
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => this.onKeyDown(e));
        
        // Mouse movement for controls auto-hide
        this.playerContainer.addEventListener('mousemove', () => this.onPlayerMouseMove());
        this.playerContainer.addEventListener('mouseleave', () => this.hideControls());
    }

    setupPlayerEventListeners() {
        // Listen to player events
        this.player.on('stateChanged', (data) => this.onPlayerStateChanged(data));
        this.player.on('timeupdate', (time) => this.onTimeUpdate(time));
        this.player.on('progress', () => this.updateBufferedProgress());
        this.player.on('loadedmetadata', () => this.onLoadedMetadata());
        this.player.on('manifestLoaded', (manifest) => this.onManifestLoaded(manifest));
        this.player.on('qualityChanged', (representation) => this.onQualityChanged(representation));
        this.player.on('error', (error) => this.onError(error));
    }

    // ========== Playback Controls ==========

    togglePlayPause() {
        if (this.player.isPaused()) {
            this.player.play();
        } else {
            this.player.pause();
        }
    }

    toggleMute() {
        this.player.setMuted(!this.player.isMuted());
        this.updateVolumeIcon();
    }

    onVolumeChange(e) {
        const volume = e.target.value / 100;
        this.player.setVolume(volume);
        this.updateVolumeIcon();
    }

    onSpeedChange(option) {
        const speed = parseFloat(option.dataset.speed);
        this.player.setPlaybackRate(speed);
        
        // Update UI
        this.speedMenu.querySelectorAll('.speed-option').forEach(opt => {
            opt.classList.remove('selected');
        });
        option.classList.add('selected');
        
        this.speedLabel.textContent = speed === 1 ? '1x' : `${speed}x`;
    }

    toggleFullscreen() {
        if (!document.fullscreenElement) {
            this.playerContainer.requestFullscreen().catch(err => {
                console.error('[UI] Error attempting to enable fullscreen:', err);
            });
        } else {
            document.exitFullscreen();
        }
    }

    // ========== Progress Bar Handling ==========

    onProgressMouseDown(e) {
        this.isDraggingProgress = true;
        this.seek(e);
    }

    onProgressMouseMove(e) {
        if (!this.progressContainer.contains(e.target)) return;
        
        this.isHoveringProgress = true;
        const rect = this.progressBar.getBoundingClientRect();
        const pos = (e.clientX - rect.left) / rect.width;
        const time = pos * this.player.getDuration();
        
        // Update tooltip
        this.timeTooltip.textContent = this.formatTime(time);
        this.timeTooltip.style.left = `${e.clientX - rect.left}px`;
        
        if (this.isDraggingProgress) {
            this.seek(e);
        }
    }

    onProgressMouseLeave() {
        this.isHoveringProgress = false;
    }

    onDocumentMouseMove(e) {
        if (this.isDraggingProgress) {
            this.seek(e);
        }
    }

    onDocumentMouseUp() {
        this.isDraggingProgress = false;
    }

    seek(e) {
        const rect = this.progressBar.getBoundingClientRect();
        const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const time = pos * this.player.getDuration();
        this.player.seek(time);
    }

    // ========== Player Event Handlers ==========

    onPlayerStateChanged({ oldState, newState }) {
        console.log('[UI] Player state changed:', oldState, '->', newState);
        
        // Update UI based on state
        switch (newState) {
            case 'LOADING':
                this.showLoading();
                break;
            case 'READY':
                this.hideLoading();
                break;
            case 'PLAYING':
                this.hideLoading();
                this.hideBuffering();
                this.updatePlayPauseButton(false);
                this.hideCenterPlayButton();
                break;
            case 'PAUSED':
                this.updatePlayPauseButton(true);
                this.showCenterPlayButton();
                break;
            case 'BUFFERING':
                this.showBuffering();
                break;
            case 'ERROR':
                this.hideLoading();
                this.hideBuffering();
                break;
        }
    }

    onTimeUpdate(time) {
        if (!this.isDraggingProgress) {
            this.updateProgress();
        }
        this.updateTimeDisplay();
    }

    onLoadedMetadata() {
        this.updateTimeDisplay();
    }

    onManifestLoaded(manifest) {
        console.log('[UI] Manifest loaded:', manifest);
        this.updateQualityMenu(manifest.representations);
    }

    onQualityChanged(representation) {
        console.log('[UI] Quality changed:', representation);
        this.updateQualityLabel(representation);
    }

    onError(error) {
        console.error('[UI] Player error:', error);
        this.showError(error.message);
    }

    // ========== UI Update Methods ==========

    updatePlayPauseButton(paused) {
        const playIcon = this.playPauseButton.querySelector('.play-icon');
        const pauseIcon = this.playPauseButton.querySelector('.pause-icon');
        
        if (paused) {
            playIcon.classList.remove('hidden');
            pauseIcon.classList.add('hidden');
        } else {
            playIcon.classList.add('hidden');
            pauseIcon.classList.remove('hidden');
        }
    }

    updateProgress() {
        const currentTime = this.player.getCurrentTime();
        const duration = this.player.getDuration();
        
        if (duration > 0) {
            const percent = (currentTime / duration) * 100;
            this.progressPlayed.style.width = `${percent}%`;
            this.progressHandle.style.left = `${percent}%`;
        }
    }

    updateBufferedProgress() {
        const video = this.player.video;
        const duration = this.player.getDuration();
        
        if (video.buffered.length > 0 && duration > 0) {
            const buffered = video.buffered.end(video.buffered.length - 1);
            const percent = (buffered / duration) * 100;
            this.progressBuffered.style.width = `${percent}%`;
        }
    }

    updateTimeDisplay() {
        const currentTime = this.player.getCurrentTime();
        const duration = this.player.getDuration();
        
        this.currentTimeDisplay.textContent = this.formatTime(currentTime);
        this.durationDisplay.textContent = this.formatTime(duration);
    }

    updateVolumeIcon() {
        const highIcon = this.volumeButton.querySelector('.volume-high-icon');
        const muteIcon = this.volumeButton.querySelector('.volume-mute-icon');
        
        if (this.player.isMuted() || this.player.getVolume() === 0) {
            highIcon.classList.add('hidden');
            muteIcon.classList.remove('hidden');
        } else {
            highIcon.classList.remove('hidden');
            muteIcon.classList.add('hidden');
        }
    }

    updateQualityMenu(representations) {
        // Clear existing options (except Auto)
        const autoOption = this.qualityMenu.querySelector('[data-quality="auto"]');
        this.qualityMenu.innerHTML = '';
        this.qualityMenu.appendChild(autoOption);
        
        // Add representation options
        representations.forEach(rep => {
            const option = document.createElement('div');
            option.className = 'quality-option';
            option.dataset.quality = rep.id;
            option.innerHTML = `
                <span>${rep.height}p (${Math.round(rep.bitrate / 1000)} kbps)</span>
                <span class="checkmark">✓</span>
            `;
            option.addEventListener('click', () => this.onQualitySelect(rep));
            this.qualityMenu.appendChild(option);
        });
    }

    onQualitySelect(representation) {
        // TODO: Implement manual quality selection
        // This would disable ABR and lock to the selected quality
        console.log('[UI] Quality selected:', representation);
        
        // Update selected indicator
        this.qualityMenu.querySelectorAll('.quality-option').forEach(opt => {
            opt.classList.remove('selected');
        });
        event.currentTarget.classList.add('selected');
        
        this.updateQualityLabel(representation);
    }

    updateQualityLabel(representation) {
        if (representation) {
            this.qualityLabel.textContent = `${representation.height}p`;
        }
    }

    onFullscreenChange() {
        const fullscreenIcon = this.fullscreenButton.querySelector('.fullscreen-icon');
        const exitIcon = this.fullscreenButton.querySelector('.fullscreen-exit-icon');
        
        if (document.fullscreenElement) {
            fullscreenIcon.classList.add('hidden');
            exitIcon.classList.remove('hidden');
        } else {
            fullscreenIcon.classList.remove('hidden');
            exitIcon.classList.add('hidden');
        }
    }

    // ========== Visual Feedback ==========

    showLoading() {
        this.loadingSpinner.classList.add('active');
    }

    hideLoading() {
        this.loadingSpinner.classList.remove('active');
    }

    showBuffering() {
        this.bufferingIndicator.classList.add('active');
    }

    hideBuffering() {
        this.bufferingIndicator.classList.remove('active');
    }

    showCenterPlayButton() {
        this.centerPlayButton.classList.remove('hidden');
    }

    hideCenterPlayButton() {
        this.centerPlayButton.classList.add('hidden');
    }

    showError(message) {
        document.getElementById('error-description').textContent = message;
        this.errorMessage.classList.add('active');
    }

    hideError() {
        this.errorMessage.classList.remove('active');
    }

    onRetry() {
        this.hideError();
        // TODO: Implement retry logic
        console.log('[UI] Retry requested');
    }

    // ========== Controls Auto-hide ==========

    onPlayerMouseMove() {
        this.showControls();
        this.lastMouseMove = Date.now();
        
        // Auto-hide after 3 seconds of inactivity during playback
        clearTimeout(this.controlsTimeout);
        if (!this.player.isPaused()) {
            this.controlsTimeout = setTimeout(() => {
                if (Date.now() - this.lastMouseMove >= 3000) {
                    this.hideControls();
                }
            }, 3000);
        }
    }

    showControls() {
        this.playerContainer.style.cursor = 'default';
        const controls = this.playerContainer.querySelector('.controls-wrapper');
        if (controls) {
            controls.style.opacity = '1';
            controls.style.pointerEvents = 'auto';
        }
    }

    hideControls() {
        if (this.player.isPaused() || this.isDraggingProgress) return;
        
        this.playerContainer.style.cursor = 'none';
        const controls = this.playerContainer.querySelector('.controls-wrapper');
        if (controls) {
            controls.style.opacity = '0';
            controls.style.pointerEvents = 'none';
        }
    }

    // ========== Keyboard Shortcuts ==========

    onKeyDown(e) {
        // Don't handle if typing in input
        if (e.target.tagName === 'INPUT') return;
        
        switch (e.key) {
            case ' ':
            case 'k':
                e.preventDefault();
                this.togglePlayPause();
                break;
            case 'ArrowLeft':
                e.preventDefault();
                this.player.seek(this.player.getCurrentTime() - 5);
                break;
            case 'ArrowRight':
                e.preventDefault();
                this.player.seek(this.player.getCurrentTime() + 5);
                break;
            case 'ArrowUp':
                e.preventDefault();
                this.player.setVolume(Math.min(1, this.player.getVolume() + 0.1));
                this.volumeSlider.value = this.player.getVolume() * 100;
                break;
            case 'ArrowDown':
                e.preventDefault();
                this.player.setVolume(Math.max(0, this.player.getVolume() - 0.1));
                this.volumeSlider.value = this.player.getVolume() * 100;
                break;
            case 'm':
                e.preventDefault();
                this.toggleMute();
                break;
            case 'f':
                e.preventDefault();
                this.toggleFullscreen();
                break;
            case '0':
            case 'Home':
                e.preventDefault();
                this.player.seek(0);
                break;
            case 'End':
                e.preventDefault();
                this.player.seek(this.player.getDuration());
                break;
        }
    }

    // ========== Analytics Updates ==========

    startAnalyticsUpdates() {
        this.analyticsUpdateInterval = setInterval(() => {
            this.updateAnalyticsDisplay();
        }, 1000);
    }

    updateAnalyticsDisplay() {
        const metrics = this.player.getAnalytics();
        const rep = this.player.getCurrentRepresentation();
        
        // Update analytics cards
        if (rep) {
            this.statQuality.textContent = `${rep.width}x${rep.height}`;
            this.statBitrate.textContent = `${Math.round(rep.bitrate / 1000)} kbps`;
        }
        
        const buffered = this.player.getBufferedSeconds();
        this.statBuffer.textContent = `${buffered.toFixed(1)} s`;
        
        if (this.player.estimatedThroughput) {
            const mbps = (this.player.estimatedThroughput / 1000000).toFixed(2);
            this.statThroughput.textContent = `${mbps} Mbps`;
        }
        
        if (metrics.startupTime !== null) {
            this.statStartup.textContent = `${Math.round(metrics.startupTime)} ms`;
        }
        
        this.statRebuffer.textContent = metrics.rebufferCount;
        this.statSwitches.textContent = metrics.qualitySwitches;
        
        // Get dropped frames from video
        const quality = this.videoElement.getVideoPlaybackQuality?.();
        if (quality) {
            this.statDropped.textContent = quality.droppedVideoFrames;
        }
    }

    onToggleAnalytics() {
        this.analyticsContent.classList.toggle('hidden');
        this.toggleAnalytics.textContent = this.analyticsContent.classList.contains('hidden') ? 'Show' : 'Hide';
    }

    // ========== Demo Controls ==========

    onLoadManifest() {
        const url = this.manifestUrlInput.value.trim();
        if (url) {
            console.log('[UI] Loading manifest:', url);
            this.player.loadManifest(url);
        }
    }

    onUseSample() {
        // Create a sample manifest for testing
        const sampleManifest = {
            type: 'vod',
            duration: 120,
            representations: [
                {
                    id: 'low',
                    width: 640,
                    height: 360,
                    bitrate: 800000,
                    mimeType: 'video/mp4; codecs="avc1.42E01E,mp4a.40.2"'
                },
                {
                    id: 'medium',
                    width: 1280,
                    height: 720,
                    bitrate: 2000000,
                    mimeType: 'video/mp4; codecs="avc1.42E01E,mp4a.40.2"'
                },
                {
                    id: 'high',
                    width: 1920,
                    height: 1080,
                    bitrate: 5000000,
                    mimeType: 'video/mp4; codecs="avc1.42E01E,mp4a.40.2"'
                }
            ]
        };
        
        console.log('[UI] Using sample manifest');
        this.manifestUrlInput.value = 'Sample Manifest (Built-in)';
        
        // For now, just log it - actual loading would require segment URLs
        console.log('[UI] Sample manifest:', sampleManifest);
        alert('Sample manifest loaded. In production, this would start playback with actual video segments.');
    }

    // ========== Utility Methods ==========

    formatTime(seconds) {
        if (!isFinite(seconds)) return '00:00';
        
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = Math.floor(seconds % 60);
        
        if (h > 0) {
            return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
        }
        return `${m}:${s.toString().padStart(2, '0')}`;
    }

    // ========== Cleanup ==========

    destroy() {
        if (this.analyticsUpdateInterval) {
            clearInterval(this.analyticsUpdateInterval);
        }
        if (this.controlsTimeout) {
            clearTimeout(this.controlsTimeout);
        }
        console.log('[UI] PlayerUI destroyed');
    }
}
