/**
 * Hybrid AudioSystem — plays all 12 CC0 recordings from public/assets/audio/
 * via Web Audio API with seamless looping, zone-based filtering/mixing,
 * stereo panning, dynamics limiting, and non-blocking progressive loading.
 * Keeps lightweight procedural Web Audio cues for events without dedicated
 * audio files (pickup chime, safe gate chime, lamp pop, horror sting) and
 * as instant fallback before MP3 buffers finish decoding.
 */

const AUDIO_BASE = `${(import.meta.env?.BASE_URL || '/').replace(/\/?$/, '/')}assets/audio/`;

// Ordered smallest -> largest so UI/SFX arrive almost instantly
const AUDIO_MANIFEST = [
    { key: 'flashlight_click', path: 'ui/flashlight_click.mp3' },
    { key: 'smartphone_vibration', path: 'ui/smartphone_vibration.mp3' },
    { key: 'low_heartbeat', path: 'horror/low_heartbeat.mp3' },
    { key: 'human_breathing', path: 'horror/human_breathing.mp3' },
    { key: 'motorcycle_passing', path: 'environmental/motorcycle_passing.mp3' },
    { key: 'footsteps_concrete', path: 'footsteps/footsteps_concrete.mp3' },
    { key: 'streetlight_buzz', path: 'environmental/streetlight_buzz.mp3' },
    { key: 'dogs_barking_night', path: 'environmental/dogs_barking_night.mp3' },
    { key: 'distant_conversations', path: 'ambience/distant_conversations.mp3' },
    { key: 'indian_city_night', path: 'ambience/indian_city_night.mp3' },
    { key: 'horror_drone', path: 'horror/horror_drone.mp3' },
    { key: 'distant_traffic_horns', path: 'ambience/distant_traffic_horns.mp3' }
];

// Measured active footstep slices inside footsteps_concrete.mp3 (gain normalized per slice)
const FOOTSTEP_SLICES = [
    { start: 0.00, dur: 0.34, gain: 0.75 },
    { start: 1.00, dur: 0.36, gain: 1.45 },
    { start: 7.46, dur: 0.38, gain: 1.65 },
    { start: 8.26, dur: 0.42, gain: 1.35 },
    { start: 11.20, dur: 0.34, gain: 1.85 },
    { start: 12.22, dur: 0.38, gain: 1.50 },
    { start: 14.95, dur: 0.36, gain: 0.80 },
    { start: 15.75, dur: 0.38, gain: 1.15 },
    { start: 17.95, dur: 0.38, gain: 0.95 },
    { start: 19.35, dur: 0.40, gain: 1.40 }
];

// Measured lub-dub beat windows inside low_heartbeat.mp3 (14.6s)
const HEARTBEAT_BEATS = [
    { start: 0.00, dur: 0.82 },
    { start: 2.50, dur: 0.82 },
    { start: 5.00, dur: 0.82 },
    { start: 7.50, dur: 0.82 },
    { start: 10.00, dur: 0.82 },
    { start: 12.50, dur: 0.82 }
];

// Measured active dog-bark segments inside dogs_barking_night.mp3 (39.7s)
const DOG_BARK_SLICES = [
    { start: 5.75, dur: 2.2 },
    { start: 8.80, dur: 3.1 },
    { start: 12.65, dur: 3.2 },
    { start: 16.80, dur: 3.0 },
    { start: 23.65, dur: 2.6 },
    { start: 28.60, dur: 2.2 }
];

// Module-level caches so assets are fetched and decoded only once across scene restarts
const rawBufferCache = new Map();
let sharedInstance = null;

function pickRandom (arr)
{
    return arr[Math.floor(Math.random() * arr.length)];
}

export class AudioSystem
{
    constructor ()
    {
        this.ctx = null;
        this.masterGain = null;
        this.limiter = null;
        this.muted = false;
        this.volume = 0.75;
        this.tabHidden = false;
        this.started = false;
        this.mode = 'title'; // 'title' | 'game' | 'ending'

        this.buffers = new Map();
        this.loadingStarted = false;
        this.loadingPromises = new Map();

        // Looping Web Audio tracks
        this.loops = {};
        this.droneOsc = null;
        this.droneGain = null;

        // One-shot / cadence timers
        this.footstepTimer = 0;
        this.lastStepIndex = -1;
        this.heartbeatTimer = 0;
        this.heartbeatIndex = 0;
        this.dogTimer = 18 + Math.random() * 14;
        this.distantBikeTimer = 30 + Math.random() * 24;
        this.buzzSuppressTimer = 0;
        this.droneSwell = 0;

        // Visibility ducking listener
        this.onVisibilityChange = () =>
        {
            this.tabHidden = Boolean(document.hidden);
            this.applyMasterGain();
        };
        if (typeof document !== 'undefined')
        {
            document.addEventListener('visibilitychange', this.onVisibilityChange);
        }

        // Start fetching raw MP3 bytes immediately (non-blocking, works before gesture)
        this.prefetchRawBuffers();
    }

