// Real 1:1 Aviation Audio Engine (FlightGear A320 CFM56 / Boeing 737 Cockpit Recordings + Synth Fallback)

const AUDIO_PREF_KEY = 'skyline_audio_prefs_v2';
const AUDIO_BASE = 'assets/audio/';

const SAMPLE_FILES = [
  'terrain.mp3', 'pull_up.mp3', 'sink_rate.mp3', 'dont_sink.mp3', 'glideslope.mp3',
  'too_low_gear.mp3', 'too_low_flaps.mp3', 'too_low_terrain.mp3',
  'stall_voice.mp3', 'stall_cricket.mp3', 'overspeed.mp3', 'ap_disconnect.mp3',
  'alt_1000.mp3', 'alt_500.mp3', 'alt_400.mp3', 'alt_300.mp3', 'alt_200.mp3',
  'alt_100.mp3', 'alt_50.mp3', 'alt_40.mp3', 'alt_30.mp3', 'alt_20.mp3', 'alt_10.mp3', 'alt_5.mp3', 'retard.mp3',
  'engine_startup.mp3', 'engine_idle.mp3', 'engine_spool.mp3', 'engine_buzz.mp3',
  'gear.mp3', 'flaps.mp3', 'touchdown_thud.mp3', 'tire_screech.mp3', 'ground_roll.mp3',
  'wind_airflow.mp3', 'rain.mp3', 'thunder.mp3',
  'cabin_chime.mp3', 'atc_ring.mp3', 'click.mp3'
];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.mode = 'realistic'; // 'realistic' | 'arcade' | 'muted'
    this.layers = {
      gpws: true,
      airflow: true,
      engine: true,
      cabin: true
    };
    this.loadPrefs();

    this.buffers = new Map();
    this.loading = new Map();
    this.preloaded = false;
    this.isFileProtocol = typeof location !== 'undefined' && location.protocol === 'file:';

    this.loops = {};
    this.activeOneShots = new Set();
    this.lastCalloutAt = 0;
    this.noiseBuffer = null;
  }

  loadPrefs() {
    try {
      const raw = localStorage.getItem(AUDIO_PREF_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (['realistic', 'arcade', 'muted'].includes(parsed.mode)) this.mode = parsed.mode;
        if (parsed.layers) this.layers = { ...this.layers, ...parsed.layers };
      }
    } catch (_) {}
  }

  savePrefs() {
    try {
      localStorage.setItem(AUDIO_PREF_KEY, JSON.stringify({ mode: this.mode, layers: this.layers }));
    } catch (_) {}
  }

  get enabled() {
    return this.mode !== 'muted';
  }

  setMode(mode) {
    this.mode = mode;
    this.savePrefs();
    if (mode === 'muted') {
      this.stopAllLoops();
    } else if (mode === 'arcade') {
      this.stopLoop('wind');
      this.stopLoop('rain');
      this.stopLoop('roll');
    } else {
      this.preloadAll();
    }
  }

  setLayer(name, val) {
    this.layers[name] = !!val;
    this.savePrefs();
    if (!val && name === 'airflow') {
      this.stopLoop('wind');
      this.stopLoop('rain');
    }
    if (!val && name === 'engine') {
      this.stopEngine();
      this.stopLoop('roll');
    }
  }

  ensureCtx() {
    if (this.mode === 'muted') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 2);
    }
    if (!this.preloaded && this.mode === 'realistic') {
      this.preloaded = true;
      this.preloadAll();
    }
    return this.ctx;
  }

  createNoiseBuffer(ctx, seconds = 2) {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const out = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.96300 * b1 + w * 0.2965164;
      b2 = 0.57000 * b2 + w * 1.0526913;
      out[i] = (b0 + b1 + b2 + w * 0.1848) * 0.08;
    }
    return buffer;
  }

  async loadSample(name) {
    if (this.isFileProtocol) return null;
    if (this.buffers.has(name)) return this.buffers.get(name);
    if (this.loading.has(name)) return this.loading.get(name);
    const ctx = this.ctx;
    if (!ctx) return null;

    const p = fetch(AUDIO_BASE + name)
      .then(r => (r.ok ? r.arrayBuffer() : null))
      .then(ab => (ab ? ctx.decodeAudioData(ab) : null))
      .then(buf => {
        if (buf) this.buffers.set(name, buf);
        this.loading.delete(name);
        return buf;
      })
      .catch(() => {
        this.loading.delete(name);
        return null;
      });
    this.loading.set(name, p);
    return p;
  }

  preloadAll() {
    if (this.isFileProtocol || !this.ctx) return;
    for (const file of SAMPLE_FILES) {
      this.loadSample(file);
    }
  }

  async playSample(name, { volume = 0.85, rate = 1.0, delay = 0 } = {}) {
    if (this.mode !== 'realistic') return false;
    const ctx = this.ensureCtx();
    if (!ctx) return false;

    if (this.isFileProtocol) {
      try {
        const a = new Audio(AUDIO_BASE + name);
        a.volume = Math.min(1, volume);
        a.playbackRate = rate;
        if (delay > 0) setTimeout(() => a.play().catch(() => {}), delay * 1000);
        else a.play().catch(() => {});
        return true;
      } catch (_) {
        return false;
      }
    }

    const buf = await this.loadSample(name);
    if (!buf || this.mode !== 'realistic') return false;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain);
    gain.connect(ctx.destination);
    const startAt = ctx.currentTime + delay;
    src.start(startAt);
    this.activeOneShots.add(src);
    src.onended = () => this.activeOneShots.delete(src);
    return buf.duration;
  }

  async ensureLoop(key, fileName, initialVol = 0.001) {
    if (this.mode !== 'realistic' || this.loops[key]) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;

    if (this.isFileProtocol) {
      const el = new Audio(AUDIO_BASE + fileName);
      el.loop = true;
      el.volume = initialVol;
      el.play().catch(() => {});
      this.loops[key] = { isHtml: true, el };
      return;
    }

    const buf = await this.loadSample(fileName);
    if (!buf || this.loops[key] || this.mode !== 'realistic') return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    if (buf.duration > 0.25) {
      src.loopStart = 0.05;
      src.loopEnd = buf.duration - 0.05;
    }
    const gain = ctx.createGain();
    gain.gain.value = initialVol;
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    this.loops[key] = { src, gain };
  }

  setLoopParams(key, volume, rate = 1.0) {
    const lp = this.loops[key];
    if (!lp) return;
    if (lp.isHtml) {
      lp.el.volume = Math.max(0, Math.min(1, volume));
      lp.el.playbackRate = Math.max(0.5, Math.min(2.0, rate));
      return;
    }
    if (!this.ctx) return;
    lp.gain.gain.setTargetAtTime(Math.max(0.0001, volume), this.ctx.currentTime, 0.12);
    lp.src.playbackRate.setTargetAtTime(rate, this.ctx.currentTime, 0.12);
  }

  stopLoop(key) {
    const lp = this.loops[key];
    if (!lp) return;
    delete this.loops[key];
    if (lp.isHtml) {
      try { lp.el.pause(); lp.el.currentTime = 0; } catch (_) {}
      return;
    }
    try { lp.src.stop(); } catch (_) {}
    try { lp.src.disconnect(); } catch (_) {}
  }

  // ========================
  // UI & CABIN & RADIO
  // ========================
  playClick() {
    if (this.mode === 'muted') return;
    if (this.mode === 'realistic') {
      this.playSample('click.mp3', { volume: 0.42 });
      return;
    }
    this.synthTone(620, 340, 0.06, 'sine', 0.07);
  }

  playChime() {
    if (this.mode === 'muted') return;
    if (this.mode === 'realistic') {
      if (!this.layers.cabin) return;
      this.playSample('cabin_chime.mp3', { volume: 0.72 });
      return;
    }
    this.synthChime([784, 988]);
  }

  playRadioSquelch() {
    if (this.mode !== 'realistic' || !this.layers.cabin) return;
    this.playSample('atc_ring.mp3', { volume: 0.35 });
  }

  // ========================
  // REAL 1:1 GPWS & WARNINGS
  // ========================
  playWarning() {
    if (this.mode === 'muted') return;
    if (this.mode === 'realistic') {
      if (!this.layers.gpws) return;
      this.playSample('ap_disconnect.mp3', { volume: 0.55 });
      return;
    }
    this.synthTone(520, 420, 0.18, 'square', 0.05);
  }

  async playTerrainPullUp() {
    if (this.mode === 'muted') return;
    if (this.mode === 'realistic') {
      if (!this.layers.gpws) return;
      const d = await this.playSample('terrain.mp3', { volume: 0.92 });
      const gap = typeof d === 'number' && d > 0 ? Math.min(1.1, d * 0.92) : 0.85;
      this.playSample('pull_up.mp3', { volume: 0.95, delay: gap });
      return;
    }
    this.synthTone(480, 960, 0.25, 'sawtooth', 0.08);
  }

  async playSinkRate() {
    if (this.mode === 'muted') return;
    if (this.mode === 'realistic') {
      if (!this.layers.gpws) return;
      const d = await this.playSample('sink_rate.mp3', { volume: 0.9 });
      const gap = typeof d === 'number' && d > 0 ? Math.min(1.1, d * 0.9) : 0.85;
      this.playSample('pull_up.mp3', { volume: 0.9, delay: gap });
      return;
    }
    this.synthTone(480, 920, 0.22, 'sawtooth', 0.07);
  }

  playGlideslope() {
    if (this.mode !== 'realistic' || !this.layers.gpws) return;
    this.playSample('glideslope.mp3', { volume: 0.85 });
  }

  playTooLowGear() {
    if (this.mode !== 'realistic' || !this.layers.gpws) return;
    this.playSample('too_low_gear.mp3', { volume: 0.92 });
  }

  playTooLowFlaps() {
    if (this.mode !== 'realistic' || !this.layers.gpws) return;
    this.playSample('too_low_flaps.mp3', { volume: 0.85 });
  }

  playStallAlert() {
    if (this.mode === 'muted') return;
    if (this.mode === 'realistic') {
      if (!this.layers.gpws) return;
      this.playSample('stall_cricket.mp3', { volume: 0.72 });
      this.playSample('stall_voice.mp3', { volume: 0.92, delay: 0.18 });
      return;
    }
    this.synthTone(140, 110, 0.22, 'square', 0.07);
  }

  playOverspeedClacker() {
    if (this.mode === 'muted') return;
    if (this.mode === 'realistic') {
      if (!this.layers.gpws) return;
      this.playSample('overspeed.mp3', { volume: 0.78 });
      return;
    }
    this.synthTone(1350, 1350, 0.12, 'square', 0.06);
  }

  playAutopilotDisconnect() {
    if (this.mode !== 'realistic' || !this.layers.gpws) return;
    this.playSample('ap_disconnect.mp3', { volume: 0.72 });
  }

  playAltitudeCallout(key) {
    if (this.mode !== 'realistic' || !this.layers.gpws) return;
    const now = performance.now();
    if (now - this.lastCalloutAt < 450 && key !== 'retard') return;
    this.lastCalloutAt = now;
    const file = key === 'retard' ? 'retard.mp3' : `alt_${key}.mp3`;
    this.playSample(file, { volume: 0.9 });
  }

  // ========================
  // ENGINE, GEAR, FLAPS, LANDING, WEATHER
  // ========================
  playEngineSpoolUp() {
    if (this.mode !== 'realistic' || !this.layers.engine) return;
    this.playSample('engine_startup.mp3', { volume: 0.65 });
  }

  playGearHydraulic() {
    if (this.mode === 'muted') return;
    if (this.mode === 'realistic') {
      if (!this.layers.engine) return;
      this.playSample('gear.mp3', { volume: 0.68 });
      return;
    }
    this.playClick();
  }

  playFlapsMotor() {
    if (this.mode === 'muted') return;
    if (this.mode === 'realistic') {
      if (!this.layers.engine) return;
      this.playSample('flaps.mp3', { volume: 0.65 });
      return;
    }
    this.playClick();
  }

  playTouchdownChirp() {
    if (this.mode === 'muted') return;
    if (this.mode === 'realistic') {
      if (!this.layers.engine) return;
      this.playSample('touchdown_thud.mp3', { volume: 0.88 });
      this.playSample('tire_screech.mp3', { volume: 0.62, delay: 0.04 });
      return;
    }
    this.synthTone(150, 45, 0.18, 'sine', 0.16);
  }

  playThunder() {
    if (this.mode !== 'realistic' || !this.layers.airflow) return;
    this.playSample('thunder.mp3', { volume: 0.85 });
  }

  playSuccess() {
    if (this.mode === 'muted') return;
    this.synthChime([523.25, 659.25, 783.99, 1046.5]);
  }

  playCrash() {
    if (this.mode === 'muted') return;
    if (this.mode === 'realistic') {
      this.playSample('touchdown_thud.mp3', { volume: 1.0, rate: 0.65 });
      this.playSample('thunder.mp3', { volume: 0.9, rate: 1.25 });
      return;
    }
    this.synthTone(120, 35, 0.55, 'sawtooth', 0.2);
  }

  startEngine() {
    if (this.mode === 'muted' || !this.layers.engine) return;
    this.ensureCtx();
    if (this.mode === 'realistic') {
      this.playEngineSpoolUp();
      this.ensureLoop('eng_idle', 'engine_idle.mp3', 0.12);
      this.ensureLoop('eng_spool', 'engine_spool.mp3', 0.01);
      this.ensureLoop('eng_buzz', 'engine_buzz.mp3', 0.01);
    } else {
      this.startSynthEngine();
    }
  }

  updateFlightAmbience({ thrustPct, airspeedKt, spoilersPct, inTurbulence, inStorm, raining, onGround }) {
    if (this.mode === 'muted') return;
    this.ensureCtx();

    if (this.mode === 'arcade') {
      if (this.layers.engine && this.loops.synth) {
        const t = thrustPct / 100;
        this.loops.synth.osc.frequency.setTargetAtTime(48 + t * 56, this.ctx.currentTime, 0.1);
        this.loops.synth.gain.gain.setTargetAtTime(0.01 + t * 0.035, this.ctx.currentTime, 0.1);
      }
      return;
    }

    // Real CFM56 multi-layer crossfade
    if (this.layers.engine) {
      if (!this.loops.eng_idle && thrustPct > 0) {
        this.ensureLoop('eng_idle', 'engine_idle.mp3', 0.1);
        this.ensureLoop('eng_spool', 'engine_spool.mp3', 0.01);
        this.ensureLoop('eng_buzz', 'engine_buzz.mp3', 0.01);
      }
      const t = thrustPct / 100;
      const idleVol = Math.max(0.03, 0.24 * (1 - t * 0.75));
      const spoolVol = Math.max(0.01, t < 0.7 ? t * 0.35 : (1 - (t - 0.7) * 1.4) * 0.25);
      const buzzVol = t > 0.55 ? (t - 0.55) * 0.55 : 0.005;
      const pitch = 0.9 + t * 0.22;

      this.setLoopParams('eng_idle', idleVol, 0.95 + t * 0.12);
      this.setLoopParams('eng_spool', Math.max(0.01, spoolVol), pitch);
      this.setLoopParams('eng_buzz', Math.max(0.005, buzzVol), 0.94 + t * 0.16);

      // Runway ground roll rumble
      if (onGround && airspeedKt > 12) {
        if (!this.loops.roll) this.ensureLoop('roll', 'ground_roll.mp3', 0.02);
        const rollVol = Math.min(0.42, (airspeedKt / 150) * 0.38);
        this.setLoopParams('roll', rollVol, 0.8 + (airspeedKt / 180) * 0.45);
      } else if (this.loops.roll) {
        this.setLoopParams('roll', 0.0001, 1.0);
      }
    }

    // Real cockpit airflow, spoilers & weather
    if (this.layers.airflow) {
      if (!this.loops.wind && airspeedKt > 35) {
        this.ensureLoop('wind', 'wind_airflow.mp3', 0.01);
      }
      if (this.loops.wind) {
        const airNorm = Math.min(1, airspeedKt / 400);
        const spoilerWind = (spoilersPct / 100) * 0.24;
        const turbWind = inStorm ? 0.28 : inTurbulence ? 0.14 : 0;
        const windVol = airspeedKt < 30 ? 0.001 : Math.min(0.58, 0.03 + airNorm * 0.26 + spoilerWind + turbWind);
        this.setLoopParams('wind', windVol, 0.85 + airNorm * 0.28);
      }

      if (raining || inStorm) {
        if (!this.loops.rain) this.ensureLoop('rain', 'rain.mp3', 0.02);
        this.setLoopParams('rain', inStorm ? 0.32 : 0.16, 1.0);
      } else if (this.loops.rain) {
        this.setLoopParams('rain', 0.0001, 1.0);
      }
    }
  }

  stopEngine() {
    this.stopLoop('eng_idle');
    this.stopLoop('eng_spool');
    this.stopLoop('eng_buzz');
    this.stopLoop('synth');
  }

  stopAllLoops() {
    Object.keys(this.loops).forEach(k => this.stopLoop(k));
    for (const s of this.activeOneShots) {
      try { s.stop(); } catch (_) {}
    }
    this.activeOneShots.clear();
  }

  // Synth helpers for arcade mode
  startSynthEngine() {
    const ctx = this.ensureCtx();
    if (!ctx || this.loops.synth) return;
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 54;
    lp.type = 'lowpass';
    lp.frequency.value = 180;
    gain.gain.value = 0.015;
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    this.loops.synth = { src: osc, osc, gain };
  }

  synthTone(f0, f1, dur, type, vol) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  synthChime(freqs) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.1);
      gain.gain.setValueAtTime(0.09, now + idx * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.1);
      osc.stop(now + idx * 0.1 + 0.36);
    });
  }
}

export const sound = new SoundEngine();
