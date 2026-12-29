(function (global) {
  'use strict';

  const Tidepool = (global.Tidepool = global.Tidepool || {});

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    ensureContext() {
      if (this.muted) return null;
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

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    playTone({ type = 'sine', startFreq = 440, endFreq = 440, duration = 0.12, gain = 0.12 }) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const vol = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(startFreq, now);
      if (endFreq !== startFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }

      vol.gain.setValueAtTime(0.001, now);
      vol.gain.linearRampToValueAtTime(gain, now + 0.015);
      vol.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(vol);
      vol.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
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
