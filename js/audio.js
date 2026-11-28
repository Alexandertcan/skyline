// Comprehensive Realistic Aviation Audio Engine (Web Audio API + Web Speech GPWS)

const AUDIO_PREF_KEY = 'skyline_audio_prefs_v1';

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

    // Continuous loop nodes
    this.noiseBuffer = null;
    this.engineNodes = null;
    this.airflowNodes = null;
    this.rainNodes = null;
    this.stickShakerTimer = 0;
    this.lastSpeechAt = 0;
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
      this.stopAirflow();
      this.stopRain();
    }
  }

  setLayer(name, val) {
    this.layers[name] = !!val;
    this.savePrefs();
    if (!val && name === 'airflow') {
      this.stopAirflow();
      this.stopRain();
    }
    if (!val && name === 'engine') {
      this.stopEngine();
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
      this.noiseBuffer = this.createPinkNoiseBuffer(this.ctx, 3);
    }
    return this.ctx;
  }

  createPinkNoiseBuffer(ctx, seconds = 2) {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const output = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  speakCockpit(text, { rate = 1.08, pitch = 0.9, priority = false } = {}) {
    if (this.mode !== 'realistic' || !this.layers.gpws) return;
    const now = performance.now();
    if (!priority && now - this.lastSpeechAt < 1600) return;
    this.lastSpeechAt = now;
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.SpeechSynthesisUtterance) {
        if (priority) window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'en-US';
        u.rate = rate;
        u.pitch = pitch;
        u.volume = 0.92;
        window.speechSynthesis.speak(u);
      }
    } catch (_) {}
  }

  // ========================
  // UI & CABIN SOUNDS
  // ========================
  playClick() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = this.mode === 'realistic' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(this.mode === 'realistic' ? 880 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.045);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  playChime() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    if (this.mode === 'realistic' && !this.layers.cabin) return;
    const now = ctx.currentTime;
    // Authentic Boeing/Airbus cabin "Ding-Dong" (784Hz -> 622Hz or 988Hz)
    const freqs = this.mode === 'realistic' ? [784, 587.33] : [784, 988];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.18);
      gain.gain.setValueAtTime(0.11, now + idx * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.18 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.18);
      osc.stop(now + idx * 0.18 + 0.56);
    });
  }

  playRadioSquelch() {
    const ctx = this.ensureCtx();
    if (!ctx || this.mode !== 'realistic' || !this.layers.cabin) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1850;
    bp.Q.value = 1.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.12);
  }

  // ========================
  // GPWS & COCKPIT WARNINGS
  // ========================
  playWarning() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.setValueAtTime(420, now + 0.09);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  playTerrainPullUp() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    if (this.mode !== 'realistic') {
      this.playWarning();
      return;
    }
    if (!this.layers.gpws) return;
    const now = ctx.currentTime;
    // Classic GPWS "WHOOP WHOOP" rising siren x2
    for (let i = 0; i < 2; i++) {
      const t0 = now + i * 0.34;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(420, t0);
      osc.frequency.exponentialRampToValueAtTime(1120, t0 + 0.24);
      gain.gain.setValueAtTime(0.11, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2200;
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.29);
    }
    this.speakCockpit('Terrain! Terrain! Pull up!', { rate: 1.12, pitch: 0.85, priority: true });
  }

  playSinkRate() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    if (this.mode !== 'realistic') {
      this.playWarning();
      return;
    }
    if (!this.layers.gpws) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.2);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
    this.speakCockpit('Sink rate! Pull up!', { rate: 1.1, pitch: 0.88, priority: true });
  }

  playStallAlert() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    if (this.mode !== 'realistic') {
      this.playWarning();
      return;
    }
    if (!this.layers.gpws) return;
    const now = ctx.currentTime;
    // Stick shaker mechanical rattle + cricket
    for (let i = 0; i < 8; i++) {
      const t0 = now + i * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(110 + (i % 2) * 35, t0);
      gain.gain.setValueAtTime(0.08, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.038);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.04);
    }
    this.speakCockpit('Stall! Stall!', { rate: 1.15, pitch: 0.9, priority: true });
  }

  playOverspeedClacker() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    if (this.mode !== 'realistic') {
      this.playWarning();
      return;
    }
    if (!this.layers.gpws) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const t0 = now + i * 0.08;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1350, t0);
      gain.gain.setValueAtTime(0.06, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.03);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.035);
    }
  }

  playAltitudeCallout(label) {
    if (this.mode !== 'realistic' || !this.layers.gpws) return;
    this.speakCockpit(label, { rate: 1.05, pitch: 0.92, priority: false });
  }

  // ========================
  // AIRCRAFT MECHANICAL SFX
  // ========================
  playEngineSpoolUp() {
    const ctx = this.ensureCtx();
    if (!ctx || this.mode !== 'realistic' || !this.layers.engine) return;
    const now = ctx.currentTime;
    // Turbine starter whine ramping up
    const whine = ctx.createOscillator();
    const wGain = ctx.createGain();
    whine.type = 'sine';
    whine.frequency.setValueAtTime(180, now);
    whine.frequency.exponentialRampToValueAtTime(1350, now + 1.6);
    wGain.gain.setValueAtTime(0.005, now);
    wGain.gain.linearRampToValueAtTime(0.055, now + 0.8);
    wGain.gain.exponentialRampToValueAtTime(0.001, now + 1.8);
    whine.connect(wGain);
    wGain.connect(ctx.destination);
    whine.start(now);
    whine.stop(now + 1.85);
  }

  playGearHydraulic() {
    const ctx = this.ensureCtx();
    if (!ctx || this.mode !== 'realistic' || !this.layers.engine) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.linearRampToValueAtTime(240, now + 0.4);
    osc.frequency.linearRampToValueAtTime(110, now + 0.9);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 1.0);
  }

  playFlapsMotor() {
    const ctx = this.ensureCtx();
    if (!ctx || this.mode !== 'realistic' || !this.layers.engine) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.linearRampToValueAtTime(410, now + 0.45);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  playTouchdownChirp() {
    const ctx = this.ensureCtx();
    if (!ctx || !this.layers.engine) return;
    const now = ctx.currentTime;
    // Rubber tire squeak + gear thump
    const chirp = ctx.createOscillator();
    const cGain = ctx.createGain();
    chirp.type = 'sine';
    chirp.frequency.setValueAtTime(1750, now);
    chirp.frequency.exponentialRampToValueAtTime(920, now + 0.14);
    cGain.gain.setValueAtTime(0.09, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    chirp.connect(cGain);
    cGain.connect(ctx.destination);
    chirp.start(now);
    chirp.stop(now + 0.16);

    const thump = ctx.createOscillator();
    const tGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(95, now);
    thump.frequency.exponentialRampToValueAtTime(34, now + 0.18);
    tGain.gain.setValueAtTime(0.22, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    thump.connect(tGain);
    tGain.connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.21);
  }

  playThunder() {
    const ctx = this.ensureCtx();
    if (!ctx || this.mode !== 'realistic' || !this.layers.airflow) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(220, now);
    lp.frequency.exponentialRampToValueAtTime(65, now + 1.4);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
    src.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 1.55);
  }

  playSuccess() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.08);
      gain.gain.setValueAtTime(0.09, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.33);
    });
  }

  playCrash() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const bufferSize = ctx.sampleRate * 0.9;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.3));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.35, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.9);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
    if (this.mode === 'realistic' && this.layers.gpws) {
      this.speakCockpit('Caution! Impact!', { rate: 1.0, pitch: 0.85, priority: true });
    }
  }

  // ========================
  // CONTINUOUS FLIGHT LOOPS
  // ========================
  startEngine() {
    const ctx = this.ensureCtx();
    if (!ctx || this.engineNodes || !this.layers.engine) return;

    this.playEngineSpoolUp();

    // Layer 1: Deep jet core rumble (sawtooth -> lowpass)
    const coreOsc = ctx.createOscillator();
    coreOsc.type = 'sawtooth';
    coreOsc.frequency.value = 54;
    const coreLp = ctx.createBiquadFilter();
    coreLp.type = 'lowpass';
    coreLp.frequency.value = 160;
    const coreGain = ctx.createGain();
    coreGain.gain.value = 0.02;
    coreOsc.connect(coreLp);
    coreLp.connect(coreGain);
    coreGain.connect(ctx.destination);
    coreOsc.start();

    // Layer 2: N1 fan turbine whine (sine)
    const fanOsc = ctx.createOscillator();
    fanOsc.type = 'sine';
    fanOsc.frequency.value = 260;
    const fanGain = ctx.createGain();
    fanGain.gain.value = 0.008;
    fanOsc.connect(fanGain);
    fanGain.connect(ctx.destination);
    fanOsc.start();

    // Layer 3: Jet exhaust roar (filtered noise)
    const exhaustSrc = ctx.createBufferSource();
    exhaustSrc.buffer = this.noiseBuffer;
    exhaustSrc.loop = true;
    const exhaustLp = ctx.createBiquadFilter();
    exhaustLp.type = 'lowpass';
    exhaustLp.frequency.value = 280;
    const exhaustGain = ctx.createGain();
    exhaustGain.gain.value = 0.02;
    exhaustSrc.connect(exhaustLp);
    exhaustLp.connect(exhaustGain);
    exhaustGain.connect(ctx.destination);
    exhaustSrc.start();

    this.engineNodes = { coreOsc, coreLp, coreGain, fanOsc, fanGain, exhaustSrc, exhaustLp, exhaustGain };
  }

  ensureAirflow() {
    const ctx = this.ensureCtx();
    if (!ctx || this.mode !== 'realistic' || !this.layers.airflow || this.airflowNodes) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 520;
    bp.Q.value = 0.65;
    const gain = ctx.createGain();
    gain.gain.value = 0.001;
    src.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    this.airflowNodes = { src, bp, gain };
  }

  ensureRain() {
    const ctx = this.ensureCtx();
    if (!ctx || this.mode !== 'realistic' || !this.layers.airflow || this.rainNodes) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2400;
    const gain = ctx.createGain();
    gain.gain.value = 0.001;
    src.connect(hp);
    hp.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    this.rainNodes = { src, hp, gain };
  }

  updateFlightAmbience({ thrustPct, airspeedKt, spoilersPct, inTurbulence, inStorm, raining }) {
    if (this.mode === 'muted') return;
    const ctx = this.ensureCtx();
    if (!ctx) return;

    // Engine update
    if (this.layers.engine) {
      if (!this.engineNodes && thrustPct > 0) this.startEngine();
      if (this.engineNodes) {
        const t = thrustPct / 100;
        const n = this.engineNodes;
        const speedBonus = Math.min(35, airspeedKt * 0.07);
        n.coreOsc.frequency.setTargetAtTime(46 + t * 52 + speedBonus, ctx.currentTime, 0.1);
        n.coreLp.frequency.setTargetAtTime(140 + t * 260, ctx.currentTime, 0.1);
        n.coreGain.gain.setTargetAtTime(0.012 + t * 0.038, ctx.currentTime, 0.1);

        if (this.mode === 'realistic') {
          n.fanOsc.frequency.setTargetAtTime(240 + t * 680 + speedBonus * 4, ctx.currentTime, 0.12);
          n.fanGain.gain.setTargetAtTime(0.003 + t * 0.014, ctx.currentTime, 0.12);
          n.exhaustLp.frequency.setTargetAtTime(220 + t * 620, ctx.currentTime, 0.1);
          n.exhaustGain.gain.setTargetAtTime(0.01 + t * 0.085, ctx.currentTime, 0.1);
        } else {
          n.fanGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
          n.exhaustGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
        }
      }
    }

    // Airflow & Turbulence & Spoiler wind buffet
    if (this.mode === 'realistic' && this.layers.airflow) {
      this.ensureAirflow();
      if (this.airflowNodes) {
        const airFactor = Math.min(1, airspeedKt / 400);
        const spoilerBoost = (spoilersPct / 100) * 0.09;
        const turbBoost = inStorm ? 0.14 : inTurbulence ? 0.07 : 0;
        const freq = 380 + airFactor * 720 + (spoilersPct / 100) * 350 - (inTurbulence ? 180 : 0);
        const vol = 0.004 + airFactor * 0.075 + spoilerBoost + turbBoost;
        this.airflowNodes.bp.frequency.setTargetAtTime(Math.max(180, freq), ctx.currentTime, 0.12);
        this.airflowNodes.gain.gain.setTargetAtTime(vol, ctx.currentTime, 0.12);
      }

      if (raining || inStorm) {
        this.ensureRain();
        if (this.rainNodes) {
          this.rainNodes.gain.gain.setTargetAtTime(inStorm ? 0.09 : 0.045, ctx.currentTime, 0.2);
        }
      } else if (this.rainNodes) {
        this.rainNodes.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.2);
      }
    }
  }

  stopEngine() {
    if (!this.engineNodes) return;
    const n = this.engineNodes;
    ['coreOsc', 'fanOsc', 'exhaustSrc'].forEach(k => {
      try { n[k].stop(); } catch (_) {}
      try { n[k].disconnect(); } catch (_) {}
    });
    this.engineNodes = null;
  }

  stopAirflow() {
    if (!this.airflowNodes) return;
    try { this.airflowNodes.src.stop(); } catch (_) {}
    try { this.airflowNodes.src.disconnect(); } catch (_) {}
    this.airflowNodes = null;
  }

  stopRain() {
    if (!this.rainNodes) return;
    try { this.rainNodes.src.stop(); } catch (_) {}
    try { this.rainNodes.src.disconnect(); } catch (_) {}
    this.rainNodes = null;
  }

  stopAllLoops() {
    this.stopEngine();
    this.stopAirflow();
    this.stopRain();
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch (_) {}
  }
}

export const sound = new SoundEngine();
