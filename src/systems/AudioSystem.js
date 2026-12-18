// Audio: efek suara dan musik latar instrumental orisinal, seluruhnya disintesis dengan Web Audio API.
// Konteks audio hanya dibuat setelah interaksi pertama pengguna.

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12); // nomor MIDI -> Hz

// Melodi ceria (pentatonik C mayor). Setiap bar = 4 ketukan; angka = nada MIDI, 0 = diam.
const MELODY = [
  [72, 76, 79, 76],
  [77, 76, 74, 0],
  [79, 76, 79, 81],
  [79, 0, 76, 0],
  [72, 74, 76, 79],
  [77, 79, 77, 74],
  [76, 74, 72, 74],
  [72, 0, 0, 0],
];
const BASS = [48, 53, 55, 48, 48, 53, 55, 48]; // C F G C C F G C
const BPM = 108;

export class AudioSystem {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.musicOn = true;
    this.sfxOn = true;
    this.unlocked = false;
    this.loops = new Map();
    this.noiseBuffer = null;
    this.musicTimer = null;
    this.nextBeatTime = 0;
    this.beatIndex = 0;
    this.lastPlay = {};
  }

  get supported() {
    return typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext);
  }

  /** Dipanggil pada interaksi pengguna pertama. */
  unlock() {
    if (this.unlocked || !this.supported) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicOn ? 0.16 : 0;
      this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxOn ? 0.55 : 0;
      this.sfxGain.connect(this.master);
      // buffer noise putih
      const len = this.ctx.sampleRate * 1;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.unlocked = true;
      if (this.ctx.state === 'suspended') this.ctx.resume();
      this.startMusic();
    } catch {
      this.unlocked = false;
    }
  }

  setMusic(on) {
    this.musicOn = on;
    if (!this.unlocked) return;
    this.musicGain.gain.setTargetAtTime(on ? 0.16 : 0, this.ctx.currentTime, 0.08);
    if (on) this.startMusic();
  }

  setSfx(on) {
    this.sfxOn = on;
    if (!this.unlocked) return;
    this.sfxGain.gain.setTargetAtTime(on ? 0.55 : 0, this.ctx.currentTime, 0.05);
    if (!on) this.stopAllLoops();
  }

  get allOn() {
    return this.musicOn || this.sfxOn;
  }

  /** Tombol suara utama: nyalakan/matikan semuanya. */
  setAll(on) {
    this.setMusic(on);
    this.setSfx(on);
  }

  /** Dihentikan sementara ketika tab tidak aktif. */
  suspend() {
    if (!this.unlocked) return;
    this.stopMusicTimer();
    this.stopAllLoops();
    this.ctx.suspend();
  }

  resume() {
    if (!this.unlocked) return;
    this.ctx.resume();
    this.startMusic();
  }

  // ---------- bangunan dasar ----------
  _tone({ freq, type = 'sine', dur = 0.15, vol = 0.3, slideTo = null, delay = 0, attack = 0.008, dest = null }) {
    if (!this.unlocked || !this.sfxOn && !dest) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(dest || this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  _noise({ dur = 0.15, vol = 0.2, freq = 1500, q = 1, type = 'bandpass', slideTo = null, delay = 0 }) {
    if (!this.unlocked || !this.sfxOn) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t0);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(this.sfxGain);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  /** Batasi frekuensi pemutaran agar suara tidak menumpuk. */
  _ok(name, minGap) {
    const now = performance.now();
    if (this.lastPlay[name] && now - this.lastPlay[name] < minGap) return false;
    this.lastPlay[name] = now;
    return true;
  }

  // ---------- efek suara ----------
  play(name) {
    if (!this.unlocked || !this.sfxOn) return;
    switch (name) {
      case 'click':
        this._tone({ freq: 620, type: 'triangle', dur: 0.08, vol: 0.25, slideTo: 880 });
        break;
      case 'scoopPick':
        this._noise({ dur: 0.16, vol: 0.18, freq: 500, slideTo: 2400, q: 2 });
        this._tone({ freq: 320, type: 'sine', dur: 0.14, vol: 0.3, slideTo: 760, delay: 0.05 });
        break;
      case 'scoopPlace':
        this._tone({ freq: 220, type: 'sine', dur: 0.18, vol: 0.5, slideTo: 90 });
        this._noise({ dur: 0.08, vol: 0.12, freq: 800, q: 0.8 });
        break;
      case 'sprinkle':
        if (!this._ok('sprinkle', 90)) return;
        for (let i = 0; i < 4; i++) {
          this._noise({ dur: 0.03, vol: 0.12, freq: 4200 + Math.random() * 2500, type: 'highpass', delay: i * 0.035 });
        }
        break;
      case 'sauce':
        if (!this._ok('sauce', 140)) return;
        this._tone({ freq: 260 + Math.random() * 120, type: 'sine', dur: 0.16, vol: 0.14, slideTo: 520 + Math.random() * 120 });
        break;
      case 'lever':
        this._tone({ freq: 150, type: 'square', dur: 0.1, vol: 0.18, slideTo: 100 });
        break;
      case 'deco':
        this._tone({ freq: 520, type: 'sine', dur: 0.12, vol: 0.28, slideTo: 760 });
        this._tone({ freq: 780, type: 'sine', dur: 0.12, vol: 0.2, delay: 0.07 });
        break;
      case 'serve':
        this._tone({ freq: 392, type: 'triangle', dur: 0.12, vol: 0.28 });
        this._tone({ freq: 523, type: 'triangle', dur: 0.18, vol: 0.28, delay: 0.1 });
        break;
      case 'happy':
        [523, 659, 784, 1047].forEach((f, i) => this._tone({ freq: f, type: 'triangle', dur: 0.22, vol: 0.3, delay: i * 0.09 }));
        break;
      case 'star':
        this._tone({ freq: 1047, type: 'sine', dur: 0.3, vol: 0.28 });
        this._tone({ freq: 1568, type: 'sine', dur: 0.3, vol: 0.18, delay: 0.04 });
        break;
      case 'oops':
        this._tone({ freq: 440, type: 'sine', dur: 0.2, vol: 0.25, slideTo: 330 });
        this._tone({ freq: 392, type: 'sine', dur: 0.26, vol: 0.2, slideTo: 294, delay: 0.14 });
        break;
      case 'pop':
        this._tone({ freq: 480, type: 'sine', dur: 0.07, vol: 0.25, slideTo: 900 });
        break;
      case 'undo':
        this._tone({ freq: 600, type: 'triangle', dur: 0.12, vol: 0.22, slideTo: 380 });
        break;
      case 'whoosh':
        this._noise({ dur: 0.25, vol: 0.12, freq: 600, slideTo: 2200, q: 0.9 });
        break;
      case 'bell':
        this._tone({ freq: 1320, type: 'sine', dur: 0.5, vol: 0.2 });
        this._tone({ freq: 1760, type: 'sine', dur: 0.5, vol: 0.12, delay: 0.02 });
        break;
      case 'levelComplete': {
        const seq = [523, 659, 784, 1047, 784, 1047, 1319];
        seq.forEach((f, i) => this._tone({ freq: f, type: 'triangle', dur: 0.3, vol: 0.32, delay: i * 0.13 }));
        [262, 330, 392].forEach((f) => this._tone({ freq: f, type: 'sine', dur: 1.1, vol: 0.18, delay: 0.9 }));
        break;
      }
      default:
        break;
    }
  }

  /** Suara bergulir (mesin soft serve). */
  startLoop(name) {
    if (!this.unlocked || !this.sfxOn || this.loops.has(name)) return;
    const t0 = this.ctx.currentTime;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.15);
    g.connect(this.sfxGain);
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 62;
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 9;
    lfoGain.gain.value = 10;
    lfo.connect(lfoGain).connect(osc.frequency);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 380;
    osc.connect(lp).connect(g);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const nf = this.ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 900;
    const ng = this.ctx.createGain();
    ng.gain.value = 0.25;
    src.connect(nf).connect(ng).connect(g);
    osc.start();
    lfo.start();
    src.start();
    this.loops.set(name, { g, osc, lfo, src });
  }

  stopLoop(name) {
    const l = this.loops.get(name);
    if (!l || !this.unlocked) return;
    const t = this.ctx.currentTime;
    l.g.gain.cancelScheduledValues(t);
    l.g.gain.setTargetAtTime(0.0001, t, 0.05);
    const stopAt = t + 0.3;
    try {
      l.osc.stop(stopAt);
      l.lfo.stop(stopAt);
      l.src.stop(stopAt);
    } catch {
      /* sudah berhenti */
    }
    this.loops.delete(name);
  }

  stopAllLoops() {
    for (const k of [...this.loops.keys()]) this.stopLoop(k);
  }

  // ---------- musik latar ----------
  startMusic() {
    if (!this.unlocked || !this.musicOn || this.musicTimer) return;
    this.nextBeatTime = this.ctx.currentTime + 0.1;
    this.musicTimer = setInterval(() => this._scheduleMusic(), 120);
  }

  stopMusicTimer() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  _scheduleMusic() {
    if (!this.unlocked || !this.musicOn) return;
    const beat = 60 / BPM;
    while (this.nextBeatTime < this.ctx.currentTime + 0.35) {
      const bar = Math.floor(this.beatIndex / 4) % MELODY.length;
      const inBar = this.beatIndex % 4;
      const note = MELODY[bar][inBar];
      const t = this.nextBeatTime;
      if (note) this._musicTone(NOTE(note), t, beat * 0.9, 'triangle', 0.5);
      if (inBar === 0) this._musicTone(NOTE(BASS[bar]), t, beat * 1.8, 'sine', 0.7);
      if (inBar === 2) this._musicTone(NOTE(BASS[bar] + 7), t, beat * 0.9, 'sine', 0.35);
      // pernapasan hi-hat lembut
      this._musicHat(t + beat / 2, 0.05);
      this.nextBeatTime += beat;
      this.beatIndex += 1;
    }
  }

  _musicTone(freq, t0, dur, type, vol) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.musicGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  _musicHat(t0, vol) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7000;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.05);
    src.connect(f).connect(g).connect(this.musicGain);
    src.start(t0);
    src.stop(t0 + 0.08);
  }
}
