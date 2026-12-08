// Titik masuk BrewCraft 3D: merangkai simulasi, tampilan 3D, UI, audio, dan penyimpanan
import * as THREE from 'three';
import { GAME, WEATHER } from './gameData.js?v=2';
import { Game } from './economyState.js?v=2';
import { BaristaEngine } from './baristaEngine.js?v=2';
import { CustomerSystem } from './customerSystem.js?v=2';
import { SceneManager } from './sceneManager.js?v=2';
import { CafeBuilder } from './cafeBuilder.js?v=2';
import { PeopleView } from './peopleView.js?v=2';
import { AudioEngine } from './audioEngine.js?v=2';
import { SupabaseService } from './supabaseService.js?v=2';
import { UI } from './uiController.js?v=2';
import { dims } from './cafeLayout.js?v=2';

class App {
  constructor() {
    this.game = new Game();
    this.audio = new AudioEngine();
    this.store = new SupabaseService();
    this.raycaster = new THREE.Raycaster();
    this.sm = new SceneManager(document.getElementById('stage'));
    this.cafe = new CafeBuilder(this.sm);
    this.bar = new BaristaEngine(this.game);
    this.cust = null;
    this.people = new PeopleView(this.sm, this.game, null, this.bar);
    this.ui = new UI(this);
    this.started = false;
    this.last = performance.now();
    this.uiAt = 0;
    this.saveAt = 0;
  }

  async init() {
    await this.loadConfig();
    await this.store.init();
    this.ui.init();
    this.sm.registerUpdatable((t, dt) => this.cafe.update(t, dt));
    this.sm.registerUpdatable(() => this.step());
    this.wire();
    this.sm.setDims(12, 9);
    this.sm.goTo('overview', true);
    this.sm.start();
    window.addEventListener('beforeunload', () => this.autosave());
    this.ui.showStart();
    const sp = document.getElementById('splash');
    if (sp) { setTimeout(() => sp.classList.add('gone'), 450); setTimeout(() => sp.remove(), 1300); }
  }

  // Konfigurasi Supabase hanya dibaca saat runtime dari endpoint server, tidak ada kunci di kode klien
  async loadConfig() {
    try {
      const r = await fetch('/api/brewcraft-config', { cache: 'no-store' });
      if (r.ok) window.BREWCRAFT_CONFIG = await r.json();
    } catch (_) { /* mode lokal */ }
  }

  wire() {
    const g = this.game;
    g.on((t, d) => {
      if (t === 'rebuild') this.rebuildWorld();
      else if (t === 'layout') { this.cafe.buildFurniture(g.state); if (this.cust) this.cust.rebuild(); }
      else if (t === 'sale') this.audio.play('ding');
      else if (t === 'orderReady') this.audio.play('clink');
      else if (t === 'brew') this.audio.play(d && d.recipe && d.recipe.milk !== 'none' ? 'steam' : 'espresso');
      else if (t === 'breakdown') this.audio.play('alert');
      else if (t === 'settled') { this.cafe.running = false; this.ui.setSpeed(0); this.audio.setRain(false); this.ui.showSettlement(d); this.store.logDay(g.state, d); this.autosave(); }
      else if (t === 'open') { this.cafe.running = true; this.ui.setSpeed(1); }
      else if (t === 'weather') this.syncEnv();
    });
  }

  rebuildWorld0() {
    const s = this.game.state;
    const { W, D } = dims(s.tier);
    this.sm.setDims(W, D);
    this.cafe.build(s);
  }

  rebuildWorld() {
    const s = this.game.state;
    const { W, D } = dims(s.tier);
    this.sm.setDims(W, D);
    this.cafe.build(s);
    if (this.cust) this.cust.rebuild();
    this.syncEnv();
  }

