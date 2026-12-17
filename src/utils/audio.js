/**
 * Controlador de audio mobile-safe (compatible con iOS Safari).
 * - Si `audioConfig.url` tiene un .mp3 (local o Cloudinary), lo reproduce en bucle con fade suave.
 * - Si está vacío y `useAmbientFallback` es true, sintetiza un pad ambiental cósmico muy suave
 *   con Web Audio API para acompañar el viaje sin depender de archivos externos.
 * - Incluye también un sutil efecto armónico para la carga de 3 segundos del anillo.
 */
class CosmicAudioController {
  constructor() {
    this.htmlAudio = null;
    this.ctx = null;
    this.masterGain = null;
    this.padNodes = [];
    this.isPlaying = false;
    this.config = { url: '', volume: 0.45, useAmbientFallback: true };
  }

  configure(config = {}) {
    this.config = {
      url: config.url || '',
      volume: typeof config.volume === 'number' ? config.volume : 0.45,
      useAmbientFallback: config.useAmbientFallback !== false,
    };
  }

  _ensureAudioContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  async play() {
    if (this.isPlaying) return true;

    if (this.config.url) {
      try {
        if (!this.htmlAudio || this.htmlAudio.src !== this.config.url) {
          this.htmlAudio = new Audio(this.config.url);
          this.htmlAudio.loop = true;
          this.htmlAudio.crossOrigin = 'anonymous';
          this.htmlAudio.preload = 'auto';
        }
        this.htmlAudio.volume = Math.min(1, Math.max(0, this.config.volume));
        await this.htmlAudio.play();
        this.isPlaying = true;
        return true;
      } catch {
        // Fallback silencioso si falla la carga del archivo
      }
    }

    if (this.config.useAmbientFallback) {
      const ctx = this._ensureAudioContext();
      if (!ctx) return false;
      this._startAmbientPad(ctx);
      this.isPlaying = true;
      return true;
    }

    return false;
  }

  _startAmbientPad(ctx) {
    this._stopAmbientPad();
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(0.07, ctx.currentTime + 2.4);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, ctx.currentTime);

    filter.connect(master);
    master.connect(ctx.destination);
    this.masterGain = master;

    // Acorde cálido suspendido (Dmaj9 suave)
    const freqs = [146.83, 220.0, 277.18, 329.63];
    this.padNodes = freqs.map((freq, idx) => {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.detune.setValueAtTime((idx - 1.5) * 4, ctx.currentTime);
      oscGain.gain.setValueAtTime(idx === 0 ? 0.38 : 0.2, ctx.currentTime);
      osc.connect(oscGain);
      oscGain.connect(filter);
      osc.start();
      return { osc, oscGain };
    });
  }

  _stopAmbientPad() {
    if (this.masterGain && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(
          Math.max(0.0001, this.masterGain.gain.value),
          now
        );
        this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
      } catch {
        // ignore
      }
    }
    const nodes = this.padNodes;
    this.padNodes = [];
    setTimeout(() => {
      nodes.forEach(({ osc }) => {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // ignore
        }
      });
    }, 550);
  }

  pause() {
    if (!this.isPlaying) return;
    if (this.htmlAudio) {
      this.htmlAudio.pause();
    }
    this._stopAmbientPad();
    this.isPlaying = false;
  }

  async toggle() {
    if (this.isPlaying) {
      this.pause();
      return false;
    }
    return this.play();
  }

  /**
   * Pequeño destello sonoro opcional al completar los 3 segundos de la promesa.
   */
  playPromiseChime() {
    if (!this.isPlaying) return;
    const ctx = this._ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.0001, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.09 + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 1.8);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 1.9);
    });
  }
}

export const cosmicAudio = new CosmicAudioController();
