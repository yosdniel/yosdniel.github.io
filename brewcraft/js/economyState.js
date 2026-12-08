// Status game, aturan ekonomi, stok, resep, staf, alat, dan penutupan hari
import {
  GAME, PHASES, DIFFICULTY, SCENARIOS, ITEMS, SUPPLIERS, BEANS, ROASTS, MILKS, SWEETS, TOPPINGS, BASES, DEFAULT_MENU,
  WEATHER, EQUIPMENT, ROLES, SHIFTS, FIRST_NAMES, THEMES, FURNITURE, TIERS, PROMOS
} from './gameData.js?v=2';
import { canPlace, dims } from './cafeLayout.js?v=2';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const rand = (a, b) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
export const idr = (n) => 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
export const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const unitCost = (id) => ITEMS[id].cost / ITEMS[id].pack;
export const beanFresh = (age) => (age <= 3 ? 1 : Math.max(0.62, 1 - (age - 3) * 0.02));

// ---------- Resep ----------
export function recipeUsage(r) {
  const u = {};
  const add = (k, v) => { if (v > 0) u[k] = (u[k] || 0) + v; };
  if (r.base === 'pastry') { add('pastry', 1); return u; }
  if (r.base === 'matcha') add('matcha', 4);
  else if (r.base === 'espresso') add(BEANS[r.bean].item, r.shots * 9);
  else if (r.base === 'pourover') add(BEANS[r.bean].item, Math.round(250 / r.ratio));
  else if (r.base === 'coldbrew') add(BEANS[r.bean].item, Math.round(300 / r.ratio));
  const milk = MILKS[r.milk];
  if (milk.item) add(milk.item, r.milkMl);
  const sw = SWEETS[r.sweet];
  if (sw.item) add(sw.item, 15);
  for (const t of r.toppings) {
    const tp = TOPPINGS[t];
    if (tp.milk) add('milk_fresh', tp.milk);
    if (tp.dust) add('dust', tp.dust);
  }
  add('cups', 1);
  return u;
}

export function analyzeRecipe(r) {
  const usage = recipeUsage(r);
  let hpp = 0;
  for (const [k, v] of Object.entries(usage)) hpp += unitCost(k) * v;
  if (r.iced) hpp += 300;
  for (const t of r.toppings) hpp += TOPPINGS[t].extra || 0;
  hpp = Math.round(hpp);
  let f;
  let q;
  if (r.base === 'pastry') { f = { acid: 5, body: 40, sweet: 55, cream: 55 }; q = 65; }
  else {
    const bean = r.base === 'matcha' ? { acid: 20, body: 35, sweet: 30, q: 70 } : BEANS[r.bean];
    const roast = ROASTS[r.roast];
    f = { acid: bean.acid + roast.acid, body: bean.body + roast.body, sweet: bean.sweet + roast.sweet, cream: 0 };
    if (r.base === 'espresso') { f.body += (r.shots - 2) * 8; f.acid += (r.shots - 2) * 5; }
    if (r.base === 'pourover') { f.body += (15 - r.ratio) * 3; f.acid += 6; }
    if (r.base === 'coldbrew') { f.acid -= 12; f.sweet += 8; f.body += (8 - r.ratio) * 2; }
    const milk = MILKS[r.milk];
    if (milk.cream) {
      const k = r.milkMl / 150;
      f.cream += milk.cream * k;
      f.acid -= r.milkMl / 10;
      f.body -= r.milkMl / 22;
      f.sweet += (milk.sweet || 0) * k;
    }
    f.sweet += SWEETS[r.sweet].sweet;
    for (const t of r.toppings) { f.cream += TOPPINGS[t].cream || 0; f.sweet += TOPPINGS[t].sweet || 0; }
    if (r.iced) { f.acid -= 3; f.body -= 5; }
    for (const k of Object.keys(f)) f[k] = clamp(Math.round(f[k]), 0, 100);
    const balance = 100 - (Math.abs(f.acid - 50) + Math.abs(f.body - 55) + Math.abs(f.sweet - 45)) / 3;
    let q0 = bean.q;
    if (r.roast === 'light' && r.bean === 'ethiopia') q0 += 4;
    if (r.roast === 'dark' && r.bean === 'robusta') q0 += 3;
    if (r.base === 'pourover' && r.ratio >= 14 && r.ratio <= 17) q0 += 3;
    q = clamp(Math.round(q0 * 0.8 + balance * 0.2), 20, 100);
  }
  const fair = r.base === 'pastry' ? hpp * 1.9 + 3000 : hpp * 2.4 + q * 220;
  const ratio = r.price / fair;
  const perception = ratio < 0.75 ? 'Bargain' : ratio < 0.95 ? 'Value' : ratio < 1.15 ? 'Fair' : ratio < 1.4 ? 'Premium' : 'Overpriced';
  return { usage, hpp, flavor: f, quality: q, fair: Math.round(fair), ratio, perception, margin: r.price > 0 ? (r.price - hpp) / r.price : 0, suggested: Math.round((hpp / 0.32) / 500) * 500 };
}