  syncEnv() {
    const s = this.game.state;
    if (!s) return;
    const open = s.phase === 'OPEN';
    const hour = open ? this.game.hour : s.phase === 'PREP' ? 7 : 21;
    const w = open ? s.weather : s.forecast;
    this.sm.setTime(hour, w);
    this.audio.setRain(open && w === 'HUJAN');
  }

  begin() {
    this.started = false;
    this.bar.reset();
    this.rebuildWorld0();
    this.cust = new CustomerSystem(this.game, this.bar);
    this.people.cust = this.cust;
    this.started = true;
    this.rebuildWorld();
    this.sm.goTo('overview', true);
    this.sm.snap();
    this.ui.setSpeed(0);
    this.ui.setTab('home');
    this.ui.renderTab();
  }

  startNew(opts) {
    this.game.newGame(opts);
    this.begin();
    this.ui.toast('Selamat datang! Pesan stok dan atur menu sebelum membuka kedai.', 'success');
  }

  loadSlot(n) {
    const data = this.store.loadLocal(n);
    if (!data) { this.ui.toast('Slot kosong', 'warning'); return false; }
    try { this.game.load(data); } catch (e) { this.ui.toast('Data simpan rusak', 'error'); return false; }
    if (this.game.state.phase === 'OPEN') this.game.state.phase = 'PREP';
    this.begin();
    this.ui.toast('Game dimuat', 'success');
    return true;
  }

  async save(slot, manual) {
    const s = this.game.state;
    if (!s) return;
    const ok = this.store.saveLocal(slot, s);
    let cloud = false;
    if (this.store.client) cloud = await this.store.saveCloud(slot, s, this.game.netWorth());
    if (manual) this.ui.toast(ok ? (cloud ? 'Tersimpan lokal dan cloud' : 'Tersimpan di perangkat') : 'Gagal menyimpan', ok ? 'success' : 'error');
    if (this.store.client) this.store.submitScore(s, this.game.netWorth());
  }

  autosave() {
    const s = this.game.state;
    if (s && this.started && s.phase !== 'OPEN') this.store.saveLocal(0 + 1, s);
  }

  dayButton() {
    const s = this.game.state;
    if (!s || this.ui.modalOpen) return;
    this.audio.init();
    if (s.phase === 'PREP') {
      this.ui.cancelPlace();
      this.cust.reset();
      this.bar.reset();
      this.game.startDay();
      this.syncEnv();
    } else if (s.phase === 'OPEN') {
      if (window.confirm('Tutup kedai sekarang dan hitung settlement?')) this.finishDay();
    }
  }

  finishDay() {
    this.cust.closeAll();
    this.game.closeDay();
  }

  nextDay() {
    this.game.nextDay();
    this.cust.reset();
    this.bar.reset();
    this.syncEnv();
    this.ui.renderTab();
  }

  // Dipanggil tiap frame render
  step() {
    const now = performance.now();
    const dt = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    const s = this.game.state;
    if (!s || !this.started) return;
    if (s.phase === 'OPEN' && !this.ui.modalOpen && this.ui.speed > 0 && !this.ui.place) {
      let dMin = dt * 2 * this.ui.speed;
      while (dMin > 0 && this.game.state.phase === 'OPEN') {
        const d = Math.min(dMin, 0.5);
        this.bar.update(d);
        this.cust.update(d);
        const end = this.game.tickClock(d);
        dMin -= d;
        if (end) { this.finishDay(); break; }
      }
      this.syncEnv();
    }
    if (now - this.uiAt > 250) { this.uiAt = now; this.ui.tick(now); }
    if (now - this.saveAt > 30000) { this.saveAt = now; this.autosave(); }
  }
}

const app = new App();
window.__brewcraft = app;
app.init().catch((e) => { console.error(e); const el = document.getElementById('boot-error'); if (el) { el.textContent = 'Gagal memuat BrewCraft 3D: ' + e.message; el.classList.remove('hidden'); } const sp = document.getElementById('splash'); if (sp) sp.remove(); });
