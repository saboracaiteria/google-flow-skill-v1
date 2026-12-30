/* ProceduralAudioEngine — Motor de SFX 100% offline via Web Audio API
 * Compatível com preview ao vivo e exportação via MediaRecorder (exportAudioDest).
 */
(function (root) {
  'use strict';

  class ProceduralAudioEngine {
    constructor() {
      this.ctx = null;
      this.dest = null;
      this.masterGain = null;
      this.volume = 0.35;
      this._noiseBuffer = null;
    }

    ensureContext() {
      if (this.ctx && this.ctx.state !== 'closed') {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return this.ctx;
      }
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.dest = this.ctx.destination;
      this._rebuildMaster();
      return this.ctx;
    }

    _rebuildMaster() {
      if (!this.ctx || this.ctx.state === 'closed') return;
      try {
        if (this.masterGain) {
          this.masterGain.disconnect();
        }
      } catch (e) {}
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.dest || this.ctx.destination);
    }

    setContext(ctx, destination) {
      if (!ctx || ctx.state === 'closed') return;
      this.ctx = ctx;
      this.dest = destination || ctx.destination;
      this._noiseBuffer = null;
      this._rebuildMaster();
    }

    setVolume(val) {
      const v = Math.max(0, Math.min(1, Number(val)));
      this.volume = Number.isFinite(v) ? v : 0.35;
      if (this.masterGain && this.ctx && this.ctx.state !== 'closed') {
        try {
          this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
        } catch (e) {
          this.masterGain.gain.value = this.volume;
        }
      }
    }

    _getNoiseBuffer(ctx, durationSec) {
      const minLen = Math.ceil(ctx.sampleRate * Math.max(0.5, durationSec));
      if (!this._noiseBuffer || this._noiseBuffer.sampleRate !== ctx.sampleRate || this._noiseBuffer.length < minLen) {
        const len = Math.max(ctx.sampleRate, minLen);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        // Ruído branco determinístico (LCG) para previsibilidade
        let seed = 1337;
        for (let i = 0; i < len; i++) {
          seed = (seed * 16807) % 2147483647;
          data[i] = (seed / 1073741823.5) - 1;
        }
        this._noiseBuffer = buf;
      }
      return this._noiseBuffer;
    }

    _ready() {
      const ctx = this.ensureContext();
      if (!ctx) return null;
      if (!this.masterGain || this.masterGain.context !== ctx) {
        this._rebuildMaster();
      }
      return ctx;
    }

    playWhoosh(duration = 0.28, intensity = 1.0) {
      const ctx = this._ready();
      if (!ctx) return;
      const now = ctx.currentTime;
      const dur = Math.max(0.12, Math.min(1.2, duration));

      const src = ctx.createBufferSource();
      src.buffer = this._getNoiseBuffer(ctx, dur);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.8;
      filter.frequency.setValueAtTime(220, now);
      filter.frequency.exponentialRampToValueAtTime(2400, now + dur * 0.42);
      filter.frequency.exponentialRampToValueAtTime(320, now + dur);

      const gain = ctx.createGain();
      const peak = Math.max(0.05, Math.min(1.0, 0.72 * intensity));
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + dur * 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      src.start(now);
      src.stop(now + dur + 0.02);
    }

    playSubDrop(duration = 0.48, startFreq = 150, endFreq = 38) {
      const ctx = this._ready();
      if (!ctx) return;
      const now = ctx.currentTime;
      const dur = Math.max(0.18, Math.min(1.5, duration));

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), now + dur);

      const punch = ctx.createOscillator();
      punch.type = 'triangle';
      punch.frequency.setValueAtTime(startFreq * 1.8, now);
      punch.frequency.exponentialRampToValueAtTime(48, now + Math.min(0.14, dur * 0.4));

      const gOsc = ctx.createGain();
      gOsc.gain.setValueAtTime(0.0001, now);
      gOsc.gain.exponentialRampToValueAtTime(0.85, now + 0.015);
      gOsc.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const gPunch = ctx.createGain();
      gPunch.gain.setValueAtTime(0.0001, now);
      gPunch.gain.exponentialRampToValueAtTime(0.35, now + 0.008);
      gPunch.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(0.16, dur * 0.45));

      osc.connect(gOsc);
      punch.connect(gPunch);
      gOsc.connect(this.masterGain);
      gPunch.connect(this.masterGain);

      osc.start(now);
      punch.start(now);
      osc.stop(now + dur + 0.02);
      punch.stop(now + Math.min(0.18, dur * 0.5) + 0.02);
    }

    playPop(freq = 540) {
      const ctx = this._ready();
      if (!ctx) return;
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.55, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.6, now + 0.045);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.9, now + 0.11);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.65, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + 0.14);
    }

    playRiser(duration = 0.7) {
      const ctx = this._ready();
      if (!ctx) return;
      const now = ctx.currentTime;
      const dur = Math.max(0.25, Math.min(2.0, duration));

      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + dur);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(360, now);
      filter.frequency.exponentialRampToValueAtTime(3600, now + dur);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.45, now + dur * 0.88);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    playClash() {
      const ctx = this._ready();
      if (!ctx) return;
      const now = ctx.currentTime;

      const src = ctx.createBufferSource();
      src.buffer = this._getNoiseBuffer(ctx, 0.35);

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1800, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.75, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

      src.connect(hp);
      hp.connect(gain);
      gain.connect(this.masterGain);

      src.start(now);
      src.stop(now + 0.34);
      this.playSubDrop(0.22, 220, 65);
    }

    playEnergyCrack() {
      const ctx = this._ready();
      if (!ctx) return;
      this.playWhoosh(0.18, 0.8);
      setTimeout(() => this.playPop(920), 40);
      setTimeout(() => this.playSubDrop(0.25, 190, 52), 20);
    }

    playHookImpact() {
      // Assinatura de abertura 0,0s: whoosh rápido + pop sutil + sub leve
      this.playWhoosh(0.26, 0.85);
      this.playSubDrop(0.28, 160, 48);
    }

    playByName(name) {
      switch (String(name || '').toLowerCase()) {
        case 'hook_impact':
        case 'opening':
          return this.playHookImpact();
        case 'sub_drop':
        case 'impact':
        case 'pivot':
          return this.playSubDrop(0.32, 150, 44);
        case 'pop':
        case 'pop_warm':
          return this.playPop(560);
        case 'riser':
        case 'confetti_chime':
          return this.playRiser(0.55);
        case 'clash':
        case 'wave_kick':
          return this.playPop(440);
        case 'snap_chime':
        case 'cta':
          this.playPop(740);
          setTimeout(() => this.playPop(980), 90);
          return;
        case 'energy_crack':
          return this.playEnergyCrack();
        default:
          return this.playWhoosh(0.24, 0.7);
      }
    }
  }

  root.ProceduralAudioEngine = ProceduralAudioEngine;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ProceduralAudioEngine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