const newToday = () => ({ revenue: 0, tips: 0, cogs: 0, waste: 0, fees: 0, promo: 0, repair: 0, served: 0, bounced: 0, ratings: [], reviews: [], hourly: Array(24).fill(0), sales: {}, channels: { dine: 0, take: 0, kiosk: 0, delivery: 0 } });

function makeCandidate(role) {
  const r = role || pickOne(Object.keys(ROLES));
  const stat = () => randInt(28, 78);
  const base = ROLES[r].wage;
  const skill = stat();
  return { id: 'c' + Math.random().toString(36).slice(2, 8), name: pickOne(FIRST_NAMES), role: r, speed: stat(), quality: stat(), hospitality: stat(), clean: stat(), energy: 100, morale: 80, level: 0, shift: 'FULL', wage: Math.round((base * (0.8 + skill / 120)) / 5000) * 5000 };
}

export class Game {
  constructor() {
    this.state = null;
    this.listeners = new Set();
    this.history = [];
    this.historyPtr = -1;
  }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(type, data) { for (const fn of this.listeners) fn(type, data); }
  toast(msg, kind = 'info') { this.emit('toast', { msg, kind }); }
  changed() { this.emit('change'); }

  get diff() { return DIFFICULTY[this.state.difficulty]; }
  get hour() { return GAME.openHour + this.state.minute / 60; }
  get clock() {
    const h = Math.floor(this.hour);
    return String(h).padStart(2, '0') + '.' + String(Math.floor((this.hour - h) * 60)).padStart(2, '0');
  }
  get phase() { return PHASES.find((p) => this.hour >= p.from && this.hour < p.to) || PHASES[PHASES.length - 1]; }
  get tierInfo() { return TIERS[this.state.tier - 1]; }

  // ---------- Game baru, simpan, muat ----------
  newGame({ shop = 'Kedai Kopi', difficulty = 'standard', scenario = 'sandbox', theme = 'japandi' } = {}) {
    const d = DIFFICULTY[difficulty] || DIFFICULTY.standard;
    const sc = SCENARIOS[scenario] || SCENARIOS.sandbox;
    const th = THEMES[theme] || THEMES.japandi;
    const eq = {};
    for (const k of Object.keys(EQUIPMENT)) eq[k] = { tier: k === 'roaster' ? (sc.roastery ? 1 : 0) : 1, cond: 100, clean: 100, broken: false, repairLeft: 0, repairing: false };
    const lot = (qty) => [{ qty, age: 0 }];
    const s = {
      v: 1, shop: String(shop).trim().slice(0, 28) || 'Kedai Kopi', slug: null, day: 1, phase: 'PREP', minute: 0,
      cash: d.cash, rep: 1.5, difficulty, tier: 1, theme: { id: th === THEMES[theme] ? theme : 'japandi', floor: 'oak', wall: 'cream', counter: 'oak' },
      weather: sc.weather || 'CERAH', forecast: sc.weather || 'CERAH', menu: DEFAULT_MENU.map((r) => ({ ...r, toppings: [...r.toppings] })),
      inventory: {
        bean_house: lot(3000), bean_gayo: lot(1500), bean_ethiopia: lot(800), bean_robusta: [], green_gayo: sc.roastery ? lot(4000) : [], milk_fresh: lot(8000), milk_oat: [], milk_soy: [], milk_skim: [],
        syrup_gula_aren: lot(1000), syrup_vanilla: lot(1000), syrup_caramel: [], matcha: lot(300), dust: lot(200), cups: lot(250), pastry: lot(20)
      },
      pending: [], staff: [
        { ...makeCandidate('BARISTA'), id: 's1', name: 'Rina', speed: 55, quality: 55, hospitality: 55, clean: 50 },
        { ...makeCandidate('CASHIER'), id: 's2', name: 'Dodi', speed: 55, quality: 40, hospitality: 60, clean: 50 }
      ], candidates: [makeCandidate('BARISTA'), makeCandidate('CASHIER'), makeCandidate('PASTRY'), makeCandidate('TECH'), makeCandidate('CLEANER')],
      equipment: eq, layout: [
        { id: 'f1', type: 'wfc_bar', gx: 0, gz: 5, rot: 0 }, { id: 'f2', type: 'table_2', gx: 4, gz: 5, rot: 0 }, { id: 'f3', type: 'table_2', gx: 7, gz: 5, rot: 0 },
        { id: 'f4', type: 'sofa_set', gx: 0, gz: 7, rot: 0 }, { id: 'f5', type: 'table_4', gx: 4, gz: 7, rot: 0 }, { id: 'f6', type: 'plant', gx: 11, gz: 5, rot: 0 },
        { id: 'f7', type: 'lamp', gx: 9, gz: 5, rot: 0 }, { id: 'f8', type: 'art', gx: 3, gz: 5, rot: 0 }, { id: 'f9', type: 'patio_set', gx: 2, gz: 9, rot: 0 }
      ],
      layoutPresets: [], channels: { qris: false, delivery: false }, promos: [], roastery: { owned: Boolean(sc.roastery), batchesToday: 0 }, b2b: { kg: 0 }, branches: 0,
      scenario: { id: scenario, startDay: 1, done: false, win: false }, scenarioWaste: 0, scenarioServed: 0,
      today: newToday(), logs: [], buzz: 0, cleanliness: 90, over: false, deficitDays: 0, lastBranchIncome: 0, nextId: 100, totalServed: 0
    };
    this.state = s;
    this.resetHistory();
    return s;
  }

