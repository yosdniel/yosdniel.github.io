// Antarmuka: HUD, panel manajemen, mode dekorasi, mini-game barista, modal, dan grafik
import {
  GAME, PHASES, DIFFICULTY, SCENARIOS, ITEMS, SUPPLIERS, BEANS, ROASTS, MILKS, SWEETS, TOPPINGS, BASES, WEATHER, EQUIPMENT, ROLES, SHIFTS, THEMES, SKINS, FURNITURE, TIERS, PROMOS, PERSONAS
} from './gameData.js?v=2';
import { analyzeRecipe, idr, esc, clamp, beanFresh } from './economyState.js?v=2';
import { stagesFor, STAGE_LABEL } from './baristaEngine.js?v=2';
import { canPlace, footprint, dims } from './cafeLayout.js?v=2';

const TABS = [['home', '🏠', 'Ringkasan'], ['menu', '☕', 'Menu'], ['stock', '📦', 'Stok'], ['staff', '👥', 'Staf'], ['equip', '🛠️', 'Alat'], ['decor', '🛋️', 'Dekor'], ['biz', '📈', 'Bisnis'], ['stats', '📊', 'Analitik']];
const opts = (obj, sel) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(v.name || v.label)}</option>`).join('');
const bar = (v, cls = '') => `<div class="bc-bar ${cls}"><i style="width:${clamp(v, 0, 100)}%"></i></div>`;
const stars = (r) => '★'.repeat(Math.round(r)) + '☆'.repeat(5 - Math.round(r));

export class UI {
  constructor(app) {
    this.app = app;
    this.game = app.game;
    this.tab = 'home';
    this.cashShown = 0;
    this.feedN = 0;
    this.speed = 1;
    this.modalOpen = false;
    this.draft = null;
    this.place = null;
    this.sel = -1;
    this.slot = 1;
    this.modalEl = null;
    this.lastRender = 0;
  }

  $(id) { return document.getElementById(id); }

  init() {
    const $ = (id) => this.$(id);
    $('tabs').innerHTML = TABS.map(([id, ic, label]) => `<button class="bc-tab" data-tab="${id}"><span>${ic}</span>${label}</button>`).join('');
    $('tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) this.setTab(b.dataset.tab); });
    document.querySelectorAll('[data-speed]').forEach((b) => b.addEventListener('click', () => this.setSpeed(Number(b.dataset.speed))));
    document.querySelectorAll('[data-cam]').forEach((b) => b.addEventListener('click', () => { this.app.sm.goTo(b.dataset.cam); this.app.sm.setTour(false); this.syncTour(); }));
    $('btn-tour').addEventListener('click', () => { this.app.sm.setTour(!this.app.sm.tour.on); this.syncTour(); });
    this.app.sm.onTourChange = () => this.syncTour();
    $('btn-day').addEventListener('click', () => this.app.dayButton());
    $('btn-settings').addEventListener('click', () => this.showSettings());
    $('dock-toggle').addEventListener('click', () => { $('dock').classList.toggle('collapsed'); });
    $('dock').addEventListener('click', (e) => this.onDockClick(e));
    $('dock').addEventListener('input', (e) => this.onDockInput(e));
    $('dock').addEventListener('change', (e) => this.onDockInput(e, true));
    $('tickets').addEventListener('click', (e) => { const b = e.target.closest('[data-ticket]'); if (b) this.openMini(Number(b.dataset.ticket)); });
    $('place-bar').addEventListener('click', (e) => this.onPlaceBar(e));
    const cv = this.app.sm.renderer.domElement;
    cv.addEventListener('pointermove', (e) => this.onPointer(e, 'move'));
    cv.addEventListener('pointerdown', (e) => { this._down = [e.clientX, e.clientY]; this.onPointer(e, 'down'); });
    cv.addEventListener('pointerup', (e) => { if (this._down && Math.hypot(e.clientX - this._down[0], e.clientY - this._down[1]) < 6) this.onPointer(e, 'click'); });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.cancelPlace();
      if ((e.key === 'r' || e.key === 'R') && this.place) this.rotatePlace();
      if (e.key === ' ' && this.mini) { e.preventDefault(); this.miniTap(); }
    });
    this.game.on((t, d) => { if (t === 'toast') this.toast(d.msg, d.kind); });
    window.addEventListener('keydown', (e) => this.onKey(e));
    this.game.on((t, d) => this.onGameEvent(t, d));
    this.setTab('home');
  }

  onKey(e) {
    const tg = e.target && e.target.tagName;
    if (this.modalOpen || /INPUT|SELECT|TEXTAREA/.test(tg || '') || e.ctrlKey || e.metaKey) return;
    if (e.key === '1' || e.key === '2' || e.key === '3') this.setSpeed(Number(e.key));
    else if (e.key === ' ') { e.preventDefault(); this.setSpeed(this.speed ? 0 : 1); }
    else if (e.key === 'Tab') { e.preventDefault(); this.$('dock').classList.toggle('collapsed'); }
    else if (e.key === 'c' || e.key === 'C') { const o = ['overview', 'bar', 'dining', 'roastery', 'street']; const i = o.indexOf(this.app.sm.currentPreset); this.app.sm.goTo(o[(i + 1) % o.length]); this.app.sm.setTour(false); this.syncTour(); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const ids = TABS.map((t) => t[0]); const i = ids.indexOf(this.tab); this.setTab(ids[(i + (e.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length]); }
  }

  // ---------- Feed aktivitas, popup uang, pencapaian ----------
  feed(icon, html, cls = '') {
    const box = this.$('feed');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'bc-feed-item ' + cls;
    el.innerHTML = `<span>${icon}</span><span>${html}</span>`;
    box.appendChild(el);
    while (box.children.length > 9) box.firstChild.remove();
    this.feedN++;
    const n = this.$('feed-n');
    if (n) n.textContent = this.feedN + ' event';
  }

  floatText(text, cls = '') {
    const el = document.createElement('div');
    el.className = 'bc-float ' + cls;
    el.textContent = text;
    const hud = this.$('hud-cash').getBoundingClientRect();
    el.style.left = hud.left + Math.random() * 40 + 'px';
    el.style.top = hud.bottom + 6 + 'px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1700);
  }

  onGameEvent(t, d) {
    if (t === 'sale' && d) {
      const who = d.c && d.c.P ? `${d.c.P.icon} ${esc(d.c.P.name)}` : 'Pelanggan';
      this.feed('💰', `${who} membayar <b>${idr(d.bill)}</b>`, 'pos');
      this.floatText('+' + idr(d.bill), 'money');
    } else if (t === 'orderReady' && d && d.recipe) this.feed('🥤', `<b>${esc(d.recipe.name)}</b> siap diambil`, d.vip ? 'vip' : '');
    else if (t === 'breakdown') this.feed('⚠️', `<b>${esc(EQUIPMENT[d] ? EQUIPMENT[d].name : 'Alat')}</b> rusak!`, 'neg');
    else if (t === 'open') { this.$('feed').innerHTML = ''; this.feed('🔔', '<b>Kedai dibuka.</b> Selamat berjualan!'); }
    else if (t === 'settled') this.feed('📒', 'Settlement selesai');
    else if (t === 'toast' && d && d.kind === 'warning') this.feed('📢', esc(d.msg), 'neg');
  }

  achievements() {
    const g = this.game;
    const s = g.state;
    const logs = s.logs || [];
    const best = Math.max(0, ...logs.map((l) => l.net));
    return [
      ['first', '🎉', 'Hari Pertama', 'Selesaikan hari pertama', () => logs.length >= 1],
      ['week', '📅', 'Seminggu Buka', 'Bertahan 7 hari', () => logs.length >= 7],
      ['profit', '💵', 'Untung Besar', 'Laba bersih ≥ Rp 3 juta dalam sehari', () => best >= 3000000],
      ['rep3', '⭐', 'Bintang Tiga', 'Reputasi ★3', () => s.rep >= 3],
      ['rep45', '🌟', 'Favorit Kota', 'Reputasi ★4,5', () => s.rep >= 4.5],
      ['crowd', '👥', 'Ramai Banget', 'Layani 150 pelanggan sehari', () => logs.some((l) => l.served >= 150)],
      ['tier2', '🏢', 'Naik Kelas', 'Ekspansi kedai', () => s.tier >= 2],
      ['roast', '🔥', 'Roaster Sejati', 'Buka roastery', () => s.roastery.owned],
      ['qris', '📱', 'Digital', 'Aktifkan QRIS', () => s.channels.qris],
      ['branch', '🏬', 'Jaringan', 'Buka cabang pertama', () => s.branches >= 1],
      ['zero', '♻️', 'Zero Waste', 'Hari tanpa limbah', () => logs.some((l) => l.waste === 0 && l.served > 20)],
      ['rich', '🏦', 'Sultan Kopi', 'Net worth Rp 500 juta', () => g.netWorth() >= 500000000]
    ];
  }

  checkAchievements() {
    const s = this.game.state;
    s.ach = s.ach || [];
    for (const [id, ic, name, , fn] of this.achievements()) {
      if (!s.ach.includes(id) && fn()) { s.ach.push(id); this.toast(`${ic} Pencapaian: ${name}`, 'award'); this.feed('🏆', `<b>${esc(name)}</b> terbuka`, 'vip'); this.app.audio.play('ding'); }
    }
  }

  // ---------- Umum ----------
  toast(msg, kind = 'info') {
    const box = this.$('toasts');
    const el = document.createElement('div');
    el.className = 'bc-toast ' + kind;
    el.textContent = msg;
    box.appendChild(el);
    while (box.children.length > 4) box.firstChild.remove();
    setTimeout(() => el.remove(), 4200);
  }

  setSpeed(n) {
    this.speed = n;
    document.querySelectorAll('[data-speed]').forEach((b) => b.classList.toggle('on', Number(b.dataset.speed) === n));
  }
  syncTour() { this.$('btn-tour').classList.toggle('on', this.app.sm.tour.on); }

  setTab(t) {
    this.tab = t;
    document.querySelectorAll('.bc-tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
    if (this.draft && t !== 'menu') this.draft = null;
    this.renderTab();
  }

  renderTab() {
    const s = this.game.state;
    const el = this.$('panel');
    if (!s) { el.innerHTML = ''; return; }
    const scroll = el.scrollTop;
    el.innerHTML = this['tab_' + this.tab]();
    el.scrollTop = scroll;
    if (this.tab === 'stats') this.drawCharts();
    if (this.tab === 'menu' && this.draft) this.updatePreview();
  }

  // Dipanggil periodik oleh loop utama
  tick(now) {
    const g = this.game;
    const s = g.state;
    if (!s) return;
    const ph = g.phase;
    const set = (id, v) => { const e = this.$(id); if (e && e.textContent !== v) e.textContent = v; };
    set('hud-shop', s.shop);
    set('hud-day', `Hari ${s.day}`);
    set('hud-clock', s.phase === 'OPEN' ? g.clock : s.phase === 'PREP' ? 'Persiapan' : 'Tutup');
    set('hud-phase', s.phase === 'OPEN' ? ph.label : s.phase === 'PREP' ? 'Prep' : 'Settlement');
    const w = WEATHER[s.phase === 'PREP' ? s.forecast : s.weather];
    set('hud-weather', `${w.icon} ${w.label}${s.phase === 'PREP' ? ' (prakiraan)' : ''}`);
    set('hud-tod', s.phase === 'OPEN' ? ph.tod : s.phase === 'PREP' ? 'PAGI' : 'MALAM');
    set('hud-rep', stars(s.rep) + ' ' + s.rep.toFixed(1));
    set('hud-served', `${s.today.served} dilayani • ${s.today.bounced} pergi`);
    const btn = this.$('btn-day');
    const label = s.phase === 'PREP' ? '☕ Buka Kedai' : s.phase === 'OPEN' ? '🔒 Tutup & Settlement' : '…';
    if (btn.textContent !== label) btn.textContent = label;
    btn.disabled = s.phase === 'SETTLE';
    const snap = this.app.cust ? this.app.cust.snapshot() : null;
    set('hud-live', snap && s.phase === 'OPEN' ? `Antrean ${snap.line} • Di dalam ${snap.inside} • Kursi ${snap.seatsUsed}/${snap.seatsTotal} • Pesanan ${snap.orders}` : `Kursi ${snap ? snap.seatsTotal : 0} • Menu aktif ${g.activeMenu().length}/${g.menuSlots()}`);
    const sc = SCENARIOS[s.scenario.id];
    set('hud-scenario', sc.days && !s.scenario.done ? `🎯 ${sc.label}: hari ${Math.min(sc.days, s.day - s.scenario.startDay + 1)}/${sc.days}` : sc.days ? (s.scenario.win ? '🏆 Skenario selesai' : '❌ Skenario gagal') : '');
    this.renderTickets();
    const frac = s.phase === 'OPEN' ? clamp(s.minute / GAME.dayMinutes, 0, 1) : s.phase === 'SETTLE' ? 1 : 0;
    this.$('hud-bar').style.width = frac * 100 + '%';
    set('hud-today', idr(s.today.revenue + s.today.tips));
    this.cashShown += (s.cash - this.cashShown) * 0.25;
    if (Math.abs(s.cash - this.cashShown) < 1) this.cashShown = s.cash;
    set('hud-cash', idr(Math.round(this.cashShown)));
    document.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('on', b.dataset.cam === this.app.sm.currentPreset));
    if (now - (this._ach || 0) > 2500) { this._ach = now; this.checkAchievements(); this.badges(); }
    if (now - this.lastRender > 2200 && ['staff', 'equip', 'stock', 'home'].includes(this.tab) && !this.modalOpen && !this.place && !(document.activeElement && this.$('dock').contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName))) {
      this.lastRender = now;
      this.renderTab();
    }
  }

  badges() {
    const g = this.game;
    const s = g.state;
    const n = { stock: g.lowStock().length, equip: Object.values(s.equipment).filter((e) => e.broken).length, staff: s.phase !== 'OPEN' && s.staff.some((m) => m.energy < 30) ? 1 : 0 };
    document.querySelectorAll('.bc-tab').forEach((b) => {
      const v = n[b.dataset.tab] || 0;
      let em = b.querySelector('em');
      if (v && !em) { em = document.createElement('em'); b.appendChild(em); }
      if (em) { if (v) em.textContent = v; else em.remove(); }
    });
  }

  renderTickets() {
    const el = this.$('tickets');
    const s = this.game.state;
    if (!s || s.phase !== 'OPEN') { if (el.innerHTML) el.innerHTML = ''; return; }
    const t = this.app.bar.tickets();
    const html = t.map((o) => `<button class="bc-ticket ${o.vip ? 'vip' : ''} ${o.manual ? 'done' : ''}" data-ticket="${o.id}" ${o.manual || !o.stages.length ? 'disabled' : ''}>
      <b>${o.vip ? '⭐ ' : ''}${esc(o.name)}</b><small>${o.state === 'MAKE' ? 'diseduh' : 'antre'}${o.manual ? ' ✓' : o.stages.length ? ' • bantu' : ''}</small>${bar(o.total ? (1 - o.left / o.total) * 100 : 0)}</button>`).join('');
    if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; }
  }

  // ---------- Modal ----------
  openModal(html, cls = '') {
    this.closeModal();
    const m = document.createElement('div');
    m.className = 'bc-modal';
    m.innerHTML = `<div class="bc-card ${cls}">${html}</div>`;
    document.body.appendChild(m);
    this.modalEl = m;
    this.modalOpen = true;
    return m;
  }
  closeModal() {
    if (this.modalEl) this.modalEl.remove();
    this.modalEl = null;
    this.modalOpen = false;
    this.mini = null;
    cancelAnimationFrame(this._raf);
  }
  on(root, sel, fn) { root.querySelectorAll(sel).forEach((b) => b.addEventListener('click', fn)); }

  showStart() {
    const app = this.app;
    const saves = app.store.listLocal();
    const m = this.openModal(`
      <div class="bc-kicker">COFFEESHOP SIMULATOR</div><h1>BrewCraft 3D</h1>
      <p class="bc-sub">Bangun kedai kopi impianmu: racik resep, kelola staf, tata interior, dan jadi barista.</p>
      <label>Nama Kedai<input id="st-name" maxlength="28" value="Kedai Senja" /></label>
      <div class="bc-row"><label>Tingkat Kesulitan<select id="st-diff">${opts(DIFFICULTY, 'standard')}</select></label>
      <label>Tema Interior<select id="st-theme">${opts(THEMES, 'japandi')}</select></label></div>
      <label>Skenario<select id="st-sc">${opts(SCENARIOS, 'sandbox')}</select></label>
      <p class="bc-sub" id="st-desc"></p>
      <div class="bc-buttons"><button class="bc-primary" id="st-go">Mulai Kedai</button></div>
      ${saves.length ? `<h3>Lanjutkan</h3>${saves.map((x) => `<div class="bc-save"><span>Slot ${x.slot}: ${esc(x.shop)} • Hari ${x.day} • ${idr(x.cash)}</span><button data-load="${x.slot}">Muat</button></div>`).join('')}` : ''}`, 'start');
    const desc = () => { m.querySelector('#st-desc').textContent = SCENARIOS[m.querySelector('#st-sc').value].desc; };
    m.querySelector('#st-sc').addEventListener('change', desc);
    desc();
    m.querySelector('#st-go').addEventListener('click', () => {
      app.audio.init();
      app.startNew({ shop: m.querySelector('#st-name').value, difficulty: m.querySelector('#st-diff').value, theme: m.querySelector('#st-theme').value, scenario: m.querySelector('#st-sc').value });
      this.closeModal();
    });
    this.on(m, '[data-load]', (e) => { app.audio.init(); app.loadSlot(Number(e.currentTarget.dataset.load)); this.closeModal(); });
  }

  showSettings() {
    const app = this.app;
    const a = app.audio.s;
    const cloud = app.store.client ? 'Terhubung ke Supabase' : 'Mode lokal (Supabase belum dikonfigurasi)';
    const m = this.openModal(`
      <h2>Pengaturan</h2>
      <label>Volume utama<input type="range" min="0" max="1" step="0.05" value="${a.master}" data-vol="master"></label>
      <label>Efek suara<input type="range" min="0" max="1" step="0.05" value="${a.sfx}" data-vol="sfx"></label>
      <label>Musik lofi<input type="range" min="0" max="1" step="0.05" value="${a.music}" data-vol="music"></label>
      <label class="bc-check"><input type="checkbox" id="set-music" ${a.musicOn ? 'checked' : ''}> Musik latar aktif</label>
      <h3>Simpan Game</h3>
      <div class="bc-row"><label>Slot<select id="set-slot">${[1, 2, 3].map((i) => `<option ${i === this.slot ? 'selected' : ''}>${i}</option>`).join('')}</select></label></div>
      <p class="bc-sub">${cloud}</p>
      <div class="bc-buttons"><button id="set-save">Simpan</button><button id="set-load">Muat</button><button id="set-lb">Papan Peringkat</button></div>
      <div id="set-lbbox" class="bc-sub"></div>
      <div class="bc-buttons"><button class="bc-primary" id="set-close">Tutup</button><button class="bc-danger" id="set-new">Game Baru</button></div>`);
    m.querySelectorAll('[data-vol]').forEach((r) => r.addEventListener('input', () => app.audio.set(r.dataset.vol, Number(r.value))));
    m.querySelector('#set-music').addEventListener('change', (e) => app.audio.set('musicOn', e.target.checked));
    m.querySelector('#set-slot').addEventListener('change', (e) => { this.slot = Number(e.target.value); });
    m.querySelector('#set-save').addEventListener('click', async () => { await app.save(this.slot, true); });
    m.querySelector('#set-load').addEventListener('click', () => { if (app.loadSlot(this.slot)) this.closeModal(); });
    m.querySelector('#set-close').addEventListener('click', () => this.closeModal());
    m.querySelector('#set-new').addEventListener('click', () => { if (window.confirm('Mulai game baru? Progres yang belum disimpan akan hilang.')) this.showStart(); });
    m.querySelector('#set-lb').addEventListener('click', async () => {
      const box = m.querySelector('#set-lbbox');
      box.textContent = 'Memuat…';
      const list = await app.store.leaderboard();
      box.innerHTML = list ? (list.length ? list.map((r, i) => `${i + 1}. ${esc(r.shop_name)} — ${idr(r.net_worth)} (★${Number(r.reputation).toFixed(1)})`).join('<br>') : 'Belum ada data.') : 'Papan peringkat butuh konfigurasi Supabase.';
    });
  }

  showSettlement(log) {
    const g = this.game;
    const s = g.state;
    const row = (l, v, cls = '') => `<li class="${cls}"><span>${l}</span><b>${v}</b></li>`;
    const m = this.openModal(`
      <div class="bc-kicker">CLOSE & SETTLEMENT</div><h2>Hari ${log.day} • ${WEATHER[log.weather].icon} ${WEATHER[log.weather].label}</h2>
      <div class="bc-stars">${stars(log.rating)}<small>${log.rating.toFixed(2)} (reputasi ${log.repDelta >= 0 ? '+' : ''}${log.repDelta})</small></div>
      <ul class="bc-list">
        ${row('Pendapatan kotor', idr(log.revenue))}${row('Tip', '+' + idr(log.tips))}${log.b2b ? row('Penjualan B2B roastery', '+' + idr(log.b2b)) : ''}${log.branch ? row('Cabang', (log.branch > 0 ? '+' : '') + idr(log.branch)) : ''}
        ${row('HPP / COGS', '-' + idr(log.cogs))}${row('Limbah & kedaluwarsa', '-' + idr(log.waste))}${row('Gaji staf', '-' + idr(log.payroll))}${row('Sewa & utilitas', '-' + idr(log.overhead))}
        ${row('Biaya QRIS/pengantaran', '-' + idr(log.fees))}${row('Promo & perbaikan', '-' + idr(log.promo + log.repair))}
        ${row('Laba bersih', idr(log.net), log.net >= 0 ? 'good' : 'bad')}
      </ul>
      <p class="bc-sub">${log.served} pelanggan dilayani • ${log.bounced} pergi tanpa membeli</p>
      ${log.best.length ? `<p class="bc-sub">Terlaris: ${log.best.map(([n, c]) => `${esc(n)} (${c})`).join(', ')}</p>` : ''}
      ${log.scenario ? `<div class="bc-award ${log.scenario.win ? '' : 'fail'}">${log.scenario.win ? '🏆 ' + esc(log.scenario.label) + ' berhasil! +' + idr(log.scenario.reward) : '❌ ' + esc(log.scenario.label) + ' belum berhasil'}</div>` : ''}
      <h3>Ulasan Pelanggan</h3>
      ${log.reviews.length ? log.reviews.map((r) => `<p class="bc-review">${r.icon} <b>${stars(r.stars)}</b> ${esc(r.text)} <small>— ${esc(r.persona)}</small></p>`).join('') : '<p class="bc-sub">Belum ada ulasan hari ini.</p>'}
      ${s.over ? '<div class="bc-award fail">Kas minus 3 hari berturut-turut. Kedai bangkrut.</div>' : ''}
      <div class="bc-buttons">${s.over ? '<button class="bc-primary" id="se-new">Game Baru</button>' : '<button class="bc-primary" id="se-next">Lanjut ke Hari Berikutnya</button>'}</div>`, 'settle');
    const nxt = m.querySelector('#se-next');
    if (nxt) nxt.addEventListener('click', () => { this.app.nextDay(); this.closeModal(); });
    const nw = m.querySelector('#se-new');
    if (nw) nw.addEventListener('click', () => this.showStart());
  }

  // ---------- Mini-game barista ----------
  openMini(id) {
    const o = this.app.bar.findOrder(id);
    if (!o || o.manual || this.modalOpen) return;
    const stages = stagesFor(o.recipe);
    if (!stages.length) return;
    this.mini = { o, stages, i: 0, acc: [], zone: 0.5, t: 0, w: o.vip ? 0.14 : 0.18 };
    this.app.audio.init();
    const m = this.openModal(`
      <div class="bc-kicker">${o.vip ? '⭐ PESANAN VIP' : 'MINI-BARISTA'}</div><h2>${esc(o.recipe.name)}</h2>
      <p class="bc-sub" id="mg-stage"></p>
      <div class="bc-meter"><div class="bc-zone" id="mg-zone"></div><div class="bc-marker" id="mg-marker"></div></div>
      <p class="bc-sub" id="mg-fb">Tekan tombol (atau Spasi) saat penanda berada di zona hijau.</p>
      <div class="bc-buttons"><button class="bc-primary" id="mg-tap">Tap!</button><button id="mg-skip">Lewati</button></div>`, 'mini');
    m.querySelector('#mg-tap').addEventListener('click', () => this.miniTap());
    m.querySelector('#mg-skip').addEventListener('click', () => this.closeModal());
    this.nextStage();
    const loop = () => {
      if (!this.mini) return;
      this.mini.t += 0.016;
      const speed = 2.2 + this.mini.i * 0.7 + (this.mini.o.vip ? 0.6 : 0);
      this.mini.pos = 0.5 + 0.5 * Math.sin(this.mini.t * speed * 1.4);
      const mk = this.$('mg-marker');
      if (mk) mk.style.left = this.mini.pos * 100 + '%';
      this._raf = requestAnimationFrame(loop);
    };
    loop();
  }

  nextStage() {
    const mg = this.mini;
    mg.zone = 0.25 + Math.random() * 0.5;
    const z = this.$('mg-zone');
    z.style.left = (mg.zone - mg.w) * 100 + '%';
    z.style.width = mg.w * 2 * 100 + '%';
    this.$('mg-stage').textContent = `Tahap ${mg.i + 1}/${mg.stages.length}: ${STAGE_LABEL[mg.stages[mg.i]]}`;
    if (mg.stages[mg.i] === 'steam') this.app.audio.play('steam'); else this.app.audio.play('espresso');
  }

  miniTap() {
    const mg = this.mini;
    if (!mg) return;
    const acc = clamp(1 - Math.abs(mg.pos - mg.zone) / (mg.w * 2), 0, 1);
    mg.acc.push(acc);
    this.app.audio.play(acc > 0.6 ? 'pop' : 'miss');
    this.$('mg-fb').textContent = acc > 0.85 ? 'Sempurna!' : acc > 0.55 ? 'Bagus' : acc > 0.2 ? 'Kurang pas' : 'Meleset';
    mg.i++;
    if (mg.i >= mg.stages.length) {
      const avg = mg.acc.reduce((a, b) => a + b, 0) / mg.acc.length;
      this.app.bar.applyManual(mg.o, avg);
      this.toast(avg > 0.6 ? `Akurasi ${Math.round(avg * 100)}%: kualitas, tip, dan hype naik!` : `Akurasi ${Math.round(avg * 100)}%`, avg > 0.6 ? 'success' : 'info');
      setTimeout(() => this.closeModal(), 350);
      return;
    }
    this.nextStage();
  }

  // ---------- Dock: aksi ----------
  onDockClick(e) {
    const go = e.target.closest('[data-tabgo]');
    if (go) { this.setTab(go.dataset.tabgo); return; }
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const g = this.game;
    const a = b.dataset.a;
    const v = b.dataset.v;
    const app = this.app;
    app.audio.init();
    switch (a) {
      case 'new-recipe': this.draft = { id: null, name: 'Menu Baru', base: 'espresso', bean: 'house', roast: 'medium', shots: 2, ratio: 15, milk: 'none', milkMl: 0, sweet: 'none', iced: false, toppings: [], price: 25000, active: true }; this.renderTab(); break;
      case 'edit-recipe': this.draft = { ...g.state.menu.find((r) => r.id === v), toppings: [...g.state.menu.find((r) => r.id === v).toppings] }; this.renderTab(); break;
      case 'toggle-recipe': g.toggleRecipe(v); this.renderTab(); break;
      case 'del-recipe': if (window.confirm('Hapus resep ini?')) { g.deleteRecipe(v); this.renderTab(); } break;
      case 'save-recipe': g.saveRecipe(this.readDraft()); this.draft = null; this.renderTab(); break;
      case 'cancel-recipe': this.draft = null; this.renderTab(); break;
      case 'suggest': { const d = this.readDraft(); this.$('d-price').value = analyzeRecipe(d).suggested; this.updatePreview(); break; }
      case 'order': {
        const packs = Number(this.$('panel').querySelector(`[data-pk="${v}"]`).value) || 1;
        const sup = this.$('panel').querySelector('#sup').value;
        g.order(v, packs, sup);
        this.renderTab();
        break;
      }
      case 'roast': g.roastBatch(); this.renderTab(); break;
      case 'hire': g.hire(v); this.renderTab(); break;
      case 'fire': if (window.confirm('Berhentikan staf ini?')) { g.fire(v); this.renderTab(); } break;
      case 'train': g.train(v); this.renderTab(); break;
      case 'eq-up': g.upgradeEq(v); this.renderTab(); break;
      case 'eq-clean': g.cleanEq(v); this.renderTab(); break;
      case 'eq-service': g.serviceEq(v); this.renderTab(); break;
      case 'eq-repair': g.repairEq(v); this.renderTab(); break;
      case 'theme': g.setTheme(v); this.renderTab(); break;
      case 'undo': g.undo(); this.renderTab(); break;
      case 'redo': g.redo(); this.renderTab(); break;
      case 'preset-save': { const n = this.$('panel').querySelector('#preset-name').value.trim() || 'Preset ' + (g.state.layoutPresets.length + 1); g.savePreset(n); this.renderTab(); break; }
      case 'preset-load': if (g.state.phase !== 'OPEN') { g.loadPreset(v); this.renderTab(); } break;
      case 'furn': this.startPlace(v); break;
      case 'tier': g.upgradeTier(); this.renderTab(); break;
      case 'channel': g.buyChannel(v); this.renderTab(); break;
      case 'promo': g.startPromo(v); this.renderTab(); break;
      case 'branch': g.buyBranch(); this.renderTab(); break;
      case 'cloud': app.save(this.slot, true); break;
      default: break;
    }
  }

  onDockInput(e, isChange) {
    const t = e.target;
    if (t.dataset.shift) this.game.setShift(t.dataset.shift, t.value);
    else if (t.dataset.skin) this.game.setSkin(t.dataset.skin, t.value);
    else if (t.id === 'b2b') { this.game.setB2B(Number(t.value)); const l = this.$('panel').querySelector('#b2b-l'); if (l) l.textContent = t.value + ' kg/hari'; }
    else if (t.closest('#builder')) {
      if (isChange && ['d-base', 'd-milk'].includes(t.id)) { this.draft = this.readDraft(); this.renderTab(); return; }
      this.updatePreview();
    }
  }

  // ---------- Dock: tab ----------
  tab_home() {
    const g = this.game;
    const s = g.state;
    const last = s.logs[s.logs.length - 1];
    const w = WEATHER[s.forecast];
    const issues = [];
    g.lowStock().slice(0, 3).forEach((x) => issues.push(['📦', `${esc(x.recipe)} kekurangan ${esc(x.miss.join(', '))}`, 'stock']));
    Object.entries(s.equipment).forEach(([k, e]) => { if (e.broken) issues.push(['🛠️', `${EQUIPMENT[k].name} rusak`, 'equip']); else if (e.tier && e.clean < 35) issues.push(['🧽', `${EQUIPMENT[k].name} perlu dibersihkan`, 'equip']); });
    if (!s.staff.some((m) => m.role === 'barista')) issues.push(['👥', 'Belum ada barista, rekrut dulu', 'staff']);
    const goals = [
      ['Menu aktif minimal 4', g.activeMenu().length >= 4],
      ['Stok cukup untuk semua menu', !g.lowStock().length],
      ['Punya barista dan kasir', s.staff.some((m) => m.role === 'barista') && s.staff.some((m) => m.role === 'cashier')],
      ['Ambience dekor ≥ 50', g.decorScore() >= 50],
      ['Kas di atas Rp 10 juta', s.cash >= 10000000]
    ];
    const done = goals.filter((x) => x[1]).length;
    const ach = this.achievements();
    const unlocked = (s.ach || []).length;
    const tip = s.forecast === 'HUJAN' ? 'Hujan diprediksi: pengantaran online ramai, dine-in sepi. Siapkan stok pastry dan kopi dingin sedikit.' : s.forecast === 'CERAH' ? 'Cerah: teras dan WFC ramai. Pastikan kursi dan colokan cukup.' : 'Mendung: permintaan kopi panas naik. Cek stok susu.';
    return `<div class="bc-hero"><small>${esc(g.tierInfo.name)} • Hari ${s.day}</small><h2>${esc(s.shop)}</h2><p>Net worth ${idr(g.netWorth())} • Kas ${idr(s.cash)}</p></div>
      <div class="bc-info">${w.icon} <b>Prakiraan ${w.label}.</b> ${tip}</div>
      <div class="bc-cards">
        <div class="bc-card-s"><small>Hari ini</small><b>${idr(s.today.revenue + s.today.tips)}</b><em>${s.today.served} dilayani</em></div>
        <div class="bc-card-s"><small>Kemarin</small><b>${last ? idr(last.net) : '-'}</b><em>${last ? 'laba bersih • ★' + last.rating.toFixed(1) : 'belum ada data'}</em></div>
        <div class="bc-card-s"><small>Ambience</small><b>${g.decorScore()}/100</b><em>${s.layout.length} furnitur</em></div>
        <div class="bc-card-s"><small>Staf & Gaji</small><b>${s.staff.length} orang</b><em>${idr(g.payroll())}/hari</em></div>
      </div>
      <h4>Perlu Perhatian</h4>${issues.length ? issues.map(([i, t, tab]) => `<div class="bc-warn"><button class="bc-link" data-tabgo="${tab}">${i} ${t} →</button></div>`).join('') : '<div class="bc-sub">✅ Semua aman. Kedai siap dibuka.</div>'}
      <h4>Checklist Persiapan</h4><div class="bc-row" style="align-items:center"><div class="bc-ring" style="--p:${done / goals.length * 100}" data-t="${done}/${goals.length}"></div><div class="bc-sub" style="flex:3">Selesaikan checklist agar hari pertama berjalan mulus.</div></div>
      ${goals.map(([t, ok]) => `<div class="bc-goal ${ok ? 'ok' : ''}"><i>${ok ? '✓' : ''}</i><span>${t}</span></div>`).join('')}
      <h4>Pencapaian ${unlocked}/${ach.length}</h4><div class="bc-ach">${ach.map(([id, ic, n, d]) => `<div class="bc-badge-a ${(s.ach || []).includes(id) ? 'on' : ''}" title="${n}: ${d}">${ic}</div>`).join('')}</div>
      <h4>Pintasan</h4><div class="bc-sub"><kbd>Spasi</kbd> jeda • <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> kecepatan • <kbd>C</kbd> kamera • <kbd>Tab</kbd> panel • <kbd>←</kbd><kbd>→</kbd> tab • <kbd>R</kbd> putar furnitur</div>`;
  }

  tab_menu() {
    const g = this.game;
    if (this.draft) return this.builderHTML();
    const list = g.state.menu.map((r) => {
      const a = analyzeRecipe(r);
      const miss = g.missing(r);
      return `<div class="bc-item ${r.active ? '' : 'off'}">
        <div class="bc-top"><b>${esc(r.name)}</b><span class="bc-badge p-${a.perception}">${a.perception}</span></div>
        <div class="bc-meta">${BASES[r.base].name} • ${idr(r.price)} • HPP ${idr(a.hpp)} • margin ${Math.round(a.margin * 100)}% • kualitas ${a.quality}</div>
        ${miss.length && r.active ? `<div class="bc-warn">Stok kurang: ${esc(miss.join(', '))}</div>` : ''}
        <div class="bc-actions"><button data-a="toggle-recipe" data-v="${r.id}">${r.active ? 'Nonaktifkan' : 'Aktifkan'}</button><button data-a="edit-recipe" data-v="${r.id}">Ubah</button><button data-a="del-recipe" data-v="${r.id}">Hapus</button></div></div>`;
    }).join('');
    return `<div class="bc-head"><h3>Menu & Resep</h3><span>${g.activeMenu().length}/${g.menuSlots()} slot aktif</span></div>
      <p class="bc-sub">${g.combos() ? '✅ Pairing kopi + pastry aktif: pelanggan lebih sering menambah pastry.' : 'Aktifkan satu pastry dan satu kopi untuk bonus pairing.'}</p>
      <button class="bc-primary wide" data-a="new-recipe">+ Buat Resep Baru</button>${list}`;
  }

  builderHTML() {
    const d = this.draft;
    const tops = Object.entries(TOPPINGS).map(([k, v]) => `<label class="bc-check"><input type="checkbox" data-top="${k}" ${d.toppings.includes(k) ? 'checked' : ''}> ${v.name}</label>`).join('');
    const coffee = d.base === 'espresso' || d.base === 'pourover' || d.base === 'coldbrew';
    return `<div id="builder"><div class="bc-head"><h3>Recipe Builder</h3></div>
      <label>Nama<input id="d-name" maxlength="32" value="${esc(d.name)}"></label>
      <div class="bc-row"><label>Basis<select id="d-base">${opts(BASES, d.base)}</select></label>
      ${coffee ? `<label>Biji<select id="d-bean">${opts(BEANS, d.bean)}</select></label>` : ''}</div>
      ${d.base !== 'pastry' ? `<div class="bc-row">${coffee ? `<label>Roast<select id="d-roast">${opts(ROASTS, d.roast)}</select></label>` : ''}
      ${d.base === 'espresso' ? `<label>Shot<select id="d-shots">${[1, 2, 3].map((n) => `<option ${n === d.shots ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
      ${d.base === 'pourover' || d.base === 'coldbrew' ? `<label>Rasio 1:${d.ratio}<input id="d-ratio" type="range" min="6" max="18" value="${d.ratio}"></label>` : ''}</div>
      <div class="bc-row"><label>Susu<select id="d-milk">${opts(MILKS, d.milk)}</select></label>
      ${d.milk !== 'none' ? `<label>Takaran<select id="d-ml">${[60, 90, 120, 150, 180, 200, 250].map((n) => `<option ${n === d.milkMl ? 'selected' : ''}>${n}</option>`).join('')}</select> ml</label>` : ''}</div>
      <div class="bc-row"><label>Pemanis<select id="d-sweet">${opts(SWEETS, d.sweet)}</select></label>
      <label class="bc-check"><input id="d-iced" type="checkbox" ${d.iced ? 'checked' : ''}> Es / dingin</label></div>
      <div class="bc-row">${tops}</div>` : ''}
      <label>Harga jual<input id="d-price" type="number" step="500" min="5000" value="${d.price}"></label>
      <label class="bc-check"><input id="d-active" type="checkbox" ${d.active ? 'checked' : ''}> Aktif di menu</label>
      <div class="bc-preview" id="preview"></div>
      <div class="bc-buttons"><button class="bc-primary" data-a="save-recipe">Simpan</button><button data-a="suggest">Harga Saran</button><button data-a="cancel-recipe">Batal</button></div></div>`;
  }

  readDraft() {
    const p = this.$('panel');
    const v = (id, def) => { const e = p.querySelector('#' + id); return e ? e.value : def; };
    const d = this.draft;
    const next = {
      id: d.id, name: v('d-name', d.name), base: v('d-base', d.base), bean: v('d-bean', d.bean), roast: v('d-roast', d.roast), shots: Number(v('d-shots', d.shots)), ratio: Number(v('d-ratio', d.ratio)),
      milk: v('d-milk', d.milk), milkMl: Number(v('d-ml', d.milkMl)), sweet: v('d-sweet', d.sweet), iced: p.querySelector('#d-iced') ? p.querySelector('#d-iced').checked : d.iced,
      toppings: [...p.querySelectorAll('[data-top]')].filter((x) => x.checked).map((x) => x.dataset.top).slice(0, 2), price: Number(v('d-price', d.price)), active: p.querySelector('#d-active') ? p.querySelector('#d-active').checked : d.active
    };
    if (next.milk !== 'none' && !next.milkMl) next.milkMl = 120;
    return next;
  }

  updatePreview() {
    const box = this.$('preview');
    if (!box) return;
    const d = this.readDraft();
    const a = analyzeRecipe({ ...d, price: d.price || 0 });
    const f = a.flavor;
    box.innerHTML = `<div class="bc-meta">HPP <b>${idr(a.hpp)}</b> • Profit/porsi <b>${idr(d.price - a.hpp)}</b> • Margin <b>${Math.round(a.margin * 100)}%</b></div>
      <div class="bc-meta">Harga wajar ≈ ${idr(a.fair)} • Persepsi: <span class="bc-badge p-${a.perception}">${a.perception}</span> • Kualitas ${a.quality}</div>
      ${[['Acidity', f.acid], ['Body', f.body], ['Sweetness', f.sweet], ['Creaminess', f.cream]].map(([n, x]) => `<div class="bc-flavor"><span>${n}</span>${bar(x)}<b>${x}</b></div>`).join('')}`;
  }

  tab_stock() {
    const g = this.game;
    const s = g.state;
    const groups = {};
    for (const [id, it] of Object.entries(ITEMS)) (groups[it.group] = groups[it.group] || []).push(id);
    const sup = `<label>Pemasok<select id="sup">${Object.entries(SUPPLIERS).map(([k, v]) => `<option value="${k}">${v.label}${v.markup > 1 ? ' +35%' : ''}</option>`).join('')}</select></label>`;
    const body = Object.entries(groups).map(([name, ids]) => `<h4>${name}</h4>${ids.filter((id) => id !== 'green_gayo' || s.roastery.owned).map((id) => {
      const it = ITEMS[id];
      const qty = g.stock(id);
      const lots = s.inventory[id] || [];
      const age = lots.length ? Math.max(...lots.map((l) => l.age)) : 0;
      const low = qty < it.pack * 0.25;
      const fresh = id.startsWith('bean_') && lots.length ? ` • kesegaran ${Math.round(beanFresh(age) * 100)}%` : '';
      return `<div class="bc-stock ${low ? 'low' : ''}"><div><b>${it.name}</b><small>${Math.round(qty).toLocaleString('id-ID')} ${it.unit}${it.shelf ? ` • umur maks ${age}/${it.shelf} hr` : ''}${fresh}</small></div>
        <div class="bc-buy"><input type="number" min="1" max="20" value="1" data-pk="${id}"><button data-a="order" data-v="${id}">${idr(it.cost)}</button></div></div>`;
    }).join('')}`).join('');
    const pend = s.pending.length ? `<h4>Dalam pengiriman</h4>${s.pending.map((p) => `<div class="bc-meta">${ITEMS[p.id].name} • ${p.qty} ${ITEMS[p.id].unit} • tiba hari ke-${p.arrive}</div>`).join('')}` : '';
    const low = g.lowStock();
    const roast = s.roastery.owned ? `<div class="bc-item"><div class="bc-top"><b>🔥 Roastery</b><span>${s.roastery.batchesToday}/${s.equipment.roaster.tier * 2} batch</span></div>
      <div class="bc-meta">1.000 g green bean → 850 g Gayo sangrai segar</div><div class="bc-actions"><button data-a="roast">Roast Batch (Rp 15.000)</button></div>
      <label>Kontrak B2B: <b id="b2b-l">${s.b2b.kg} kg/hari</b> (Rp 230.000/kg)<input id="b2b" type="range" min="0" max="5" value="${s.b2b.kg}"></label></div>` : '';
    return `<div class="bc-head"><h3>Stok & Pemasok</h3></div>${low.length ? `<div class="bc-warn">⚠️ ${low.slice(0, 3).map((x) => esc(x.recipe) + ': ' + esc(x.miss.join(', '))).join(' • ')}</div>` : ''}${sup}${roast}${pend}${body}`;
  }

  tab_staff() {
    const g = this.game;
    const s = g.state;
    const cards = s.staff.map((m) => `<div class="bc-item"><div class="bc-top"><b>${ROLES[m.role].icon} ${esc(m.name)}</b><span>${ROLES[m.role].name} • Lv ${m.level}</span></div>
      <div class="bc-flavor"><span>Kecepatan</span>${bar(m.speed)}<b>${m.speed}</b></div><div class="bc-flavor"><span>Seduh</span>${bar(m.quality)}<b>${m.quality}</b></div>
      <div class="bc-flavor"><span>Ramah</span>${bar(m.hospitality)}<b>${m.hospitality}</b></div><div class="bc-flavor"><span>Bersih</span>${bar(m.clean)}<b>${m.clean}</b></div>
      <div class="bc-flavor"><span>Energi</span>${bar(m.energy, m.energy < 30 ? 'bad' : '')}<b>${Math.round(m.energy)}</b></div><div class="bc-flavor"><span>Moral</span>${bar(m.morale)}<b>${Math.round(m.morale)}</b></div>
      <div class="bc-meta">${idr(m.wage * SHIFTS[m.shift].pay)}/hari • ${m.level ? esc(ROLES[m.role].perks[m.level - 1]) : 'belum ada perk'}</div>
      <div class="bc-actions"><select data-shift="${m.id}">${Object.entries(SHIFTS).map(([k, v]) => `<option value="${k}" ${k === m.shift ? 'selected' : ''}>${v.label}</option>`).join('')}</select>
      <button data-a="train" data-v="${m.id}" ${m.level >= 3 ? 'disabled' : ''}>Latih ${m.level < 3 ? idr((m.level + 1) * 1500000) : ''}</button><button data-a="fire" data-v="${m.id}">PHK</button></div></div>`).join('');
    const cand = s.candidates.map((c) => `<div class="bc-item"><div class="bc-top"><b>${ROLES[c.role].icon} ${esc(c.name)}</b><span>${ROLES[c.role].name}</span></div>
      <div class="bc-meta">Kecepatan ${c.speed} • Seduh ${c.quality} • Ramah ${c.hospitality} • Bersih ${c.clean}</div>
      <div class="bc-actions"><button data-a="hire" data-v="${c.id}">Rekrut ${idr(c.wage)}/hari</button></div></div>`).join('');
    return `<div class="bc-head"><h3>Staf (${s.staff.length}/${4 + s.tier * 2})</h3><span>Gaji ${idr(g.payroll())}/hari</span></div>
      <p class="bc-sub">Tanpa barista atau kasir yang sedang shift, pemilik bekerja sendiri dengan lebih lambat.</p>${cards}<h4>Kandidat</h4>${cand || '<p class="bc-sub">Kandidat baru muncul setiap 3 hari.</p>'}`;
  }

  tab_equip() {
    const g = this.game;
    const s = g.state;
    return `<div class="bc-head"><h3>Peralatan</h3></div>` + Object.entries(EQUIPMENT).map(([k, def]) => {
      const e = s.equipment[k];
      const cur = def.tiers[e.tier];
      const next = def.tiers[e.tier + 1];
      return `<div class="bc-item ${e.broken ? 'broken' : ''}"><div class="bc-top"><b>${def.icon} ${def.name}</b><span>${cur.n}</span></div>
        ${e.tier ? `<div class="bc-flavor"><span>Kondisi</span>${bar(e.cond, e.cond < 40 ? 'bad' : '')}<b>${Math.round(e.cond)}</b></div><div class="bc-flavor"><span>Kebersihan</span>${bar(e.clean, e.clean < 40 ? 'bad' : '')}<b>${Math.round(e.clean)}</b></div>` : '<div class="bc-meta">Belum dimiliki (butuh reputasi ★2).</div>'}
        ${e.broken ? `<div class="bc-warn">${e.repairing ? '🔧 Sedang diperbaiki…' : 'Rusak! Produksi terkait terhenti.'}</div>` : ''}
        <div class="bc-actions">${e.tier ? `<button data-a="eq-clean" data-v="${k}" ${e.broken ? 'disabled' : ''}>Bersihkan</button><button data-a="eq-service" data-v="${k}" ${e.broken ? 'disabled' : ''}>Servis</button>` : ''}
        ${e.broken && !e.repairing ? `<button data-a="eq-repair" data-v="${k}" class="bc-primary">Perbaiki ${idr(g.repairCost(k))}</button>` : ''}
        ${next ? `<button data-a="eq-up" data-v="${k}">${e.tier ? 'Upgrade' : 'Beli'} → ${next.n} ${idr(next.cost)}</button>` : ''}</div></div>`;
    }).join('');
  }

  tab_decor() {
    const g = this.game;
    const s = g.state;
    const locked = s.phase === 'OPEN';
    const th = Object.entries(THEMES).map(([k, v]) => `<button data-a="theme" data-v="${k}" class="${s.theme.id === k ? 'on' : ''}" ${locked ? 'disabled' : ''}>${v.name}</button>`).join('');
    const skin = (kind, label) => `<label>${label}<select data-skin="${kind}" ${locked ? 'disabled' : ''}>${Object.entries(SKINS[kind]).map(([k, v]) => `<option value="${k}" ${s.theme[kind] === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select></label>`;
    const cat = Object.entries(FURNITURE).map(([k, f]) => `<button class="bc-furn" data-a="furn" data-v="${k}" ${locked ? 'disabled' : ''}><b>${f.name}</b><small>${f.w}×${f.d} m • ${idr(f.cost)}${f.seats ? ' • ' + f.seats.length + ' kursi' : ''}${f.outlets ? ' • colokan' : ''}</small></button>`).join('');
    return `<div class="bc-head"><h3>Interior</h3><span>Ambience ${g.decorScore()}/100</span></div>
      ${locked ? '<div class="bc-warn">Dekorasi hanya bisa diubah saat kedai tutup (persiapan).</div>' : '<p class="bc-sub">Pilih furnitur lalu klik lantai (R/tombol Putar = 45°). Klik furnitur untuk memilih, memindah, atau menjual.</p>'}
      <div class="bc-chips">${th}</div><div class="bc-row">${skin('floor', 'Lantai')}${skin('wall', 'Dinding')}${skin('counter', 'Counter')}</div>
      <div class="bc-actions"><button data-a="undo" ${g.historyPtr <= 0 ? 'disabled' : ''}>↶ Undo</button><button data-a="redo" ${g.historyPtr >= g.history.length - 1 ? 'disabled' : ''}>↷ Redo</button></div>
      <h4>Preset Tersimpan</h4><div class="bc-row"><input id="preset-name" maxlength="24" placeholder="Nama preset"><button data-a="preset-save">Simpan</button></div>
      ${s.layoutPresets.map((p) => `<div class="bc-stock"><b>${esc(p.name)}</b><button data-a="preset-load" data-v="${esc(p.name)}" ${locked ? 'disabled' : ''}>Muat</button></div>`).join('')}
      <h4>Katalog Furnitur</h4><div class="bc-grid">${cat}</div>`;
  }

  tab_biz() {
    const g = this.game;
    const s = g.state;
    const nextTier = TIERS[s.tier];
    const sc = SCENARIOS[s.scenario.id];
    return `<div class="bc-head"><h3>Bisnis & Ekspansi</h3><span>Net worth ${idr(g.netWorth())}</span></div>
      <div class="bc-item"><div class="bc-top"><b>🏠 ${g.tierInfo.name}</b><span>Slot menu ${g.menuSlots()}</span></div>
        ${nextTier ? `<div class="bc-meta">Berikutnya: ${nextTier.name} • butuh ★${nextTier.rep} • ruangan ${nextTier.w}×${nextTier.d} m</div><div class="bc-actions"><button data-a="tier">Ekspansi ${idr(nextTier.upgrade)}</button></div>` : '<div class="bc-meta">Tingkat maksimal tercapai.</div>'}</div>
      <div class="bc-item"><div class="bc-top"><b>📱 Kanal Penjualan</b></div>
        <div class="bc-actions"><button data-a="channel" data-v="qris" ${s.channels.qris ? 'disabled' : ''}>${s.channels.qris ? '✓ Kios QRIS aktif' : 'Kios QRIS / Self-Order Rp 6.000.000'}</button>
        <button data-a="channel" data-v="delivery" ${s.channels.delivery ? 'disabled' : ''}>${s.channels.delivery ? '✓ Pengantaran aktif' : 'Pengantaran Online Rp 4.000.000'}</button></div>
        <div class="bc-meta">QRIS: antrean lebih singkat, biaya 0,7%. Pengantaran: komisi 20%, ramai saat hujan.</div></div>
      <div class="bc-item"><div class="bc-top"><b>🏬 Cabang</b><span>${s.branches}/3</span></div>
        <div class="bc-meta">Pendapatan pasif harian dari cabang. Butuh tier 2 dan reputasi ★3,5.${s.branches ? ' Terakhir: ' + idr(s.lastBranchIncome) : ''}</div>
        <div class="bc-actions"><button data-a="branch" ${s.branches >= 3 ? 'disabled' : ''}>Buka Cabang Rp 80.000.000</button></div></div>
      <h4>Promo & Event Musiman</h4>${Object.entries(PROMOS).map(([k, p]) => { const on = s.promos.find((x) => x.id === k); return `<div class="bc-item"><div class="bc-top"><b>${p.name}</b><span>${on ? on.left + ' hari lagi' : idr(p.cost)}</span></div><div class="bc-meta">${p.desc}</div><div class="bc-actions"><button data-a="promo" data-v="${k}" ${on ? 'disabled' : ''}>Jalankan ${p.days} hari</button></div></div>`; }).join('')}
      <div class="bc-item"><div class="bc-top"><b>🎯 Skenario</b><span>${DIFFICULTY[s.difficulty].label}</span></div><div class="bc-meta">${esc(sc.label)}: ${esc(sc.desc)}</div></div>
      <div class="bc-actions"><button data-a="cloud">Simpan ke slot ${this.slot} (cloud jika tersedia)</button></div>`;
  }

  tab_stats() {
    const s = this.game.state;
    const logs = s.logs;
    const last = logs[logs.length - 1];
    const sales = {};
    logs.forEach((l) => l.best.forEach(([n, c]) => { sales[n] = (sales[n] || 0) + c; }));
    const top = Object.entries(sales).sort((a, b) => b[1] - a[1]).slice(0, 5);
    if (!logs.length) return '<div class="bc-head"><h3>Analitik</h3></div><p class="bc-sub">Selesaikan satu hari untuk melihat grafik pendapatan, jam sibuk, dan kepuasan.</p>';
    return `<div class="bc-head"><h3>Analitik</h3><span>${logs.length} hari tercatat</span></div>
      <h4>Pendapatan vs Pengeluaran</h4><canvas id="ch-rev" height="140"></canvas>
      <h4>Tren Kepuasan</h4><canvas id="ch-sat" height="110"></canvas>
      <h4>Jam Sibuk (hari terakhir)</h4><canvas id="ch-hour" height="110"></canvas>
      <h4>Terlaris</h4>${top.map(([n, c]) => `<div class="bc-meta">${esc(n)} — ${c} terjual (3 teratas harian)</div>`).join('') || '<div class="bc-meta">-</div>'}
      <div class="bc-meta">Hari ${last.day}: laba ${idr(last.net)} • ${last.served} pelanggan • rating ${last.rating}</div>`;
  }

  drawCharts() {
    const logs = this.game.state.logs.slice(-12);
    if (!logs.length) return;
    const P = this.$('panel');
    const setup = (id) => {
      const c = P.querySelector('#' + id);
      if (!c) return null;
      c.width = c.clientWidth * (window.devicePixelRatio || 1);
      c.height = c.height;
      const g = c.getContext('2d');
      g.clearRect(0, 0, c.width, c.height);
      return { c, g };
    };
    const bars = (id, series, colors) => {
      const o = setup(id);
      if (!o) return;
      const { c, g } = o;
      const max = Math.max(1, ...series.flat());
      const n = series[0].length;
      const bw = c.width / n;
      series.forEach((arr, si) => arr.forEach((v, i) => {
        g.fillStyle = colors[si];
        const w = (bw * 0.8) / series.length;
        const h = (v / max) * (c.height - 14);
        g.fillRect(i * bw + bw * 0.1 + si * w, c.height - h, w - 1, h);
      }));
    };
    bars('ch-rev', [logs.map((l) => l.revenue + l.tips), logs.map((l) => l.expenses)], ['#f59e0b', '#64748b']);
    bars('ch-hour', [this.game.state.logs[this.game.state.logs.length - 1].hourly.slice(7, 22)], ['#38bdf8']);
    const o = setup('ch-sat');
    if (o) {
      const { c, g } = o;
      g.strokeStyle = '#34d399';
      g.lineWidth = 2 * (window.devicePixelRatio || 1);
      g.beginPath();
      logs.forEach((l, i) => {
        const x = (i / Math.max(1, logs.length - 1)) * (c.width - 10) + 5;
        const y = c.height - 8 - ((l.rating - 1) / 4) * (c.height - 16);
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      });
      g.stroke();
    }
  }

  // ---------- Mode dekorasi ----------
  startPlace(type, move = false) {
    const s = this.game.state;
    if (s.phase === 'OPEN') return;
    this.place = { type, rot: 0, gx: 0, gz: Math.floor(dims(s.tier).D / 2), move, ok: false };
    this.app.sm.controls.enabled = false;
    this.$('place-bar').classList.remove('hidden');
    this.$('place-bar').dataset.mode = 'place';
    this.$('place-title').textContent = (move ? 'Pindahkan ' : 'Tempatkan ') + FURNITURE[type].name;
    this.refreshGhost();
    this.app.sm.goTo('overview');
  }

  refreshGhost() {
    const p = this.place;
    if (!p) return;
    const s = this.game.state;
    const f = footprint(p.type, p.rot);
    const { W, D } = dims(s.tier);
    p.gx = clamp(p.gx, 0, W - f.w);
    p.gz = clamp(p.gz, 0, D + 3 - f.d);
    p.ok = canPlace(s, p.type, p.gx, p.gz, p.rot).ok;
    this.app.cafe.showGhost(s, p.type, p.gx, p.gz, p.rot, p.ok);
  }

  rotatePlace() { if (this.place) { this.place.rot = (this.place.rot + 45) % 360; this.refreshGhost(); } }

  cancelPlace() {
    if (this.place && this.place.move && this.place.backup) { this.game.state.layout.push(this.place.backup); this.game.emit('layout'); }
    this.endPlace();
  }

  endPlace() {
    this.place = null;
    this.app.cafe.hideGhost();
    this.app.sm.controls.enabled = true;
    this.$('place-bar').classList.add('hidden');
    this.renderTab();
  }

  confirmPlace() {
    const p = this.place;
    if (!p) return;
    if (!p.ok) { this.toast(canPlace(this.game.state, p.type, p.gx, p.gz, p.rot).reason || 'Posisi tidak valid', 'warning'); return; }
    if (this.game.placeFurniture(p.type, p.gx, p.gz, p.rot, p.move)) { p.backup = null; this.app.audio.play('pop'); this.endPlace(); }
  }

  pointerRay(e) {
    const cv = this.app.sm.renderer.domElement;
    const r = cv.getBoundingClientRect();
    const ndc = { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 };
    const rc = this.app.raycaster;
    rc.setFromCamera(ndc, this.app.sm.camera);
    return rc;
  }

  onPointer(e, kind) {
    const s = this.game.state;
    if (!s || this.modalOpen) return;
    if (this.place) {
      const pt = this.app.cafe.floorPoint(this.pointerRay(e));
      if (!pt) return;
      const f = footprint(this.place.type, this.place.rot);
      const { W, D } = dims(s.tier);
      this.place.gx = Math.round(pt.x + W / 2 - f.w / 2);
      this.place.gz = Math.round(pt.z + D / 2 - f.d / 2);
      this.refreshGhost();
      if (kind === 'click' && e.pointerType === 'mouse') this.confirmPlace();
      return;
    }
    if (kind === 'click' && this.tab === 'decor' && s.phase !== 'OPEN') {
      const idx = this.app.cafe.pickFurniture(this.pointerRay(e));
      this.selectFurniture(idx);
    }
  }

  selectFurniture(idx) {
    this.sel = idx;
    this.app.cafe.select(this.game.state, idx);
    const bar = this.$('place-bar');
    if (idx < 0) { bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden');
    bar.dataset.mode = 'select';
    this.$('place-title').textContent = FURNITURE[this.game.state.layout[idx].type].name;
  }

  onPlaceBar(e) {
    const b = e.target.closest('[data-p]');
    if (!b) return;
    const g = this.game;
    const mode = this.$('place-bar').dataset.mode;
    const act = b.dataset.p;
    if (mode === 'place') {
      if (act === 'rotate') this.rotatePlace();
      else if (act === 'ok') this.confirmPlace();
      else this.cancelPlace();
      return;
    }
    if (act === 'rotate') { g.rotateFurniture(this.sel); this.selectFurniture(this.sel); }
    else if (act === 'move') {
      const f = g.state.layout[this.sel];
      const backup = { ...f };
      g.state.layout.splice(this.sel, 1);
      g.emit('layout');
      this.selectFurniture(-1);
      this.startPlace(backup.type, true);
      this.place.rot = backup.rot;
      this.place.gx = backup.gx;
      this.place.gz = backup.gz;
      this.place.backup = backup;
      this.refreshGhost();
    } else if (act === 'sell') { g.removeFurniture(this.sel); this.selectFurniture(-1); this.renderTab(); }
    else this.selectFurniture(-1);
  }
}

export { PHASES, GAME, PERSONAS };
