/**
 * Procedural Web Audio synthesizer — zero external audio assets.
 * Safe against autoplay restrictions and headless/unsupported browsers.
 */
export class AudioSystem
{
    constructor ()
    {
        this.ctx = null;
        this.masterGain = null;
        this.droneOsc = null;
        this.droneGain = null;
        this.muted = false;
        this.volume = 0.75;
        this.started = false;
        this.footstepTimer = 0;
        this.heartbeatTimer = 0;
    }

    unlock ()
    {
        if (this.started)
        {
            if (this.ctx && this.ctx.state === 'suspended')
            {
                this.ctx.resume().catch(() => {});
            }
            return;
        }

        try
        {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;

            this.ctx = new AudioCtx();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = this.muted ? 0 : 0.42 * this.volume;
            this.masterGain.connect(this.ctx.destination);

            // Subtle urban night hum / drone
            this.droneOsc = this.ctx.createOscillator();
            this.droneGain = this.ctx.createGain();
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 140;

            this.droneOsc.type = 'sawtooth';
            this.droneOsc.frequency.value = 52;
            this.droneGain.gain.value = 0.04;

            this.droneOsc.connect(filter);
            filter.connect(this.droneGain);
            this.droneGain.connect(this.masterGain);
            this.droneOsc.start();

            this.started = true;
        }
        catch
        {
            // Ignore audio init errors
        }
    }

    setMuted (muted)
    {
        this.muted = muted;
        if (this.masterGain && this.ctx)
        {
            this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42 * this.volume, this.ctx.currentTime, 0.04);
        }
    }

    setVolume (volume)
    {
        this.volume = Math.max(0, Math.min(1, volume));
        if (this.masterGain && this.ctx && !this.muted)
        {
            this.masterGain.gain.setTargetAtTime(0.42 * this.volume, this.ctx.currentTime, 0.04);
        }
    }

    toggleMute ()
    {
        this.setMuted(!this.muted);
        return this.muted;
    }

    update (deltaSec, { isMoving, isHurrying, stress })
    {
        if (!this.started || !this.ctx || this.ctx.state !== 'running') return;

        // Tension drone pitch & volume scale with stress
        const s = Math.max(0, Math.min(1, stress / 100));
        if (this.droneGain && this.droneOsc)
        {
            this.droneGain.gain.setTargetAtTime(0.035 + s * 0.095, this.ctx.currentTime, 0.25);
            this.droneOsc.frequency.setTargetAtTime(52 + s * 18, this.ctx.currentTime, 0.25);
        }

        // Footsteps
        if (isMoving)
        {
            const interval = isHurrying ? 0.27 : 0.42;
            this.footstepTimer -= deltaSec;
            if (this.footstepTimer <= 0)
            {
                this.footstepTimer = interval;
                this.playFootstep(isHurrying ? 0.14 : 0.08);
            }
        }
        else
        {
            this.footstepTimer = 0.08;
        }

        // Heartbeat at elevated stress
        if (stress >= 35)
        {
            const rate = 0.95 - s * 0.52;
            this.heartbeatTimer -= deltaSec;
            if (this.heartbeatTimer <= 0)
            {
                this.heartbeatTimer = Math.max(0.38, rate);
                this.playHeartbeat(0.06 + s * 0.24);
            }
        }
    }

    playFootstep (vol = 0.09)
    {
        if (!this.ctx || this.muted) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(95 + Math.random() * 25, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.06);
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.08);
    }

    playHeartbeat (vol = 0.16)
    {
        if (!this.ctx || this.muted) return;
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
        pulse(0, vol, 62);
        pulse(0.18, vol * 0.65, 56);
    }

    playClick ()
    {
        if (!this.ctx || this.muted) return;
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
            gain.gain.setValueAtTime(0.12, now + i * 0.07);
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

        gain.gain.setValueAtTime(0.22 * intensity, now);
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
            gain.gain.setValueAtTime(0.14, now + i * 0.14);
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
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(55, now + 0.2);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.24);
    }

    destroy ()
    {
        try
        {
            if (this.droneOsc) this.droneOsc.stop();
            if (this.ctx) this.ctx.close();
        }
        catch
        {
            // Ignore cleanup errors
        }
        this.ctx = null;
        this.started = false;
    }
}