  serialize() { return JSON.stringify(this.state); }

  load(json) {
    const s = typeof json === 'string' ? JSON.parse(json) : json;
    if (!s || s.v !== 1 || !s.menu || !s.equipment) throw new Error('Data simpan tidak valid');
    this.state = s;
    for (const k of Object.keys(EQUIPMENT)) if (!s.equipment[k]) s.equipment[k] = { tier: 0, cond: 100, clean: 100, broken: false, repairLeft: 0 };
    s.today = s.today || newToday();
    this.resetHistory();
  }

  netWorth() {
    const s = this.state;
    let inv = 0;
    for (const [id, lots] of Object.entries(s.inventory)) for (const l of lots) inv += l.qty * unitCost(id);
    let eq = 0;
    for (const [k, e] of Object.entries(s.equipment)) for (let t = 1; t <= e.tier; t++) eq += EQUIPMENT[k].tiers[t].cost * 0.5;
    const fur = s.layout.reduce((a, f) => a + FURNITURE[f.type].cost * 0.5, 0);
    return Math.round(s.cash + inv + eq + fur + s.branches * 40_000_000 + (s.tier > 1 ? TIERS[s.tier - 1].upgrade * 0.5 : 0));
  }

  // ---------- Stok ----------
  stock(id) { return (this.state.inventory[id] || []).reduce((a, l) => a + l.qty, 0); }
  addLot(id, qty, age = 0) { (this.state.inventory[id] = this.state.inventory[id] || []).push({ qty, age }); }
  canMake(recipe) {
    for (const [k, v] of Object.entries(recipeUsage(recipe))) if (this.stock(k) < v) return false;
    return true;
  }
  missing(recipe) {
    return Object.entries(recipeUsage(recipe)).filter(([k, v]) => this.stock(k) < v).map(([k]) => ITEMS[k].name);
  }
  consume(id, qty) {
    const lots = this.state.inventory[id] || [];
    if (this.stock(id) < qty) return null;
    lots.sort((a, b) => b.age - a.age);
    let left = qty;
    let ageSum = 0;
    for (const l of lots) {
      const take = Math.min(l.qty, left);
      l.qty -= take;
      left -= take;
      ageSum += take * l.age;
      if (left <= 0) break;
    }
    this.state.inventory[id] = lots.filter((l) => l.qty > 0.001);
    return { cost: qty * unitCost(id), age: ageSum / qty };
  }

  order(id, packs, supplier) {
    const s = this.state;
    const sup = SUPPLIERS[supplier] || SUPPLIERS.standard;
    const cost = Math.round(ITEMS[id].cost * packs * sup.markup);
    if (packs < 1) return false;
    if (s.cash < cost) { this.toast('Kas tidak cukup untuk memesan.', 'error'); return false; }
    s.cash -= cost;
    s.pending.push({ id, qty: ITEMS[id].pack * packs, arrive: s.day + sup.lead, cost });
    this.toast(`Pesanan ${ITEMS[id].name} ×${packs} tiba hari ke-${s.day + sup.lead}.`, 'success');
    this.changed();
    return true;
  }

  lowStock() {
    const out = [];
    for (const r of this.activeMenu()) {
      const miss = this.missing(r);
      if (miss.length) out.push({ recipe: r.name, miss });
    }
    return out;
  }

