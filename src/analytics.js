/**
 * Analytics - Track and report player performance metrics
 * Collects KPIs for video streaming quality and performance
 */

export class Analytics {
    constructor() {
        this.metrics = {
            // Startup metrics
            startupTime: null,
            timeToFirstFrame: null,
            
            // Buffering metrics
            rebufferCount: 0,
            rebufferDuration: 0,
            lastRebufferStart: null,
            
            // Quality metrics
            qualitySwitches: 0,
            averageBitrate: 0,
            bitrateHistory: [],
            
            // Playback metrics
            totalPlaybackTime: 0,
            lastPlaybackStart: null,
            playbackStartCount: 0,
            
            // Error metrics
            errors: [],
            errorCount: 0,
            
            // Network metrics
            throughputHistory: [],
            averageThroughput: 0,
            
            // Frame metrics
            droppedFrames: 0,
            totalFrames: 0,
            
            // Seek metrics
            seekCount: 0,
            seekLatency: []
        };

        this.sessionStartTime = Date.now();
        this.lastUpdateTime = Date.now();
        
        // Event tracking
        this.events = [];
        this.maxEvents = 1000;
    }

    // ========== Startup Metrics ==========

    trackStartupTime(milliseconds) {
        this.metrics.startupTime = milliseconds;
        this.trackEvent('startup', {
            time: milliseconds,
            timestamp: Date.now()
        });
        console.log(`[Analytics] Startup time: ${milliseconds.toFixed(0)}ms`);
    }

    trackTimeToFirstFrame(milliseconds) {
        this.metrics.timeToFirstFrame = milliseconds;
        this.trackEvent('firstFrame', {
            time: milliseconds
        });
    }

    // ========== Buffering Metrics ==========

    trackRebufferStart() {
        if (this.metrics.lastRebufferStart === null) {
            this.metrics.lastRebufferStart = Date.now();
            this.trackEvent('rebufferStart', {
                timestamp: Date.now(),
                playbackTime: this.metrics.totalPlaybackTime
            });
        }
    }

    trackRebufferEnd() {
        if (this.metrics.lastRebufferStart !== null) {
            const duration = Date.now() - this.metrics.lastRebufferStart;
            this.metrics.rebufferDuration += duration;
            this.metrics.rebufferCount++;
            this.metrics.lastRebufferStart = null;
            
            this.trackEvent('rebufferEnd', {
                duration: duration,
                totalRebuffers: this.metrics.rebufferCount
            });
            
            console.log(`[Analytics] Rebuffer: ${duration}ms (Total: ${this.metrics.rebufferCount})`);
        }
    }

    getRebufferRatio() {
        if (this.metrics.totalPlaybackTime === 0) return 0;
        return this.metrics.rebufferDuration / (this.metrics.totalPlaybackTime * 1000);
    }

    // ========== Quality Metrics ==========

    trackQualitySwitch(fromRepresentation, toRepresentation) {
        this.metrics.qualitySwitches++;
        
        this.trackEvent('qualitySwitch', {
            from: {
                id: fromRepresentation.id,
                bitrate: fromRepresentation.bitrate,
                height: fromRepresentation.height
            },
            to: {
                id: toRepresentation.id,
                bitrate: toRepresentation.bitrate,
                height: toRepresentation.height
            },
            timestamp: Date.now()
        });
        
        console.log(`[Analytics] Quality switch: ${fromRepresentation.height}p -> ${toRepresentation.height}p`);
    }

    updateBitrate(bitrate) {
        this.metrics.bitrateHistory.push({
            bitrate: bitrate,
            timestamp: Date.now()
        });

        // Keep history manageable
        if (this.metrics.bitrateHistory.length > 100) {
            this.metrics.bitrateHistory.shift();
        }

        // Calculate average
        const sum = this.metrics.bitrateHistory.reduce((acc, item) => acc + item.bitrate, 0);
        this.metrics.averageBitrate = sum / this.metrics.bitrateHistory.length;
    }

    getAverageBitrate() {
        return this.metrics.averageBitrate;
    }

    // ========== Playback Metrics ==========

    updatePlaybackTime(currentTime) {
        const now = Date.now();
        const delta = (now - this.lastUpdateTime) / 1000; // Convert to seconds
        
        if (delta < 5) { // Only count if update is within 5 seconds (not a big gap)
            this.metrics.totalPlaybackTime += delta;
        }
        
        this.lastUpdateTime = now;
    }

    trackPlaybackStart() {
        this.metrics.playbackStartCount++;
        this.metrics.lastPlaybackStart = Date.now();
        this.lastUpdateTime = Date.now();
        
        this.trackEvent('playbackStart', {
            count: this.metrics.playbackStartCount
        });
    }

    trackPlaybackPause() {
        this.trackEvent('playbackPause', {
            totalPlaybackTime: this.metrics.totalPlaybackTime
        });
    }