    prefetchRawBuffers ()
    {
        if (typeof fetch !== 'function') return;
        for (const item of AUDIO_MANIFEST)
        {
            if (rawBufferCache.has(item.key) || this.loadingPromises.has(item.key)) continue;
            const promise = fetch(`${AUDIO_BASE}${item.path}`)
                .then((res) =>
                {
                    if (!res.ok) throw new Error(`HTTP ${res.status}`);
                    return res.arrayBuffer();
                })
                .then((buf) =>
                {
                    rawBufferCache.set(item.key, buf);
                    if (this.ctx && !this.buffers.has(item.key))
                    {
                        this.decodeAndMount(item.key, buf);
                    }
                    return buf;
                })
                .catch(() => null);
            this.loadingPromises.set(item.key, promise);
        }
    }

    unlock ()
    {
        if (this.started)
        {
            if (this.ctx && this.ctx.state === 'suspended')
            {
                this.ctx.resume().catch(() => {});
            }
            this.decodeCachedBuffers();
            return;
        }

        try
        {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;

            this.ctx = new AudioCtx();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = (this.muted || this.tabHidden) ? 0 : 0.85 * this.volume;

            // Gentle limiter prevents clipping when boosted quiet recordings stack with ambience
            this.limiter = this.ctx.createDynamicsCompressor();
            this.limiter.threshold.value = -12;
            this.limiter.knee.value = 18;
            this.limiter.ratio.value = 4;
            this.limiter.attack.value = 0.008;
            this.limiter.release.value = 0.16;

            this.masterGain.connect(this.limiter);
            this.limiter.connect(this.ctx.destination);

            // Subtle procedural fallback drone (automatically muted once horror_drone.mp3 mounts)
            this.droneOsc = this.ctx.createOscillator();
            this.droneGain = this.ctx.createGain();
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 140;

            this.droneOsc.type = 'sawtooth';
            this.droneOsc.frequency.value = 52;
            this.droneGain.gain.value = 0.025;

            this.droneOsc.connect(filter);
            filter.connect(this.droneGain);
            this.droneGain.connect(this.masterGain);
            this.droneOsc.start();

            this.started = true;
            this.decodeCachedBuffers();
            this.applyModeTargets();
        }
        catch
        {
            // Ignore audio init errors
        }
    }

    decodeCachedBuffers ()
    {
        if (!this.ctx) return;
        for (const item of AUDIO_MANIFEST)
        {
            if (this.buffers.has(item.key)) continue;
            const raw = rawBufferCache.get(item.key);
            if (raw)
            {
                this.decodeAndMount(item.key, raw);
            }
        }
    }

    decodeAndMount (key, arrayBuffer)
    {
        if (!this.ctx || this.buffers.has(key)) return;
        // Clone buffer so decodeAudioData detaching won't invalidate cache
        const copy = arrayBuffer.slice(0);
        this.ctx.decodeAudioData(copy)
            .then((decoded) =>
            {
                if (!this.ctx) return;
                this.buffers.set(key, decoded);
                this.mountLoopIfNeeded(key, decoded);
            })
            .catch(() =>
            {
                // Keep procedural fallback if a file cannot be decoded
            });
    }