  // ---------- Menu ----------
  activeMenu() { return this.state.menu.filter((r) => r.active); }
  menuSlots() { return this.tierInfo.menuSlots; }
  priceMul() {
    const s = this.state;
    let m = 1;
    for (const p of s.promos) { const pr = PROMOS[p.id]; if (pr && pr.phases.includes(this.phase.id)) m *= pr.price; }
    return m;
  }
  saveRecipe(r) {
    const s = this.state;
    const clean = {
      id: r.id || 'r' + (s.nextId++), name: String(r.name || 'Menu Baru').slice(0, 32), base: BASES[r.base] ? r.base : 'espresso', bean: BEANS[r.bean] ? r.bean : 'house',
      roast: ROASTS[r.roast] ? r.roast : 'medium', shots: clamp(Math.round(r.shots) || 2, 1, 3), ratio: clamp(Number(r.ratio) || 15, 6, 18), milk: MILKS[r.milk] ? r.milk : 'none',
      milkMl: clamp(Math.round(r.milkMl) || 0, 0, 250), sweet: SWEETS[r.sweet] ? r.sweet : 'none', iced: Boolean(r.iced), toppings: (r.toppings || []).filter((t) => TOPPINGS[t]).slice(0, 2),
      price: clamp(Math.round(Number(r.price) / 500) * 500 || 20_000, 5_000, 150_000), active: Boolean(r.active)
    };
    if (clean.milk === 'none') clean.milkMl = 0;
    if (clean.milk !== 'none' && clean.milkMl === 0) clean.milkMl = 120;
    const i = s.menu.findIndex((x) => x.id === clean.id);
    if (clean.active && !(i >= 0 && s.menu[i].active) && this.activeMenu().length >= this.menuSlots()) { clean.active = false; this.toast('Slot menu aktif penuh. Resep disimpan tanpa diaktifkan.', 'warning'); }
    if (i >= 0) s.menu[i] = clean; else s.menu.push(clean);
    this.changed();
    return clean;
  }
  toggleRecipe(id) {
    const r = this.state.menu.find((x) => x.id === id);
    if (!r) return;
    if (!r.active && this.activeMenu().length >= this.menuSlots()) { this.toast(`Slot menu penuh (${this.menuSlots()}). Nonaktifkan menu lain atau upgrade kedai.`, 'warning'); return; }
    r.active = !r.active;
    this.changed();
  }
  deleteRecipe(id) { this.state.menu = this.state.menu.filter((x) => x.id !== id); this.changed(); }
  combos() {
    const act = this.activeMenu();
    return act.filter((r) => r.base !== 'pastry' && r.base !== 'coldbrew').length && act.some((r) => r.base === 'pastry');
  }

  // ---------- Staf ----------
  onShift(role) {
    const h = this.hour;
    return this.state.staff.filter((m) => (!role || m.role === role) && h >= SHIFTS[m.shift].from && h < SHIFTS[m.shift].to);
  }
  energyFactor(m) { return m.energy >= 40 ? 1 : 0.75 + m.energy / 160; }
  perk(m, n) { return m.level >= n; }
  hire(cid) {
    const s = this.state;
    const c = s.candidates.find((x) => x.id === cid);
    if (!c) return;
    if (s.staff.length >= 4 + s.tier * 2) { this.toast('Kapasitas staf penuh untuk ukuran kedai ini.', 'warning'); return; }
    s.staff.push(c);
    s.candidates = s.candidates.filter((x) => x.id !== cid);
    this.toast(`${c.name} bergabung sebagai ${ROLES[c.role].name}.`, 'success');
    this.changed();
  }
  fire(id) { this.state.staff = this.state.staff.filter((m) => m.id !== id); this.changed(); }
  train(id) {
    const m = this.state.staff.find((x) => x.id === id);
    if (!m || m.level >= 3) return;
    const cost = (m.level + 1) * 1_500_000;
    if (this.state.cash < cost) { this.toast('Kas tidak cukup untuk pelatihan.', 'error'); return; }
    this.state.cash -= cost;
    m.level += 1;
    m.speed = Math.min(100, m.speed + 8);
    m.quality = Math.min(100, m.quality + 8);
    m.hospitality = Math.min(100, m.hospitality + 6);
    this.toast(`${m.name} naik level ${m.level}: ${ROLES[m.role].perks[m.level - 1]}`, 'success');
    this.changed();
  }
  setShift(id, shift) { const m = this.state.staff.find((x) => x.id === id); if (m && SHIFTS[shift]) { m.shift = shift; this.changed(); } }
  payroll() { return Math.round(this.state.staff.reduce((a, m) => a + m.wage * SHIFTS[m.shift].pay, 0) * this.diff.wage); }