    // ========== Network Metrics ==========

    trackThroughput(bytesPerSecond) {
        this.metrics.throughputHistory.push({
            throughput: bytesPerSecond,
            timestamp: Date.now()
        });

        // Keep last 50 measurements
        if (this.metrics.throughputHistory.length > 50) {
            this.metrics.throughputHistory.shift();
        }

        // Calculate average
        const sum = this.metrics.throughputHistory.reduce((acc, item) => acc + item.throughput, 0);
        this.metrics.averageThroughput = sum / this.metrics.throughputHistory.length;
    }

    getAverageThroughput() {
        return this.metrics.averageThroughput;
    }

    // ========== Frame Metrics ==========

    updateFrameMetrics(videoElement) {
        const quality = videoElement.getVideoPlaybackQuality?.();
        if (quality) {
            this.metrics.droppedFrames = quality.droppedVideoFrames;
            this.metrics.totalFrames = quality.totalVideoFrames;
        }
    }

    getDroppedFrameRatio() {
        if (this.metrics.totalFrames === 0) return 0;
        return this.metrics.droppedFrames / this.metrics.totalFrames;
    }

    // ========== Seek Metrics ==========

    trackSeekStart(fromTime, toTime) {
        this.trackEvent('seekStart', {
            from: fromTime,
            to: toTime,
            timestamp: Date.now()
        });
        this.metrics.seekCount++;
    }

    trackSeekComplete(latency) {
        this.metrics.seekLatency.push(latency);
        
        // Keep last 20 seeks
        if (this.metrics.seekLatency.length > 20) {
            this.metrics.seekLatency.shift();
        }
        
        this.trackEvent('seekComplete', {
            latency: latency
        });
    }

    getAverageSeekLatency() {
        if (this.metrics.seekLatency.length === 0) return 0;
        const sum = this.metrics.seekLatency.reduce((acc, val) => acc + val, 0);
        return sum / this.metrics.seekLatency.length;
    }

    // ========== Error Tracking ==========

    trackError(errorCode, errorMessage) {
        const error = {
            code: errorCode,
            message: errorMessage,
            timestamp: Date.now(),
            sessionTime: Date.now() - this.sessionStartTime
        };

        this.metrics.errors.push(error);
        this.metrics.errorCount++;

        // Keep last 50 errors
        if (this.metrics.errors.length > 50) {
            this.metrics.errors.shift();
        }

        this.trackEvent('error', error);
        
        console.error(`[Analytics] Error tracked: ${errorCode} - ${errorMessage}`);
    }

    getErrorRate() {
        const sessionDuration = (Date.now() - this.sessionStartTime) / 1000 / 60; // minutes
        if (sessionDuration === 0) return 0;
        return this.metrics.errorCount / sessionDuration; // errors per minute
    }

    // ========== Event Tracking ==========

    trackEvent(eventType, data) {
        const event = {
            type: eventType,
            data: data,
            timestamp: Date.now(),
            sessionTime: Date.now() - this.sessionStartTime
        };

        this.events.push(event);

        // Keep event list manageable
        if (this.events.length > this.maxEvents) {
            this.events.shift();
        }
    }

    getEvents(eventType = null, limit = null) {
        let filtered = this.events;
        
        if (eventType) {
            filtered = filtered.filter(e => e.type === eventType);
        }
        
        if (limit) {
            filtered = filtered.slice(-limit);
        }
        
        return filtered;
    }

    // ========== QoE (Quality of Experience) Calculation ==========

    /**
     * Calculate overall QoE score (0-100)
     * Based on multiple factors weighted by importance
     */
    calculateQoE() {
        const weights = {
            startup: 0.20,      // 20% - Fast startup is important
            rebuffer: 0.30,     // 30% - Avoiding rebuffering is critical
            quality: 0.25,      // 25% - Higher quality is better
            stability: 0.15,    // 15% - Fewer switches is better
            errors: 0.10        // 10% - Fewer errors is better
        };

        // Startup score (0-100, lower is better, cap at 5 seconds)
        const startupScore = this.metrics.startupTime 
            ? Math.max(0, 100 - (this.metrics.startupTime / 50)) 
            : 50;

        // Rebuffer score (0-100, lower ratio is better)
        const rebufferRatio = this.getRebufferRatio();
        const rebufferScore = Math.max(0, 100 - (rebufferRatio * 1000));

        // Quality score (0-100, based on average bitrate)
        // Assume 5 Mbps is excellent (100), 0.5 Mbps is poor (0)
        const avgBitrateMbps = this.metrics.averageBitrate / 1000000;
        const qualityScore = Math.min(100, (avgBitrateMbps / 5) * 100);

        // Stability score (0-100, fewer switches is better)
        // Penalize excessive quality switches
        const switchesPer10Min = this.metrics.qualitySwitches / (this.metrics.totalPlaybackTime / 600);
        const stabilityScore = Math.max(0, 100 - (switchesPer10Min * 10));

        // Error score (0-100, fewer errors is better)
        const errorScore = Math.max(0, 100 - (this.metrics.errorCount * 20));

        // Weighted average
        const qoe = 
            weights.startup * startupScore +
            weights.rebuffer * rebufferScore +
            weights.quality * qualityScore +
            weights.stability * stabilityScore +
            weights.errors * errorScore;

        return Math.round(qoe);
    }

