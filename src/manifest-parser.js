/**
 * ManifestParser - Parse video manifests (JSON, HLS, DASH)
 * Converts different manifest formats to a unified internal format
 */

export class ManifestParser {
    constructor() {
        this.supportedFormats = ['json', 'hls', 'dash'];
    }

    /**
     * Parse a manifest from URL or string
     * @param {string} source - URL or JSON string
     * @returns {Promise<Object>} Parsed manifest
     */
    async parse(source) {
        console.log('[ManifestParser] Parsing manifest:', source);

        try {
            // Check if it's a URL or JSON string
            let manifestData;
            
            if (this.isUrl(source)) {
                manifestData = await this.fetchManifest(source);
                
                // Detect format from URL or content
                if (source.endsWith('.m3u8')) {
                    return this.parseHLS(manifestData);
                } else if (source.endsWith('.mpd')) {
                    return this.parseDASH(manifestData);
                } else {
                    return this.parseJSON(manifestData);
                }
            } else {
                // Assume it's a JSON string
                manifestData = JSON.parse(source);
                return this.parseJSON(manifestData);
            }
            
        } catch (error) {
            console.error('[ManifestParser] Parse error:', error);
            throw new Error(`Failed to parse manifest: ${error.message}`);
        }
    }

    /**
     * Check if source is a URL
     */
    isUrl(source) {
        try {
            new URL(source);
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Fetch manifest from URL
     */
    async fetchManifest(url) {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
            return response.json();
        }
        return response.text();
    }

    /**
     * Parse custom JSON manifest format
     * Expected format:
     * {
     *   type: 'vod' | 'live',
     *   duration: number (seconds, for VOD),
     *   representations: [
     *     {
     *       id: string,
     *       width: number,
     *       height: number,
     *       bitrate: number (bits per second),
     *       mimeType: string,
     *       codecs: string,
     *       initSegment: string (URL),
     *       segments: [
     *         { url: string, duration: number, startTime: number }
     *       ]
     *     }
     *   ]
     * }
     */
    parseJSON(data) {
        console.log('[ManifestParser] Parsing JSON manifest');

        // Validate required fields
        if (!data.representations || !Array.isArray(data.representations)) {
            throw new Error('Invalid manifest: missing representations array');
        }

        // Sort representations by bitrate (ascending)
        const representations = data.representations
            .map(rep => this.normalizeRepresentation(rep))
            .sort((a, b) => a.bitrate - b.bitrate);

        return {
            type: data.type || 'vod',
            duration: data.duration || 0,
            isLive: data.type === 'live',
            representations: representations,
            metadata: {
                title: data.title || 'Untitled',
                description: data.description || '',
                poster: data.poster || null
            }
        };
    }

    /**
     * Parse HLS manifest (.m3u8)
     * This is a simplified parser - production would need full HLS spec support
     */
    parseHLS(m3u8Text) {
        console.log('[ManifestParser] Parsing HLS manifest');

        // TODO: Implement full HLS parser
        // This is a placeholder that demonstrates the structure
        
        const lines = m3u8Text.split('\n').map(line => line.trim()).filter(Boolean);
        const representations = [];
        let currentRep = null;

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];

            // Parse master playlist variant streams
            if (line.startsWith('#EXT-X-STREAM-INF:')) {
                const attrs = this.parseHLSAttributes(line);
                currentRep = {
                    id: `variant-${representations.length}`,
                    bitrate: parseInt(attrs['BANDWIDTH']) || 0,
                    width: 0,
                    height: 0,
                    mimeType: 'video/mp4; codecs="avc1.42E01E,mp4a.40.2"',
                    segments: []
                };

                // Parse resolution if present
                if (attrs['RESOLUTION']) {
                    const [width, height] = attrs['RESOLUTION'].split('x').map(Number);
                    currentRep.width = width;
                    currentRep.height = height;
                }

                // Next line should be the media playlist URL
                if (i + 1 < lines.length && !lines[i + 1].startsWith('#')) {
                    currentRep.playlistUrl = lines[i + 1];
                    representations.push(currentRep);
                    currentRep = null;
                }
            }
        }

        // If no variants found, might be a media playlist
        if (representations.length === 0) {
            representations.push({
                id: 'default',
                bitrate: 2000000, // Default 2 Mbps
                width: 1280,
                height: 720,
                mimeType: 'video/mp4; codecs="avc1.42E01E,mp4a.40.2"',
                segments: this.parseHLSMediaPlaylist(lines)
            });
        }