  // ---------- Peralatan ----------
  eqInfo(k) { const e = this.state.equipment[k]; return { ...EQUIPMENT[k].tiers[e.tier], tier: e.tier, e }; }
  eqFactor(k) {
    const e = this.state.equipment[k];
    if (!e.tier) return 1;
    return (e.cond >= 50 ? 1 : 0.75 + e.cond / 200) * (e.clean >= 40 ? 1 : 0.85);
  }
  upgradeEq(k) {
    const s = this.state;
    const e = s.equipment[k];
    const next = EQUIPMENT[k].tiers[e.tier + 1];
    if (!next) return;
    if (k === 'roaster' && e.tier === 0 && s.rep < 2) { this.toast('Roastery membutuhkan reputasi minimal ★2.', 'warning'); return; }
    if (s.cash < next.cost) { this.toast('Kas tidak cukup untuk upgrade.', 'error'); return; }
    s.cash -= next.cost;
    e.tier += 1;
    e.cond = 100;
    e.clean = 100;
    if (k === 'roaster') s.roastery.owned = true;
    this.toast(`${EQUIPMENT[k].name} naik ke ${next.n}.`, 'success');
    this.emit('rebuild');
    this.changed();
  }
  cleanEq(k) {
    const s = this.state;
    const e = s.equipment[k];
    if (!e.tier || e.broken) return;
    if (s.cash < 20_000) return;
    s.cash -= 20_000;
    e.clean = 100;
    this.toast(`${EQUIPMENT[k].name} dibersihkan.`, 'success');
    this.changed();
  }
  serviceEq(k) {
    const s = this.state;
    const e = s.equipment[k];
    if (!e.tier || e.broken) return;
    if (s.cash < 120_000 * e.tier) { this.toast('Kas tidak cukup untuk servis.', 'error'); return; }
    s.cash -= 120_000 * e.tier;
    s.today.repair += 120_000 * e.tier;
    e.cond = Math.min(100, e.cond + 30);
    this.toast(`${EQUIPMENT[k].name} diservis (descale/kalibrasi).`, 'success');
    this.changed();
  }
  repairCost(k) {
    const tech = this.onShift('TECH').some((m) => this.perk(m, 2));
    return Math.round(400_000 * Math.max(1, this.state.equipment[k].tier) * (tech ? 0.6 : 1));
  }
  repairEq(k) {
    const s = this.state;
    const e = s.equipment[k];
    if (!e.broken || e.repairing) return;
    const cost = this.repairCost(k);
    if (s.cash < cost) { this.toast('Kas tidak cukup untuk perbaikan.', 'error'); return; }
    s.cash -= cost;
    s.today.repair += cost;
    e.repairing = true;
    e.repairLeft = this.onShift('TECH').length ? 40 : 150;
    this.toast(`${EQUIPMENT[k].name} sedang diperbaiki.`, 'info');
    this.changed();
  }
  wearUse(k, n = 1) {
    const e = this.state.equipment[k];
    if (!e.tier) return;
    const tech = this.onShift('TECH').some((m) => this.perk(m, 1));
    e.cond = Math.max(0, e.cond - 0.14 * n * this.diff.wear * (tech ? 0.75 : 1));
    e.clean = Math.max(0, e.clean - 0.9 * n);
    if (!e.broken && e.cond < 40 && Math.random() < 0.012 * (1 + (40 - e.cond) / 20) * this.diff.wear) {
      e.broken = true;
      e.repairing = false;
      this.toast(`⚠️ ${EQUIPMENT[k].name} mogok! Perbaiki di tab Alat.`, 'error');
      this.emit('breakdown', k);
      if (this.onShift('TECH').length) this.repairEq(k);
    }
  }

  // ---------- Roastery ----------
  roastBatch() {
    const s = this.state;
    const e = s.equipment.roaster;
    if (!e.tier || e.broken) { this.toast('Roaster belum tersedia atau sedang rusak.', 'warning'); return; }
    const cap = e.tier * 2;
    if (s.roastery.batchesToday >= cap) { this.toast(`Batas ${cap} batch per hari tercapai.`, 'warning'); return; }
    if (this.consume('green_gayo', 1000) === null) { this.toast('Green bean Gayo kurang (butuh 1.000 g).', 'warning'); return; }
    if (s.cash < 15_000) { this.toast('Kas tidak cukup untuk biaya energi roasting.', 'error'); return; }
    s.cash -= 15_000;
    s.roastery.batchesToday += 1;
    this.addLot('bean_gayo', 850, 0);
    this.wearUse('roaster', 3);
    this.toast('Roasting selesai: +850 g Arabika Gayo segar.', 'success');
    this.emit('roasted');
    this.changed();
  }

