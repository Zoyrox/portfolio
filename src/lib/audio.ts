// Suoni generati con Web Audio (nessun file, nessuna licenza). Partono solo dopo la prima interazione.
type Ctx = AudioContext;

const KEY = 'portfolio:muted';
const KEY_VOL = 'portfolio:volume';
const KEY_AMB = 'portfolio:ambient';

class SoundEngine {
  private ctx: Ctx | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private proj: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  muted = false;
  volume = 0.85;
  ambient = true;
  private amb: { src: AudioBufferSourceNode; gain: GainNode; lfo: OscillatorNode; osc: OscillatorNode } | null = null;
  private listeners = new Set<() => void>();
  private armed = false;

  constructor() {
    if (typeof window === 'undefined') return;
    try {
      this.muted = localStorage.getItem(KEY) === '1';
      const v = parseFloat(localStorage.getItem(KEY_VOL) ?? '');
      if (!Number.isNaN(v)) this.volume = Math.min(1, Math.max(0, v));
      this.ambient = localStorage.getItem(KEY_AMB) !== '0';
    } catch {}
    // fuori dal sito (altra scheda, altra app, schermo bloccato): tutto in silenzio
    const sync = () => {
      const c = this.ctx;
      if (!c) return;
      if (document.hidden) void c.suspend().catch(() => {});
      else void c.resume().catch(() => {});
    };
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pagehide', () => void this.ctx?.suspend().catch(() => {}));
    window.addEventListener('pageshow', sync);
    window.addEventListener('blur', () => {
      if (document.hidden) sync();
    });
  }

  /** Registra l'ascolto della prima interazione utente (richiesto dai browser per l'audio). */
  arm() {
    if (this.armed || typeof window === 'undefined') return;
    this.armed = true;
    const start = () => {
      this.ensure();
      ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach((e) => window.removeEventListener(e, start));
    };
    ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach((e) => window.addEventListener(e, start, { passive: true }));
  }

