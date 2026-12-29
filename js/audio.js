(function (global) {
  'use strict';

  const Tidepool = (global.Tidepool = global.Tidepool || {});

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.sfxEnabled = true;
      this.musicEnabled = true;
      this.volume = 0.7;
      this.musicTimer = null;
      this.musicStep = 0;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setVolume(value) {
      this.volume = Math.max(0, Math.min(1, value));
    }

    toggleMute() {
      this.sfxEnabled = !this.sfxEnabled;
      return !this.sfxEnabled;
    }

    toggleSfx() {
      this.sfxEnabled = !this.sfxEnabled;
      return this.sfxEnabled;
    }

    toggleMusic() {
      this.musicEnabled = !this.musicEnabled;
      if (this.musicEnabled) {
        this.startMusic();
      } else {
        this.stopMusic();
      }
      return this.musicEnabled;
    }

    startMusic() {
      if (!this.musicEnabled || this.musicTimer) return;
      const notes = [261.63, 329.63, 392.0, 493.88, 392.0, 329.63, 293.66, 392.0];
      const tick = () => {
        if (!this.musicEnabled) return;
        const ctx = this.ensureContext();
        if (ctx && this.volume > 0.01) {
          const freq = notes[this.musicStep % notes.length];
          this.musicStep += 1;
          const now = ctx.currentTime;
          const osc = ctx.createOscillator();
          const vol = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);
          const g = 0.045 * this.volume;
          vol.gain.setValueAtTime(0.0001, now);
          vol.gain.linearRampToValueAtTime(g, now + 0.08);
          vol.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
          osc.connect(vol);
          vol.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.7);
        }
      };
      tick();
      this.musicTimer = setInterval(tick, 680);
    }

    stopMusic() {
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }

    playTone({ type = 'sine', startFreq = 440, endFreq = 440, duration = 0.12, gain = 0.12 }) {
      if (!this.sfxEnabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const scaledGain = gain * this.volume;
      if (scaledGain <= 0.001) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const vol = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(startFreq, now);
      if (endFreq !== startFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }

      vol.gain.setValueAtTime(0.001, now);
      vol.gain.linearRampToValueAtTime(scaledGain, now + 0.015);
      vol.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(vol);
      vol.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playClick() {
      this.playTone({ type: 'sine', startFreq: 620, endFreq: 760, duration: 0.06, gain: 0.06 });
    }

    playPearl() {
      this.playTone({ type: 'sine', startFreq: 560, endFreq: 980, duration: 0.14, gain: 0.11 });
      setTimeout(() => {
        this.playTone({ type: 'triangle', startFreq: 880, endFreq: 1320, duration: 0.12, gain: 0.07 });
      }, 45);
    }

    playDash() {
      this.playTone({ type: 'triangle', startFreq: 260, endFreq: 110, duration: 0.14, gain: 0.1 });
    }

    playHit() {
      this.playTone({ type: 'sawtooth', startFreq: 180, endFreq: 65, duration: 0.22, gain: 0.12 });
    }

    playUnlock() {
      this.playTone({ type: 'sine', startFreq: 523, endFreq: 659, duration: 0.16, gain: 0.1 });
      setTimeout(() => {
        this.playTone({ type: 'sine', startFreq: 784, endFreq: 1046, duration: 0.22, gain: 0.1 });
      }, 90);
    }

    playWin() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        setTimeout(() => {
          this.playTone({ type: 'triangle', startFreq: freq, endFreq: freq * 1.02, duration: 0.22, gain: 0.1 });
        }, i * 85);
      });
    }
  }

  Tidepool.SoundEngine = SoundEngine;
})(window);