  // ---------- Interior ----------
  resetHistory() { this.history = [{ layout: JSON.stringify(this.state.layout), cash: this.state.cash }]; this.historyPtr = 0; }
  pushHistory() {
    this.history = this.history.slice(0, this.historyPtr + 1);
    this.history.push({ layout: JSON.stringify(this.state.layout), cash: this.state.cash });
    if (this.history.length > 40) this.history.shift();
    this.historyPtr = this.history.length - 1;
  }
  undo() { if (this.historyPtr > 0) { this.historyPtr--; this.applyHistory(); } }
  redo() { if (this.historyPtr < this.history.length - 1) { this.historyPtr++; this.applyHistory(); } }
  applyHistory() {
    const h = this.history[this.historyPtr];
    this.state.layout = JSON.parse(h.layout);
    this.state.cash = h.cash;
    this.emit('layout');
    this.changed();
  }
  placeFurniture(type, gx, gz, rot, free = false) {
    const s = this.state;
    const chk = canPlace(s, type, gx, gz, rot);
    if (!chk.ok) { this.toast(chk.reason, 'warning'); return false; }
    const cost = free ? 0 : FURNITURE[type].cost;
    if (s.cash < cost) { this.toast('Kas tidak cukup.', 'error'); return false; }
    s.cash -= cost;
    s.layout.push({ id: 'f' + (s.nextId++), type, gx, gz, rot });
    this.pushHistory();
    this.emit('layout');
    this.changed();
    return true;
  }
  removeFurniture(idx, refund = true) {
    const s = this.state;
    const f = s.layout[idx];
    if (!f) return null;
    s.layout.splice(idx, 1);
    if (refund) s.cash += Math.round(FURNITURE[f.type].cost * 0.6);
    this.pushHistory();
    this.emit('layout');
    this.changed();
    return f;
  }
  rotateFurniture(idx) {
    const s = this.state;
    const f = s.layout[idx];
    if (!f) return;
    const rot = (f.rot + 45) % 360;
    const before = dims(s.tier);
    const chk = canPlace(s, f.type, f.gx, f.gz, rot, idx);
    if (!chk.ok) {
      const alt = canPlace(s, f.type, Math.min(f.gx, before.W - 2), f.gz, rot, idx);
      if (!alt.ok) { this.toast('Tidak bisa diputar di sini: ' + chk.reason, 'warning'); return; }
    }
    f.rot = rot;
    this.pushHistory();
    this.emit('layout');
    this.changed();
  }
  decorScore() {
    const s = this.state;
    let d = THEMES[s.theme.id].decor + (s.theme.counter === 'terrazzo' ? 3 : 2) + (s.theme.wall === 'brick' ? 2 : 0);
    for (const f of s.layout) d += FURNITURE[f.type].decor;
    d += this.tierInfo.tier * 4;
    return clamp(Math.round(d * 1.3), 5, 100);
  }
  setTheme(id) {
    const t = THEMES[id];
    if (!t) return;
    const s = this.state;
    s.theme.id = id;
    const map = { japandi: ['oak', 'cream', 'oak'], industrial: ['concrete', 'brick', 'slate'], warm_wood: ['oak', 'cream', 'oak'], tropical: ['tile', 'sage', 'terrazzo'] };
    [s.theme.floor, s.theme.wall, s.theme.counter] = map[id];
    this.emit('rebuild');
    this.changed();
  }
  setSkin(kind, id) { this.state.theme[kind] = id; this.emit('rebuild'); this.changed(); }
  savePreset(name) {
    const s = this.state;
    s.layoutPresets = s.layoutPresets.filter((p) => p.name !== name).concat([{ name: String(name).slice(0, 24), tier: s.tier, layout: JSON.parse(JSON.stringify(s.layout)), theme: { ...s.theme } }]).slice(-6);
    this.toast('Preset tata letak disimpan.', 'success');
    this.changed();
  }
  loadPreset(name) {
    const s = this.state;
    const p = s.layoutPresets.find((x) => x.name === name);
    if (!p) return;
    const keep = [];
    const probe = { ...s, layout: [] };
    for (const f of p.layout) {
      if (canPlace(probe, f.type, f.gx, f.gz, f.rot).ok) { probe.layout.push(f); keep.push(f); }
    }
    s.layout = JSON.parse(JSON.stringify(keep));
    s.theme = { ...p.theme };
    this.pushHistory();
    this.emit('rebuild');
    this.emit('layout');
    this.changed();
  }

