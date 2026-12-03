// Musik dan sorak penonton disintesis langsung di browser: tanpa file audio dan bebas lisensi pihak lain
const KEY = 'stagecraft_muted';

export function createShowAudio() {
  let ctx = null;
  let master = null;
  let crowd = null;
  let noise = null;
  let timer = null;
  let step = 0;
  let level = 0.5;
  let phase = 0;
  let tempo = 112;
  let muted = false;
  try { muted = localStorage.getItem(KEY) === '1'; } catch (_) {}

  function tone(freq, time, length, volume, type = 'sine', end) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, time);
    if (end) o.frequency.exponentialRampToValueAtTime(end, time + length);
    g.gain.setValueAtTime(volume, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + length);
    o.connect(g).connect(master);
    o.start(time);
    o.stop(time + length);
  }

  function burst(time, length, volume, frequency, type = 'highpass') {
    const src = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    src.buffer = noise;
    f.type = type;
    f.frequency.value = frequency;
    g.gain.setValueAtTime(0.001, time);
    g.gain.exponentialRampToValueAtTime(volume, time + Math.min(0.25, length * 0.25));
    g.gain.exponentialRampToValueAtTime(0.001, time + length);
    src.connect(f).connect(g).connect(master);
    src.start(time, Math.random());
    src.stop(time + length);
  }

  function beat() {
    const t = ctx.currentTime + 0.02;
    const s = step++ % 32;
    const roots = [55, 43.65, 65.41, 49];
    const root = roots[Math.floor(s / 8)];
    if (phase > 0) {
      if (s % 4 === 0) tone(130, t, 0.22, 0.5, 'sine', 42);
      if (s % 8 === 4) burst(t, 0.16, 0.16, 1800);
      if (s % 2 === 1) burst(t, 0.05, 0.05, 7000);
      if (s % 2 === 0) tone(root * 2, t, 0.2, 0.07, 'sawtooth');
    }
    if (s % 8 === 0) [4, 5, 6].forEach((m) => tone(root * m, t, 1.8, 0.022, 'triangle'));
    if (phase >= 2 && s % 4 === 2) tone(root * [8, 10, 12, 16][Math.floor(Math.random() * 4)], t, 0.28, 0.04, 'square');
  }

  return {
    get muted() { return muted; },
    start(genre) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      this.stop();
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.7;
      master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      crowd = ctx.createGain();
      src.buffer = noise;
      src.loop = true;
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;
      crowd.gain.value = 0.04;
      src.connect(filter).connect(crowd).connect(master);
      src.start();
      const g = String(genre || '').toLowerCase();
      tempo = /rock|metal|punk|edm|dj|house/.test(g) ? 132 : /jazz|akustik|folk|orkes|classic/.test(g) ? 88 : 112;
      step = 0;
      ctx.resume();
      timer = setInterval(beat, 30000 / tempo);
    },
    intensity(value, nextPhase) {
      level = value;
      phase = nextPhase;
      if (ctx) crowd.gain.setTargetAtTime(0.02 + level * level * 0.13, ctx.currentTime, 0.4);
    },
    cheer() {
      if (ctx) burst(ctx.currentTime + 0.01, 1.5, 0.12 + level * 0.12, 1100, 'bandpass');
    },
    toggle() {
      muted = !muted;
      try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch (_) {}
      if (master) master.gain.value = muted ? 0 : 0.7;
      return muted;
    },
    stop() {
      clearInterval(timer);
      if (ctx) ctx.close();
      ctx = null;
    }
  };
}