        return {
            type: 'vod',
            duration: 0, // Would be calculated from segments
            isLive: false,
            representations: representations.map(rep => this.normalizeRepresentation(rep)),
            metadata: {
                title: 'HLS Stream',
                description: '',
                poster: null
            }
        };
    }

    /**
     * Parse HLS media playlist to extract segments
     */
    parseHLSMediaPlaylist(lines) {
        const segments = [];
        let duration = 0;
        let startTime = 0;

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];

            if (line.startsWith('#EXTINF:')) {
                // Extract segment duration
                const match = line.match(/#EXTINF:([\d.]+)/);
                if (match) {
                    duration = parseFloat(match[1]);
                }
            } else if (!line.startsWith('#')) {
                // This is a segment URL
                segments.push({
                    url: line,
                    duration: duration,
                    startTime: startTime
                });
                startTime += duration;
            }
        }

        return segments;
    }

    /**
     * Parse HLS attribute string
     */
    parseHLSAttributes(line) {
        const attrs = {};
        const attrString = line.split(':')[1];
        const regex = /([A-Z-]+)=("([^"]*)"|([^,]*))/g;
        let match;

        while ((match = regex.exec(attrString)) !== null) {
            const key = match[1];
            const value = match[3] || match[4];
            attrs[key] = value;
        }

        return attrs;
    }

    /**
     * Parse DASH manifest (.mpd)
     * This is a simplified parser - production would need full DASH spec support
     */
    parseDASH(mpdXml) {
        console.log('[ManifestParser] Parsing DASH manifest');

        // TODO: Implement full DASH/MPD parser
        // This would require XML parsing and DASH MPD spec support
        
        // For now, return a placeholder structure
        throw new Error('DASH manifest parsing not yet implemented');

        // Expected implementation would:
        // 1. Parse XML
        // 2. Extract Period, AdaptationSet, Representation elements
        // 3. Build segment template or list
        // 4. Return normalized manifest structure
    }

    /**
     * Normalize representation to internal format
     */
    normalizeRepresentation(rep) {
        return {
            id: rep.id || `rep-${Date.now()}`,
            width: rep.width || 1280,
            height: rep.height || 720,
            bitrate: rep.bitrate || 2000000,
            mimeType: rep.mimeType || 'video/mp4; codecs="avc1.42E01E,mp4a.40.2"',
            codecs: rep.codecs || 'avc1.42E01E,mp4a.40.2',
            initSegment: rep.initSegment || rep.init || null,
            segments: rep.segments || [],
            playlistUrl: rep.playlistUrl || null,
            
            // Computed properties
            bandwidth: rep.bitrate,
            label: rep.label || `${rep.height}p`,
            
            // Additional metadata
            frameRate: rep.frameRate || 30,
            audioChannels: rep.audioChannels || 2,
            audioSampleRate: rep.audioSampleRate || 48000
        };
    }

    /**
     * Create a sample manifest for testing
     */
    static createSampleManifest() {
        return {
            type: 'vod',
            duration: 120,
            representations: [
                {
                    id: 'low',
                    width: 640,
                    height: 360,
                    bitrate: 800000,
                    mimeType: 'video/mp4; codecs="avc1.42E01E,mp4a.40.2"',
                    segments: []
                },
                {
                    id: 'medium',
                    width: 1280,
                    height: 720,
                    bitrate: 2000000,
                    mimeType: 'video/mp4; codecs="avc1.42E01E,mp4a.40.2"',
                    segments: []
                },
                {
                    id: 'high',
                    width: 1920,
                    height: 1080,
                    bitrate: 5000000,
                    mimeType: 'video/mp4; codecs="avc1.42E01E,mp4a.40.2"',
                    segments: []
                }
            ]
        };
    }

    /**
     * Validate manifest structure
     */
    validateManifest(manifest) {
        const errors = [];

        if (!manifest.type) {
            errors.push('Missing manifest type');
        }

        if (!manifest.representations || manifest.representations.length === 0) {
            errors.push('No representations found');
        }

        manifest.representations?.forEach((rep, index) => {
            if (!rep.id) {
                errors.push(`Representation ${index}: missing id`);
            }
            if (!rep.bitrate || rep.bitrate <= 0) {
                errors.push(`Representation ${index}: invalid bitrate`);
            }
            if (!rep.mimeType) {
                errors.push(`Representation ${index}: missing mimeType`);
            }
        });

        return {
            valid: errors.length === 0,
            errors: errors
        };
    }

    /**
     * Get segment URL for a given representation and index
     */
    getSegmentUrl(representation, segmentIndex) {
        if (representation.segments && representation.segments[segmentIndex]) {
            return representation.segments[segmentIndex].url;
        }

        // If using template-based URL generation
        if (representation.segmentTemplate) {
            return representation.segmentTemplate
                .replace('$Number$', segmentIndex)
                .replace('$RepresentationID$', representation.id);
        }

        return null;
    }

    /**
     * Calculate total segments for a representation
     */
    getTotalSegments(representation, duration) {
        if (representation.segments) {
            return representation.segments.length;
        }

        // Estimate from segment duration
        if (representation.segmentDuration && duration) {
            return Math.ceil(duration / representation.segmentDuration);
        }

        return 0;
    }
}