  // ---------- Bisnis ----------
  upgradeTier() {
    const s = this.state;
    const next = TIERS[s.tier];
    if (!next) return;
    if (s.rep < next.rep) { this.toast(`Butuh reputasi ★${next.rep}.`, 'warning'); return; }
    if (s.cash < next.upgrade) { this.toast('Kas tidak cukup untuk ekspansi.', 'error'); return; }
    s.cash -= next.upgrade;
    s.tier += 1;
    const probe = { ...s, layout: [] };
    const keep = s.layout.filter((f) => { if (canPlace(probe, f.type, f.gx, f.gz, f.rot).ok) { probe.layout.push(f); return true; } s.cash += Math.round(FURNITURE[f.type].cost * 0.6); return false; });
    s.layout = keep;
    this.pushHistory();
    this.toast(`${next.name} dibuka! Ruangan lebih luas.`, 'success');
    this.emit('rebuild');
    this.emit('layout');
    this.changed();
  }
  buyChannel(k) {
    const s = this.state;
    const price = { qris: 6_000_000, delivery: 4_000_000 }[k];
    if (s.channels[k]) return;
    if (s.cash < price) { this.toast('Kas tidak cukup.', 'error'); return; }
    s.cash -= price;
    s.channels[k] = true;
    this.toast(k === 'qris' ? 'Kios QRIS aktif: checkout lebih cepat.' : 'Kemitraan pengantaran aktif: rider mulai datang.', 'success');
    this.emit('rebuild');
    this.changed();
  }
  startPromo(id) {
    const s = this.state;
    const p = PROMOS[id];
    if (!p || s.promos.some((x) => x.id === id)) return;
    if (s.cash < p.cost) { this.toast('Kas tidak cukup untuk promo.', 'error'); return; }
    s.cash -= p.cost;
    s.today.promo += p.cost;
    s.promos.push({ id, left: p.days });
    this.toast(`${p.name} aktif ${p.days} hari.`, 'success');
    this.changed();
  }
  buyBranch() {
    const s = this.state;
    if (s.branches >= 3) return;
    if (s.tier < 2 || s.rep < 3.5) { this.toast('Cabang butuh kedai tier 2 dan reputasi ★3,5.', 'warning'); return; }
    if (s.cash < 80_000_000) { this.toast('Kas tidak cukup (Rp 80 juta).', 'error'); return; }
    s.cash -= 80_000_000;
    s.branches += 1;
    this.toast('Cabang baru dibuka! Pendapatan masuk tiap penutupan hari.', 'success');
    this.changed();
  }
  setB2B(kg) { this.state.b2b.kg = clamp(Math.round(kg), 0, 5); this.changed(); }

  // ---------- Alur hari ----------
  rollWeather() {
    const s = this.state;
    const sc = SCENARIOS[s.scenario.id];
    if (sc && sc.weather) return sc.weather;
    const r = Math.random();
    const rain = s.weather === 'HUJAN' ? 0.4 : 0.2;
    return r < rain ? 'HUJAN' : r < rain + 0.3 ? 'MENDUNG' : 'CERAH';
  }

  startDay() {
    const s = this.state;
    if (s.phase !== 'PREP' || s.over) return;
    s.phase = 'OPEN';
    s.minute = 0;
    s.weather = s.forecast;
    s.today = newToday();
    s.roastery.batchesToday = 0;
    this._lastHour = null;
    this.emit('open');
    this.changed();
  }

  // Dipanggil sim; mengembalikan true jika hari berakhir
  tickClock(dMin) {
    const s = this.state;
    if (s.phase !== 'OPEN') return false;
    s.minute += dMin;
    const hr = Math.floor(this.hour);
    if (hr !== this._lastHour) {
      this._lastHour = hr;
      if ((hr === 13 || hr === 17) && !SCENARIOS[s.scenario.id].weather && Math.random() < 0.12) {
        s.weather = pickOne(Object.keys(WEATHER));
        this.toast(`Cuaca berubah: ${WEATHER[s.weather].label}`, 'info');
        this.emit('weather');
      }
    }
    for (const m of s.staff) if (this.onShift().includes(m)) { m.energy = Math.max(0, m.energy - SHIFTS[m.shift].drain * dMin / 60); m.morale = clamp(m.morale - 0.5 * dMin / 60 + (s.today.bounced === 0 ? 0.2 * dMin / 60 : 0), 0, 100); }
    for (const [k, e] of Object.entries(s.equipment)) if (e.repairing) { e.repairLeft -= dMin; if (e.repairLeft <= 0) { e.broken = false; e.repairing = false; e.cond = Math.max(e.cond, 65); this.toast(`${EQUIPMENT[k].name} sudah pulih.`, 'success'); } }
    s.buzz = Math.max(0, s.buzz - 0.0006 * dMin);
    return s.minute >= GAME.dayMinutes;
  }