    mountLoopIfNeeded (key, buffer)
    {
        if (!this.ctx || this.loops[key]) return;

        const configs = {
            indian_city_night: {
                filterType: 'lowpass',
                freq: 5200,
                startOffset: () => Math.random() * Math.max(0, buffer.duration - 10)
            },
            distant_traffic_horns: {
                // Start past the opening siren woops so ambience settles naturally
                filterType: 'lowpass',
                freq: 1800,
                startOffset: () => Math.min(Math.max(0, buffer.duration - 10), 18 + Math.random() * 90)
            },
            distant_conversations: {
                filterType: 'lowpass',
                freq: 1600,
                startOffset: () => Math.random() * Math.max(0, buffer.duration - 10)
            },
            horror_drone: {
                filterType: 'lowpass',
                freq: 620,
                startOffset: () => Math.random() * Math.max(0, buffer.duration - 10)
            },
            streetlight_buzz: {
                filterType: 'highpass',
                freq: 85,
                startOffset: () => 0
            },
            human_breathing: {
                filterType: 'highpass',
                freq: 120,
                startOffset: () => Math.random() * Math.max(0, buffer.duration - 4)
            }
        };

        const cfg = configs[key];
        if (!cfg) return;

        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = cfg.filterType;
        filter.frequency.value = cfg.freq;

        const gain = this.ctx.createGain();
        gain.gain.value = 0;

        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);

        source.start(0, cfg.startOffset());

        this.loops[key] = { source, filter, gain };

        // Once the real horror drone loop is running, silence the oscillator fallback
        if (key === 'horror_drone' && this.droneGain)
        {
            this.droneGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
        }

