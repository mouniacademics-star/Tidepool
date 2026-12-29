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

    setLevelTheme(levelIndex) {
      this.levelTheme = levelIndex % 5;
      if (this.musicEnabled && this.musicTimer) {
        this.stopMusic();
        this.startMusic();
      }
    }

    startOceanAmbience() {
      const ctx = this.ensureContext();
      if (!ctx || this.oceanNode) return;
      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.25;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;

      const gain = ctx.createGain();
      gain.gain.value = 0.04 * this.volume;

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start();
      this.oceanNode = noise;
      this.oceanGain = gain;
    }

    stopOceanAmbience() {
      if (this.oceanNode) {
        try {
          this.oceanNode.stop();
        } catch (err) {}
        this.oceanNode = null;
        this.oceanGain = null;
      }
    }

    startMusic() {
      if (!this.musicEnabled || this.musicTimer) return;
      this.startOceanAmbience();
      const themes = [
        [261.63, 329.63, 392.0, 493.88, 392.0, 329.63], // L1: Calm major shallows
        [293.66, 349.23, 440.0, 523.25, 440.0, 349.23], // L2: Coral emerald
        [246.94, 329.63, 369.99, 493.88, 369.99, 329.63], // L3: Riptide tension
        [220.0, 261.63, 329.63, 392.0, 329.63, 261.63], // L4: Jellyfish lagoon minor
        [196.0, 233.08, 293.66, 349.23, 392.0, 293.66], // L5: Abyssal suspense
      ];
      const notes = themes[this.levelTheme || 0] || themes[0];
      const tempos = [700, 620, 560, 520, 440];
      const interval = tempos[this.levelTheme || 0] || 650;

      const tick = () => {
        if (!this.musicEnabled) return;
        const ctx = this.ensureContext();
        if (this.oceanGain) {
          this.oceanGain.gain.value = 0.04 * this.volume;
        }
        if (ctx && this.volume > 0.01) {
          const freq = notes[this.musicStep % notes.length];
          this.musicStep += 1;
          const now = ctx.currentTime;
          const osc = ctx.createOscillator();
          const vol = ctx.createGain();
          osc.type = this.levelTheme >= 3 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freq, now);
          const g = 0.042 * this.volume;
          vol.gain.setValueAtTime(0.0001, now);
          vol.gain.linearRampToValueAtTime(g, now + 0.07);
          vol.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);
          osc.connect(vol);
          vol.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.62);
        }
      };
      tick();
      this.musicTimer = setInterval(tick, interval);
    }

    stopMusic() {
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      this.stopOceanAmbience();
    }

    playDefeat() {
      const notes = [329.63, 293.66, 261.63, 196.0];
      notes.forEach((freq, i) => {
        setTimeout(() => {
          this.playTone({ type: 'sawtooth', startFreq: freq, endFreq: freq * 0.94, duration: 0.24, gain: 0.08 });
        }, i * 110);
      });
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

    playRotateTick() {
      this.playTone({ type: 'triangle', startFreq: 320, endFreq: 360, duration: 0.03, gain: 0.035 });
    }

    playAlignLock() {
      this.playTone({ type: 'sine', startFreq: 880, endFreq: 1175, duration: 0.09, gain: 0.08 });
    }

    playLaserToggle(on) {
      this.playTone({
        type: 'sawtooth',
        startFreq: on ? 420 : 620,
        endFreq: on ? 960 : 210,
        duration: 0.12,
        gain: 0.06,
      });
    }

    playViaductBuild() {
      this.playTone({ type: 'triangle', startFreq: 392, endFreq: 784, duration: 0.22, gain: 0.11 });
      setTimeout(() => {
        this.playTone({ type: 'sine', startFreq: 587, endFreq: 1175, duration: 0.2, gain: 0.09 });
      }, 90);
    }

    playCombo(level = 1) {
      const base = 520 + Math.min(6, level) * 75;
      this.playTone({ type: 'triangle', startFreq: base, endFreq: base * 1.25, duration: 0.12, gain: 0.09 });
    }

    playEddyWarn() {
      this.playTone({ type: 'sawtooth', startFreq: 190, endFreq: 120, duration: 0.18, gain: 0.09 });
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