  private ensure(): Ctx | null {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume();
      return this.ctx;
    }
    const first = true;
    void first;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;
    this.master.connect(this.ctx.destination);
    // buffer di rumore bianco riutilizzabile
    const len = this.ctx.sampleRate * 2;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    queueMicrotask(() => this.startAmbient());
    return this.ctx;
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  setMuted(m: boolean) {
    this.muted = m;
    try {
      localStorage.setItem(KEY, m ? '1' : '0');
    } catch {}
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.02);
    this.listeners.forEach((f) => f());
  }

  /** Volume generale 0..1 (ricordato). */
  setVolume(v: number) {
    this.volume = Math.min(1, Math.max(0, v));
    try {
      localStorage.setItem(KEY_VOL, String(this.volume));
    } catch {}
    if (this.master && this.ctx && !this.muted) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    this.listeners.forEach((f) => f());
  }

  /** Ronzio di fondo del proiettore, molto leggero (attivabile/disattivabile). */
  setAmbient(on: boolean) {
    this.ambient = on;
    try {
      localStorage.setItem(KEY_AMB, on ? '1' : '0');
    } catch {}
    if (on) this.startAmbient();
    else this.stopAmbient();
    this.listeners.forEach((f) => f());
  }

  startAmbient() {
    const c = this.ctx;
    if (!c || !this.master || !this.noise || !this.ambient || this.amb) return;
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 220;
    const mod = c.createGain();
    mod.gain.value = 0.7;
    const lfo = c.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 24; // 24 fotogrammi al secondo
    const lg = c.createGain();
    lg.gain.value = 0.3;
    lfo.connect(lg).connect(mod.gain);
    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 50;
    const og = c.createGain();
    og.gain.value = 0.35;
    osc.connect(og);
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.05, t + 2.5);
    src.connect(lp).connect(mod).connect(gain);
    og.connect(gain);
    gain.connect(this.master);
    src.start(t);
    lfo.start(t);
    osc.start(t);
    this.amb = { src, gain, lfo, osc };
  }

  stopAmbient() {
    const c = this.ctx;
    if (!c || !this.amb) return;
    const { src, gain, lfo, osc } = this.amb;
    const t = c.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setTargetAtTime(0.0001, t, 0.2);
    src.stop(t + 1);
    lfo.stop(t + 1);
    osc.stop(t + 1);
    this.amb = null;
  }

  /** Scatto della pellicola: un "clac" secco con un colpo grave. */
  tick() {
    const c = this.ctx;
    if (!c || !this.master || !this.noise || this.muted) return;
    const t = c.currentTime;
    const n = c.createBufferSource();
    n.buffer = this.noise;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1700 + Math.random() * 500;
    bp.Q.value = 1.4;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.28, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    n.connect(bp).connect(g).connect(this.master);
    n.start(t, Math.random(), 0.07);
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(55, t + 0.07);
    const og = c.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.22, t + 0.004);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(og).connect(this.master);
    o.start(t);
    o.stop(t + 0.1);
  }

  /** Otturatore di una macchina fotografica: due scatti ravvicinati. */
  shutter() {
    const c = this.ctx;
    if (!c || !this.master || !this.noise || this.muted) return;
    const t = c.currentTime;
    [0, 0.075].forEach((dt, i) => {
      const n = c.createBufferSource();
      n.buffer = this.noise;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = i ? 2300 : 3200;
      bp.Q.value = 1.1;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t + dt);
      g.gain.exponentialRampToValueAtTime(0.3, t + dt + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.04);
      n.connect(bp).connect(g).connect(this.master!);
      n.start(t + dt, Math.random(), 0.06);
      const o = c.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(i ? 150 : 210, t + dt);
      o.frequency.exponentialRampToValueAtTime(70, t + dt + 0.05);
      const og = c.createGain();
      og.gain.setValueAtTime(0.0001, t + dt);
      og.gain.exponentialRampToValueAtTime(0.16, t + dt + 0.003);
      og.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.07);
      o.connect(og).connect(this.master!);
      o.start(t + dt);
      o.stop(t + dt + 0.08);
    });
  }

  /** Diapositiva che scatta nel proiettore a carosello: motorino breve + scatto secco. */
  slide() {
    const c = this.ctx;
    if (!c || !this.master || !this.noise || this.muted) return;
    const t = c.currentTime;
    const o = c.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(95, t);
    o.frequency.linearRampToValueAtTime(150, t + 0.09);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 600;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    o.connect(lp).connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.12);
    const n = c.createBufferSource();
    n.buffer = this.noise;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    bp.Q.value = 2;
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.0001, t + 0.1);
    ng.gain.exponentialRampToValueAtTime(0.32, t + 0.103);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    n.connect(bp).connect(ng).connect(this.master);
    n.start(t + 0.1, Math.random(), 0.08);
  }

  /** Ciak: due assi di legno che si chiudono. */
  clap() {
    const c = this.ctx;
    if (!c || !this.master || !this.noise || this.muted) return;
    const t = c.currentTime;
    const n = c.createBufferSource();
    n.buffer = this.noise;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1100;
    bp.Q.value = 0.9;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.55, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    n.connect(bp).connect(g).connect(this.master);
    n.start(t, Math.random(), 0.15);
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(240, t);
    o.frequency.exponentialRampToValueAtTime(90, t + 0.08);
    const og = c.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.3, t + 0.003);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(og).connect(this.master);
    o.start(t);
    o.stop(t + 0.14);
  }

  /** Ronzio del proiettore (rumore filtrato modulato a 24 Hz), da fermare con stopProjector. */
  startProjector() {
    const c = this.ensure();
    if (!c || !this.master || !this.noise || this.muted || this.proj) return;
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    const mod = c.createGain();
    mod.gain.value = 0.5;
    const lfo = c.createOscillator();
    lfo.type = 'square';
    lfo.frequency.value = 24;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 0.5;
    lfo.connect(lfoGain).connect(mod.gain);
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.16, t + 0.25);
    src.connect(lp).connect(mod).connect(gain).connect(this.master);
    src.start(t);
    lfo.start(t);
    this.proj = { src, gain };
    (this.proj as unknown as { lfo: OscillatorNode }).lfo = lfo;
  }

  stopProjector(fade = 0.25) {
    const c = this.ctx;
    if (!c || !this.proj) return;
    const { src, gain } = this.proj;
    const lfo = (this.proj as unknown as { lfo: OscillatorNode }).lfo;
    const t = c.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0002), t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + fade);
    src.stop(t + fade + 0.02);
    lfo.stop(t + fade + 0.02);
    this.proj = null;
  }

  /** Lampo finale: soffio di rumore che sale e un colpo grave. */
  flash() {
    const c = this.ctx;
    if (!c || !this.master || !this.noise || this.muted) return;
    const t = c.currentTime;
    const n = c.createBufferSource();
    n.buffer = this.noise;
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(400, t);
    hp.frequency.exponentialRampToValueAtTime(5000, t + 0.25);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    n.connect(hp).connect(g).connect(this.master);
    n.start(t, 0, 0.4);
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(90, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.3);
    const og = c.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(og).connect(this.master);
    o.start(t);
    o.stop(t + 0.4);
  }
}

export const sound = new SoundEngine();
