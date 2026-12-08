// Soundscape prosedural Web Audio: efek seduhan, hujan, dan musik lofi tanpa file audio
const KEY = 'brewcraft_3d_audio';

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.s = { master: 0.7, sfx: 0.8, music: 0.5, musicOn: true };
    try { Object.assign(this.s, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (_) { /* abaikan */ }
    this.rainOn = false;
    this.step = 0;
    this.timer = null;
  }

  save() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch (_) { /* abaikan */ } }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    const c = this.ctx;
    this.master = c.createGain();
    this.sfxG = c.createGain();
    this.musicG = c.createGain();
    this.rainG = c.createGain();
    this.sfxG.connect(this.master);
    this.musicG.connect(this.master);
    this.rainG.connect(this.master);
    this.master.connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    const f = c.createBiquadFilter();
    src.buffer = this.noise;
    src.loop = true;
    f.type = 'bandpass';
    f.frequency.value = 3200;
    f.Q.value = 0.4;
    this.rainG.gain.value = 0;
    src.connect(f).connect(this.rainG);
    src.start();
    this.apply();
    this.timer = setInterval(() => this.beat(), 60000 / 76 / 2);
  }

  apply() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.s.master, t, 0.05);
    this.sfxG.gain.setTargetAtTime(this.s.sfx, t, 0.05);
    this.musicG.gain.setTargetAtTime(this.s.musicOn ? this.s.music * 0.6 : 0, t, 0.2);
    this.rainG.gain.setTargetAtTime(this.rainOn ? this.s.sfx * 0.22 : 0, t, 0.6);
  }

  set(key, value) { this.s[key] = value; this.save(); this.apply(); }
  setRain(on) { this.rainOn = on; this.apply(); }

  tone(freq, len, vol, type, dest, when = 0, end) {
    const c = this.ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    const t = c.currentTime + when;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (end) o.frequency.exponentialRampToValueAtTime(end, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + len + 0.05);
  }

  hiss(len, vol, freq, type = 'highpass', dest = this.sfxG) {
    const c = this.ctx;
    const src = c.createBufferSource();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    const t = c.currentTime;
    src.buffer = this.noise;
    f.type = type;
    f.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + len * 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(f).connect(g).connect(dest);
    src.start(t, Math.random());
    src.stop(t + len + 0.05);
  }

  play(name) {
    if (!this.ctx) return;
    if (name === 'espresso') { this.hiss(1.6, 0.18, 2500, 'bandpass'); this.tone(90, 1.4, 0.05, 'sine', this.sfxG); }
    else if (name === 'steam') this.hiss(1.4, 0.22, 4200);
    else if (name === 'clink') { this.tone(2400, 0.25, 0.06, 'sine', this.sfxG); this.tone(3100, 0.2, 0.04, 'sine', this.sfxG, 0.05); }
    else if (name === 'ding') { this.tone(880, 0.3, 0.07, 'triangle', this.sfxG); this.tone(1320, 0.4, 0.06, 'triangle', this.sfxG, 0.08); }
    else if (name === 'alert') { this.tone(300, 0.25, 0.1, 'square', this.sfxG); this.tone(220, 0.3, 0.1, 'square', this.sfxG, 0.2); }
    else if (name === 'pop') this.tone(520, 0.12, 0.08, 'sine', this.sfxG, 0, 760);
    else if (name === 'miss') this.tone(180, 0.25, 0.09, 'sawtooth', this.sfxG, 0, 90);
  }

  // Denyut lofi lembut: akor bergantian, kick dan hat tipis
  beat() {
    if (!this.ctx || !this.s.musicOn || this.ctx.state !== 'running') return;
    const s = this.step++ % 32;
    const chords = [[220, 261.6, 329.6, 392], [174.6, 220, 261.6, 329.6], [196, 246.9, 293.7, 349.2], [164.8, 196, 246.9, 293.7]];
    const ch = chords[Math.floor(s / 8)];
    if (s % 8 === 0) ch.forEach((f, i) => this.tone(f, 2.6, 0.05, 'triangle', this.musicG, i * 0.03));
    if (s % 4 === 0) this.tone(120, 0.2, 0.18, 'sine', this.musicG, 0, 45);
    if (s % 4 === 2) this.hiss(0.09, 0.05, 6000, 'highpass', this.musicG);
    if (s % 8 === 6) this.tone(ch[2] * 2, 0.35, 0.03, 'sine', this.musicG);
  }

  dispose() {
    clearInterval(this.timer);
    if (this.ctx) this.ctx.close();
    this.ctx = null;
  }
}