  closeDay() {
    const s = this.state;
    if (s.phase !== 'OPEN') return null;
    s.phase = 'SETTLE';
    const t = s.today;
    const tierInfo = this.tierInfo;
    let wasteVal = 0;
    for (const [id, lots] of Object.entries(s.inventory)) {
      const shelf = ITEMS[id].shelf;
      for (const l of lots) l.age += 1;
      if (!shelf) continue;
      const bakeBonus = id === 'pastry' && s.staff.some((m) => m.role === 'PASTRY' && m.level >= 1) ? 1 : 0;
      const keep = [];
      for (const l of lots) {
        if (l.age > shelf + bakeBonus) {
          const mul = id === 'pastry' && s.staff.some((m) => m.role === 'PASTRY' && m.level >= 2) ? 0.7 : 1;
          wasteVal += l.qty * unitCost(id) * mul;
        } else keep.push(l);
      }
      s.inventory[id] = keep;
    }
    t.waste += Math.round(wasteVal);
    s.scenarioWaste += Math.round(wasteVal);

    // Penjualan B2B roastery
    let b2b = 0;
    if (s.b2b.kg > 0 && s.roastery.owned) {
      const lots = s.inventory.bean_gayo || [];
      const avail = lots.filter((l) => l.age <= 6).reduce((a, l) => a + l.qty, 0) / 1000;
      const kg = Math.min(avail, s.b2b.kg);
      if (kg >= 0.1) {
        this.consume('bean_gayo', kg * 1000);
        b2b = Math.round(kg * 230_000);
        s.cash += b2b;
      }
    }
    const payroll = this.payroll();
    const util = Math.round((150_000 * s.tier + Object.values(s.equipment).reduce((a, e) => a + e.tier * 20_000, 0)) * this.diff.rent);
    const rent = Math.round(tierInfo.rent * this.diff.rent);
    const avg7 = s.logs.slice(-7).reduce((a, l) => a + l.revenue, 0) / Math.max(1, Math.min(7, s.logs.length));
    const branchNet = s.branches ? Math.round(avg7 * 0.25 * (s.rep / 5) * s.branches - 600_000 * s.branches) : 0;
    s.cash -= payroll + util + rent;
    s.cash += branchNet;
    s.lastBranchIncome = branchNet;

    const avgRating = t.ratings.length ? t.ratings.reduce((a, b) => a + b, 0) / t.ratings.length : s.rep;
    const oldRep = s.rep;
    if (t.ratings.length) s.rep = clamp(s.rep + (avgRating - s.rep) * clamp(0.04 + t.ratings.length / 500, 0.04, 0.22), 1, 5);
    const expenses = t.cogs + t.waste + t.fees + t.promo + t.repair + payroll + util + rent;
    const income = t.revenue + t.tips + b2b + (branchNet > 0 ? branchNet : 0);
    const net = Math.round(income - expenses + (branchNet < 0 ? branchNet : 0));
    const best = Object.entries(t.sales).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const log = {
      day: s.day, revenue: Math.round(t.revenue), tips: Math.round(t.tips), b2b, branch: branchNet, cogs: Math.round(t.cogs), waste: t.waste, fees: Math.round(t.fees), promo: t.promo, repair: t.repair,
      payroll, overhead: util + rent, expenses: Math.round(expenses), net, served: t.served, bounced: t.bounced, rating: Math.round(avgRating * 100) / 100, repDelta: Math.round((s.rep - oldRep) * 100) / 100,
      hourly: t.hourly.slice(), best, weather: s.weather, reviews: t.reviews.slice(0, 4), channels: { ...t.channels }
    };
    s.logs.push(log);
    if (s.logs.length > 60) s.logs.shift();
    s.totalServed += t.served;
    s.scenarioServed += t.served;
    s.deficitDays = s.cash < 0 ? s.deficitDays + 1 : 0;
    if (s.deficitDays >= 3) { s.over = true; }

    // Skenario
    const sc = SCENARIOS[s.scenario.id];
    log.scenario = null;
    if (sc && sc.days && !s.scenario.done && s.day - s.scenario.startDay + 1 >= sc.days) {
      s.scenario.done = true;
      s.scenario.win = Boolean(sc.goal(log, s));
      if (s.scenario.win) { s.cash += sc.reward; log.scenario = { win: true, reward: sc.reward, label: sc.label }; }
      else log.scenario = { win: false, label: sc.label };
    }
    // Promo, staf, peralatan
    s.promos = s.promos.map((p) => ({ ...p, left: p.left - 1 })).filter((p) => p.left > 0);
    for (const m of s.staff) { m.energy = Math.min(100, m.energy + 55); m.morale = clamp(m.morale + (s.cash >= 0 ? 4 : -8), 0, 100); }
    for (const e of Object.values(s.equipment)) if (e.tier) e.clean = Math.max(0, e.clean - 5);
    s.cleanliness = Math.max(40, s.cleanliness - 8);
    this.emit('settled', log);
    this.changed();
    return log;
  }

  nextDay() {
    const s = this.state;
    if (s.phase !== 'SETTLE') return;
    s.day += 1;
    s.phase = 'PREP';
    s.minute = 0;
    this._lastHour = null;
    s.weather = s.forecast;
    s.forecast = this.rollWeather();
    // Pengiriman
    const arrived = s.pending.filter((p) => p.arrive <= s.day);
    s.pending = s.pending.filter((p) => p.arrive > s.day);
    for (const p of arrived) this.addLot(p.id, p.qty, 0);
    if (arrived.length) this.toast(`Pengiriman tiba: ${arrived.length} pesanan.`, 'success');
    if (s.day % 3 === 1) s.candidates = [makeCandidate('BARISTA'), makeCandidate('CASHIER'), makeCandidate('PASTRY'), makeCandidate('TECH'), makeCandidate('CLEANER')].slice(0, 4 + randInt(0, 1));
    s.today = newToday();
    this.changed();
  }
}