    // ========== Reporting ==========

    getMetrics() {
        return {
            ...this.metrics,
            sessionDuration: Date.now() - this.sessionStartTime,
            rebufferRatio: this.getRebufferRatio(),
            averageSeekLatency: this.getAverageSeekLatency(),
            droppedFrameRatio: this.getDroppedFrameRatio(),
            errorRate: this.getErrorRate(),
            qoeScore: this.calculateQoE()
        };
    }

    getSummary() {
        const metrics = this.getMetrics();
        
        return {
            session: {
                duration: Math.round(metrics.sessionDuration / 1000),
                playbackTime: Math.round(metrics.totalPlaybackTime)
            },
            startup: {
                time: metrics.startupTime ? Math.round(metrics.startupTime) : null
            },
            buffering: {
                events: metrics.rebufferCount,
                totalDuration: Math.round(metrics.rebufferDuration),
                ratio: (metrics.rebufferRatio * 100).toFixed(2) + '%'
            },
            quality: {
                switches: metrics.qualitySwitches,
                averageBitrate: Math.round(metrics.averageBitrate / 1000) + ' kbps'
            },
            network: {
                averageThroughput: (metrics.averageThroughput / 1000000).toFixed(2) + ' Mbps'
            },
            errors: {
                count: metrics.errorCount,
                rate: metrics.errorRate.toFixed(2) + ' /min'
            },
            qoe: {
                score: metrics.qoeScore,
                rating: this.getQoERating(metrics.qoeScore)
            }
        };
    }

    getQoERating(score) {
        if (score >= 90) return 'Excellent';
        if (score >= 75) return 'Good';
        if (score >= 60) return 'Fair';
        if (score >= 40) return 'Poor';
        return 'Very Poor';
    }

    /**
     * Export metrics for external analysis
     */
    exportMetrics(format = 'json') {
        const data = {
            session: {
                id: this.sessionId || 'unknown',
                startTime: this.sessionStartTime,
                duration: Date.now() - this.sessionStartTime
            },
            metrics: this.getMetrics(),
            summary: this.getSummary(),
            events: this.events
        };

        if (format === 'json') {
            return JSON.stringify(data, null, 2);
        } else if (format === 'csv') {
            // Simple CSV export of key metrics
            return this.exportToCSV(data.metrics);
        }

        return data;
    }

    exportToCSV(metrics) {
        const headers = ['Metric', 'Value'];
        const rows = [
            ['Startup Time (ms)', metrics.startupTime || 'N/A'],
            ['Rebuffer Count', metrics.rebufferCount],
            ['Rebuffer Duration (ms)', metrics.rebufferDuration],
            ['Rebuffer Ratio', (metrics.rebufferRatio * 100).toFixed(2) + '%'],
            ['Quality Switches', metrics.qualitySwitches],
            ['Average Bitrate (kbps)', Math.round(metrics.averageBitrate / 1000)],
            ['Total Playback Time (s)', Math.round(metrics.totalPlaybackTime)],
            ['Error Count', metrics.errorCount],
            ['QoE Score', metrics.qoeScore]
        ];

        return [
            headers.join(','),
            ...rows.map(row => row.join(','))
        ].join('\n');
    }

    /**
     * Log metrics to console
     */
    logMetrics() {
        console.group('[Analytics] Session Metrics');
        console.table(this.getSummary());
        console.groupEnd();
    }

    /**
     * Reset all metrics (for new session)
     */
    reset() {
        this.metrics = {
            startupTime: null,
            timeToFirstFrame: null,
            rebufferCount: 0,
            rebufferDuration: 0,
            lastRebufferStart: null,
            qualitySwitches: 0,
            averageBitrate: 0,
            bitrateHistory: [],
            totalPlaybackTime: 0,
            lastPlaybackStart: null,
            playbackStartCount: 0,
            errors: [],
            errorCount: 0,
            throughputHistory: [],
            averageThroughput: 0,
            droppedFrames: 0,
            totalFrames: 0,
            seekCount: 0,
            seekLatency: []
        };

        this.sessionStartTime = Date.now();
        this.lastUpdateTime = Date.now();
        this.events = [];
        
        console.log('[Analytics] Metrics reset');
    }
}