        this.applyModeTargets();
    }

    setMode (mode)
    {
        this.mode = mode;
        if (mode !== 'game')
        {
            this.buzzSuppressTimer = 0;
            this.droneSwell = 0;
        }
        this.applyModeTargets();
    }

    applyModeTargets ()
    {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;

        const setLoop = (key, targetGain, targetFreq = null, targetRate = null, tc = 0.5) =>
        {
            const loop = this.loops[key];
            if (!loop) return;
            loop.gain.gain.setTargetAtTime(targetGain, now, tc);
            if (targetFreq !== null)
            {
                loop.filter.frequency.setTargetAtTime(targetFreq, now, tc);
            }
            if (targetRate !== null)
            {
                loop.source.playbackRate.setTargetAtTime(targetRate, now, tc);
            }
        };

        if (this.mode === 'title')
        {
            setLoop('indian_city_night', 0.26, 3600, 1.0, 0.7);
            setLoop('distant_traffic_horns', 0.06, 1300, 1.0, 0.8);
            setLoop('distant_conversations', 0.0, 1400, 1.0, 0.6);
            setLoop('horror_drone', 0.10, 480, 0.96, 0.8);
            setLoop('streetlight_buzz', 0.55, 90, 1.0, 0.9);
            setLoop('human_breathing', 0.0, 120, 1.0, 0.5);
        }
        else if (this.mode === 'ending')
        {
            setLoop('indian_city_night', 0.18, 2800, 1.0, 0.8);
            setLoop('distant_traffic_horns', 0.04, 1100, 1.0, 0.8);
            setLoop('distant_conversations', 0.0, 1400, 1.0, 0.5);
            setLoop('horror_drone', 0.05, 380, 0.94, 0.9);
            setLoop('streetlight_buzz', 0.0, 90, 1.0, 0.5);
            setLoop('human_breathing', 0.0, 120, 1.0, 0.5);
        }
    }

    applyMasterGain ()
    {
        if (!this.masterGain || !this.ctx) return;
        const target = (this.muted || this.tabHidden) ? 0 : 0.85 * this.volume;
        this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
    }

    setMuted (muted)
    {
        this.muted = Boolean(muted);
        this.applyMasterGain();
    }

    setVolume (volume)
    {
        this.volume = Math.max(0, Math.min(1, volume));
        this.applyMasterGain();
    }

    toggleMute ()
    {
        this.setMuted(!this.muted);
        return this.muted;
    }

    update (deltaSec, state = {})
    {
        if (!this.started || !this.ctx || this.ctx.state !== 'running') return;

        const {
            isMoving = false,
            isHurrying = false,
            stress = 0,
            inSafeLight = false,
            nearCrowd = false,
            zoneLabel = 'DIM STREET',
            blackoutActive = false,
            nearestShadowDist = Infinity,
            nearestLamp = null,
            paused = false
        } = state;

        this.mode = 'game';
        const now = this.ctx.currentTime;
        const s = Math.max(0, Math.min(1, stress / 100));
        const shadowProx = nearestShadowDist < 340 ? Math.max(0, 1 - nearestShadowDist / 340) : 0;
        const pauseDuck = paused ? 0.35 : 1.0;

        if (this.buzzSuppressTimer > 0) this.buzzSuppressTimer = Math.max(0, this.buzzSuppressTimer - deltaSec);
        if (this.droneSwell > 0) this.droneSwell = Math.max(0, this.droneSwell - deltaSec * 0.45);

        const isGali = zoneLabel === 'SHORTCUT GALI';
        const isCommercial = zoneLabel === 'COMMERCIAL STREET' || zoneLabel === 'POPULATED BAZAAR';
        const isPark = zoneLabel === 'PARK / SERVICE LANE';
        const isCross = zoneLabel === 'CROSS-STREET';

        // 1. Indian city night ambience bed
        const cityLoop = this.loops.indian_city_night;
        if (cityLoop)
        {
            const baseCity = blackoutActive ? 0.14 : isGali ? 0.18 : isPark ? 0.22 : isCommercial ? 0.32 : 0.30;
            const cityFreq = blackoutActive ? 1800 : isGali ? 2400 : 5200;
            cityLoop.gain.gain.setTargetAtTime(baseCity * pauseDuck, now, 0.45);
            cityLoop.filter.frequency.setTargetAtTime(cityFreq, now, 0.45);
        }

        // 2. Distant traffic & car horns
        const trafficLoop = this.loops.distant_traffic_horns;
        if (trafficLoop)
        {
            const baseTraffic = blackoutActive ? 0.04 : (isGali || isPark) ? 0.05 : isCross ? 0.20 : isCommercial ? 0.11 : 0.18;
            const trafficFreq = (isGali || isPark || blackoutActive) ? 950 : isCross ? 2600 : 2100;
            trafficLoop.gain.gain.setTargetAtTime(baseTraffic * pauseDuck, now, 0.5);
            trafficLoop.filter.frequency.setTargetAtTime(trafficFreq, now, 0.5);
        }

        // 3. Distant indistinct conversations (Commercial Street / crowd walla)
        const crowdLoop = this.loops.distant_conversations;
        if (crowdLoop)
        {
            const baseCrowd = blackoutActive ? 0.0 : nearCrowd ? 0.20 : isCommercial ? 0.10 : 0.0;
            crowdLoop.gain.gain.setTargetAtTime(baseCrowd * pauseDuck, now, 0.4);
            crowdLoop.filter.frequency.setTargetAtTime(nearCrowd ? 2100 : 1400, now, 0.4);
        }

        // 4. Atmospheric horror drone (scales with stress, darkness, shadow, blackout)
        const droneLoop = this.loops.horror_drone;
        if (droneLoop)
        {
            const darknessBoost = (inSafeLight || nearCrowd) ? 0 : 0.08;
            const blackoutBoost = blackoutActive ? 0.14 : 0;
            const targetDrone = Math.min(
                0.48,
                0.04 + s * 0.26 + shadowProx * 0.20 + darknessBoost + blackoutBoost + this.droneSwell * 0.18
            );
            const droneFreq = 360 + s * 1650 + shadowProx * 900 + (blackoutActive ? 420 : 0);
            const droneRate = 0.94 + s * 0.12 + shadowProx * 0.06;
            droneLoop.gain.gain.setTargetAtTime(targetDrone * (paused ? 0.45 : 1), now, 0.35);
            droneLoop.filter.frequency.setTargetAtTime(droneFreq, now, 0.35);
            droneLoop.source.playbackRate.setTargetAtTime(droneRate, now, 0.5);
        }
        else if (this.droneGain && this.droneOsc)
        {
            this.droneGain.gain.setTargetAtTime((0.025 + s * 0.065) * pauseDuck, now, 0.25);
            this.droneOsc.frequency.setTargetAtTime(52 + s * 18, now, 0.25);
        }

        // 5. Proximity streetlight electrical buzz (boosted because raw MP3 peak is 0.031)
        const buzzLoop = this.loops.streetlight_buzz;
        if (buzzLoop)
        {
            let targetBuzz = 0;
            if (!blackoutActive && this.buzzSuppressTimer <= 0 && nearestLamp && nearestLamp.isActive)
            {
                const maxDist = Math.max(140, (nearestLamp.radius || 180) * 1.15);
                if (nearestLamp.distance < maxDist)
                {
                    const falloff = Math.pow(1 - nearestLamp.distance / maxDist, 1.35);
                    const flickerBoost = nearestLamp.isFlicker ? (nearestLamp.flickerOn ? 1.45 : 0.22) : 1.0;
                    const atmBoost = nearestLamp.isAtm ? 1.2 : 1.0;
                    targetBuzz = falloff * 2.1 * flickerBoost * atmBoost;
                }
            }
            buzzLoop.gain.gain.setTargetAtTime(Math.min(3.6, targetBuzz) * pauseDuck, now, 0.08);
        }

        // 6. Nervous human breathing (boosted because raw MP3 peak is 0.010)
        const breathLoop = this.loops.human_breathing;
        if (breathLoop)
        {
            const hurryExertion = (isMoving && isHurrying && !inSafeLight) ? 0.24 : 0;
            const stressDrive = stress >= 38 ? (stress - 38) / 62 : 0;
            const rawBreath = Math.min(1, stressDrive * 0.85 + shadowProx * 0.65 + hurryExertion);
            const targetBreath = rawBreath * (paused ? 2.0 : 8.5);
            const breathRate = 0.96 + stressDrive * 0.28 + (isHurrying ? 0.12 : 0);
            breathLoop.gain.gain.setTargetAtTime(targetBreath, now, 0.35);
            breathLoop.source.playbackRate.setTargetAtTime(breathRate, now, 0.4);
        }

        if (paused) return;

        // 7. Footsteps synced to movement cadence
        if (isMoving)
        {
            const interval = isHurrying ? 0.27 : 0.42;
            this.footstepTimer -= deltaSec;
            if (this.footstepTimer <= 0)
            {
                this.footstepTimer = interval;
                this.playFootstep(isHurrying ? 1.0 : 0.68, isHurrying);
            }
        }
        else
        {
            this.footstepTimer = 0.06;
        }

        // 8. Dynamic heartbeat at elevated stress or shadow proximity
        if (stress >= 30 || shadowProx > 0.25)
        {
            const intensity = Math.max(s, shadowProx * 0.9);
            const rate = 1.02 - intensity * 0.54;
            this.heartbeatTimer -= deltaSec;
            if (this.heartbeatTimer <= 0)
            {
                this.heartbeatTimer = Math.max(0.44, rate);
                this.playHeartbeat(0.18 + intensity * 0.68, 0.98 + intensity * 0.18);
            }
        }

        // 9. Periodic distant dogs barking (more frequent in dark/isolated areas)
        this.dogTimer -= deltaSec;
        if (this.dogTimer <= 0)
        {
            const isolated = isGali || isPark || blackoutActive || (!inSafeLight && !nearCrowd);
            this.dogTimer = isolated ? (22 + Math.random() * 20) : (38 + Math.random() * 26);
            this.playDogsBark({
                gainMult: isolated ? 0.36 : 0.20,
                pan: (Math.random() * 1.5) - 0.75,
                close: false
            });
        }

        // 10. Occasional distant motorcycle pass-by on open roads
        this.distantBikeTimer -= deltaSec;
        if (this.distantBikeTimer <= 0)
        {
            this.distantBikeTimer = 42 + Math.random() * 34;
            if (!isGali && !blackoutActive)
            {
                const dir = Math.random() < 0.5 ? 1 : -1;
                this.playMotorcyclePass({
                    close: false,
                    panFrom: dir * -0.85,
                    panTo: dir * 0.85,
                    durationSec: 11.5
                });
            }
        }
    }

    playBufferSlice ({ key, offset = 0, duration = null, gain = 0.5, rate = 1, pan = null, panTo = null, filterFreq = null, fadeIn = 0.02, fadeOut = 0.06 })
    {
        if (!this.ctx || this.muted || this.ctx.state !== 'running') return false;
        const buffer = this.buffers.get(key);
        if (!buffer) return false;

        const now = this.ctx.currentTime;
        const maxDur = Math.max(0.02, buffer.duration - offset);
        const playDur = duration !== null ? Math.min(duration, maxDur) : maxDur;
        const realDur = playDur / Math.max(0.25, rate);

        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        source.playbackRate.setValueAtTime(rate, now);

        const env = this.ctx.createGain();
        env.gain.setValueAtTime(0.0001, now);
        if (fadeIn > 0)
        {
            env.gain.linearRampToValueAtTime(gain, now + Math.min(fadeIn, realDur * 0.35));
        }
        else
        {
            env.gain.setValueAtTime(gain, now);
        }

        const fadeOutStart = Math.max(now + fadeIn, now + realDur - Math.min(fadeOut, realDur * 0.45));
        env.gain.setValueAtTime(gain, fadeOutStart);
        env.gain.linearRampToValueAtTime(0.0001, now + realDur);

        let node = source;
        if (filterFreq !== null)
        {
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = filterFreq;
            node.connect(filter);
            node = filter;
        }

        node.connect(env);
        let tail = env;

        if (pan !== null && typeof this.ctx.createStereoPanner === 'function')
        {
            const panner = this.ctx.createStereoPanner();
            panner.pan.setValueAtTime(pan, now);
            if (panTo !== null)
            {
                panner.pan.linearRampToValueAtTime(panTo, now + realDur);
            }
            tail.connect(panner);
            tail = panner;
        }

        tail.connect(this.masterGain);
        source.start(now, Math.min(offset, buffer.duration - 0.02), playDur);
        source.stop(now + realDur + 0.04);
        return true;
    }

    playFootstep (vol = 0.68, isHurrying = false)
    {
        if (!this.ctx || this.muted) return;

        if (this.buffers.has('footsteps_concrete'))
        {
            let idx = Math.floor(Math.random() * FOOTSTEP_SLICES.length);
            if (idx === this.lastStepIndex) idx = (idx + 1) % FOOTSTEP_SLICES.length;
            this.lastStepIndex = idx;

            const slice = FOOTSTEP_SLICES[idx];
            const rateJitter = (isHurrying ? 1.08 : 0.96) + Math.random() * 0.14;
            // Boosted because footsteps_concrete.mp3 peak ranges 0.03-0.135
            this.playBufferSlice({
                key: 'footsteps_concrete',
                offset: slice.start,
                duration: slice.dur,
                gain: vol * slice.gain * 1.45,
                rate: rateJitter,
                pan: (Math.random() - 0.5) * 0.18,
                fadeIn: 0.008,
                fadeOut: 0.08
            });
            return;
        }

        // Procedural fallback while MP3 decodes
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(95 + Math.random() * 25, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.06);
        gain.gain.setValueAtTime(Math.min(0.16, vol * 0.14), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.08);
    }

    playHeartbeat (vol = 0.32, rate = 1.0)
    {
        if (!this.ctx || this.muted) return;

        if (this.buffers.has('low_heartbeat'))
        {
            const beat = HEARTBEAT_BEATS[this.heartbeatIndex % HEARTBEAT_BEATS.length];
            this.heartbeatIndex++;
            this.playBufferSlice({
                key: 'low_heartbeat',
                offset: beat.start,
                duration: beat.dur,
                gain: Math.min(0.95, vol),
                rate,
                fadeIn: 0.01,
                fadeOut: 0.10
            });
            return;
        }

        // Procedural fallback while MP3 decodes
        const now = this.ctx.currentTime;
        const pulse = (offset, peak, freq) =>
        {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + offset);
            osc.frequency.exponentialRampToValueAtTime(32, now + offset + 0.14);
            gain.gain.setValueAtTime(0.001, now + offset);
            gain.gain.linearRampToValueAtTime(peak, now + offset + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start(now + offset);
            osc.stop(now + offset + 0.18);
        };
        const fbVol = Math.min(0.28, vol * 0.32);
        pulse(0, fbVol, 62);
        pulse(0.18, fbVol * 0.65, 56);
    }

    playFlashlightClick (isOn = true)
    {
        if (!this.ctx || this.muted) return;
        const played = this.playBufferSlice({
            key: 'flashlight_click',
            offset: 0,
            gain: isOn ? 0.65 : 0.55,
            rate: isOn ? 1.05 : 0.92,
            fadeIn: 0.0,
            fadeOut: 0.02
        });
        if (!played) this.playClick();
    }

    playPhoneBuzz (durationSec = 0.7, gainMult = 1.0)
    {
        if (!this.ctx || this.muted) return;
        // Boosted because smartphone_vibration.mp3 peak is 0.074 (active pulse 0.0-1.25s)
        this.playBufferSlice({
            key: 'smartphone_vibration',
            offset: 0.0,
            duration: Math.min(1.22, Math.max(0.22, durationSec)),
            gain: 2.35 * gainMult,
            rate: 1.0,
            fadeIn: 0.015,
            fadeOut: 0.08
        });
    }

    playMotorcyclePass ({ close = true, panFrom = 0.85, panTo = -0.85, durationSec = 10.5 } = {})
    {
        if (!this.ctx || this.muted) return;
        this.playBufferSlice({
            key: 'motorcycle_passing',
            offset: close ? 1.6 : 0.0,
            duration: Math.min(12.2, durationSec),
            gain: close ? 0.65 : 0.24,
            rate: close ? 1.0 : 0.94,
            pan: panFrom,
            panTo,
            filterFreq: close ? 4800 : 1700,
            fadeIn: 0.45,
            fadeOut: 0.9
        });
    }

    playDogsBark ({ gainMult = 0.34, pan = -0.4, close = false } = {})
    {
        if (!this.ctx || this.muted) return;
        const slice = pickRandom(DOG_BARK_SLICES);
        this.playBufferSlice({
            key: 'dogs_barking_night',
            offset: slice.start,
            duration: slice.dur,
            gain: close ? Math.max(0.45, gainMult) : gainMult,
            rate: 0.95 + Math.random() * 0.12,
            pan,
            filterFreq: close ? 4200 : 2100,
            fadeIn: 0.12,
            fadeOut: 0.45
        });
    }

    playUiClick ()
    {
        if (!this.ctx || this.muted) return;
        const played = this.playBufferSlice({
            key: 'flashlight_click',
            offset: 0,
            gain: 0.24,
            rate: 1.32,
            fadeIn: 0.0,
            fadeOut: 0.02
        });
        if (!played) this.playClick();
    }

    playClick ()
    {
        if (!this.ctx || this.muted) return;
        // Prefer the recorded flashlight switch click for tactile realism
        if (this.buffers.has('flashlight_click'))
        {
            this.playFlashlightClick(true);
            return;
        }
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(920, now);
        osc.frequency.exponentialRampToValueAtTime(280, now + 0.035);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.045);
    }

    playPickup ()
    {
        if (!this.ctx || this.muted) return;
        const now = this.ctx.currentTime;
        [ 520, 740 ].forEach((freq, i) =>
        {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + i * 0.07);
            gain.gain.setValueAtTime(0.11, now + i * 0.07);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.22);
            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start(now + i * 0.07);
            osc.stop(now + i * 0.07 + 0.24);
        });
    }

    playSting (intensity = 1)
    {
        if (!this.ctx || this.muted) return;
        this.droneSwell = Math.min(1.2, this.droneSwell + 0.75 * intensity);

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc2.type = 'triangle';
        osc.frequency.setValueAtTime(118, now);
        osc.frequency.exponentialRampToValueAtTime(48, now + 0.9);
        osc2.frequency.setValueAtTime(125, now);
        osc2.frequency.exponentialRampToValueAtTime(51, now + 0.9);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(460, now);
        filter.frequency.exponentialRampToValueAtTime(110, now + 0.9);

        gain.gain.setValueAtTime(0.18 * intensity, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);

        osc.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc2.start(now);
        osc.stop(now + 1.1);
        osc2.stop(now + 1.1);
    }

    playSafeChime ()
    {
        if (!this.ctx || this.muted) return;
        const now = this.ctx.currentTime;
        [ 392, 494, 587 ].forEach((freq, i) =>
        {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + i * 0.14);
            gain.gain.setValueAtTime(0.13, now + i * 0.14);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.7);
            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start(now + i * 0.14);
            osc.stop(now + i * 0.14 + 0.75);
        });
    }

    playLampPop ()
    {
        if (!this.ctx || this.muted) return;
        this.buzzSuppressTimer = 1.6;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(55, now + 0.2);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.24);
    }

    destroy (force = false)
    {
        if (!force && this === sharedInstance)
        {
            // Keep shared AudioContext & decoded buffers alive across scene transitions
            this.setMode('ending');
            return;
        }
        if (typeof document !== 'undefined' && this.onVisibilityChange)
        {
            document.removeEventListener('visibilitychange', this.onVisibilityChange);
        }
        try
        {
            Object.values(this.loops).forEach((l) => l.source?.stop());
            if (this.droneOsc) this.droneOsc.stop();
            if (this.ctx) this.ctx.close();
        }
        catch
        {
            // Ignore cleanup errors
        }
        this.loops = {};
        this.buffers.clear();
        this.ctx = null;
        this.started = false;
        if (this === sharedInstance) sharedInstance = null;
    }
}

export function getAudioSystem ()
{
    if (!sharedInstance)
    {
        sharedInstance = new AudioSystem();
    }
    return sharedInstance;
}

if (import.meta.hot)
{
    import.meta.hot.dispose(() =>
    {
        if (sharedInstance) sharedInstance.destroy(true);
    });
}
