// AI pelanggan: kedatangan, antrean, pesanan, tunggu, duduk, kepuasan, tip, dan ulasan
import { PERSONAS, WEATHER, PROMOS, SCENARIOS, GAME } from './gameData.js?v=2';
import { analyzeRecipe, clamp, rand, randInt, pickOne } from './economyState.js?v=2';
import { Nav, anchors, seatUnits } from './cafeLayout.js?v=2';

const BASE_RATE = [8, 13, 19]; // pelanggan per jam pada kondisi normal
const HOUR_CURVE = { 7: 1.4, 8: 1.9, 9: 1.5, 10: 1.0, 11: 1.2, 12: 2.0, 13: 1.8, 14: 1.0, 15: 1.1, 16: 1.5, 17: 1.6, 18: 1.3, 19: 1.2, 20: 1.5, 21: 1.0 };
const WALK = 2.6; // meter per menit game

export class Walker {
  constructor(x, z) {
    this.x = x; this.z = z; this.face = 0; this.path = []; this.speed = WALK; this.seated = false; this.action = 'idle'; this.idleAction = 'idle';
  }
  go(points, speed) { this.path = points.map((p) => ({ ...p })); if (speed) this.speed = speed; this.seated = false; }
  get moving() { return this.path.length > 0; }
  step(dMin) {
    let d = this.speed * dMin;
    while (d > 0 && this.path.length) {
      const p = this.path[0];
      const dx = p.x - this.x;
      const dz = p.z - this.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= d) { this.x = p.x; this.z = p.z; d -= dist; this.path.shift(); if (p.face !== undefined) this.face = p.face; }
      else { this.x += (dx / dist) * d; this.z += (dz / dist) * d; this.face = Math.atan2(dx, dz); d = 0; }
    }
    this.action = this.moving ? 'walk' : this.idleAction;
  }
}

const REVIEW = {
  speed: { good: ['Antreannya cepat sekali.', 'Pesanan datang tanpa menunggu lama.'], bad: ['Menunggu terlalu lama untuk satu gelas kopi.', 'Antrean panjang dan lambat.'] },
  quality: { good: ['Rasa kopinya mantap dan seimbang.', 'Kualitas seduhan di atas rata-rata.'], bad: ['Rasa kopinya hambar dan kurang konsisten.', 'Seduhannya kurang pas.'] },
  price: { good: ['Harga sepadan dengan rasanya.', 'Murah untuk kualitas segini.'], bad: ['Harganya terlalu mahal untuk rasa ini.', 'Overpriced.'] },
  ambience: { good: ['Interiornya cantik dan nyaman difoto.', 'Suasananya hangat dan menenangkan.'], bad: ['Dekorasinya biasa saja dan agak sepi.', 'Suasana kurang hidup.'] },
  comfort: { good: ['Tempat duduknya nyaman.', 'Colokan listrik tersedia, cocok untuk kerja.'], bad: ['Susah cari tempat duduk atau colokan.', 'Tempatnya kurang nyaman.'] }
};

export class CustomerSystem {
  constructor(game, bar) {
    this.game = game;
    this.bar = bar;
    this.customers = [];
    this.line = [];
    this.riders = [];
    this.acc = 0;
    this.seq = 1;
    this.occ = new Map();
    this.rebuild();
  }

  rebuild() {
    const s = this.game.state;
    this.nav = new Nav(s);
    this.A = anchors(s);
    this.units = seatUnits(s);
    this.occ = new Map();
    this.A.kiosk = { x: this.A.xb + this.A.barLen + 2.4, z: this.A.zb + 4.3 };
    this.A.wait = { x: this.A.xb + this.A.barLen + 1.3, z: this.A.zb + 3.4 };
  }

  reset() {
    this.customers = [];
    this.line = [];
    this.riders = [];
    this.acc = 0;
    this.occ = new Map();
    this.rebuild();
  }

  // ---------- Permintaan ----------
  promoMul() {
    const g = this.game;
    let m = 1;
    for (const p of g.state.promos) {
      const pr = PROMOS[p.id];
      if (pr && pr.phases.includes(g.phase.id) && (!pr.weather || pr.weather === g.state.weather)) m *= pr.demand;
    }
    return m;
  }

  rate() {
    const g = this.game;
    const s = g.state;
    const sc = SCENARIOS[s.scenario.id];
    const h = Math.floor(g.hour);
    return (BASE_RATE[s.tier - 1] / 60) * (HOUR_CURVE[h] || 1) * (0.55 + s.rep * 0.22) * (0.85 + g.decorScore() / 330)
      * WEATHER[s.weather].dine * this.promoMul() * g.diff.demand * ((sc && sc.demand) || 1) * (1 + s.buzz) * (0.7 + s.cleanliness / 300);
  }

  pickPersona() {
    const g = this.game;
    const ph = g.phase.id;
    const w = Object.entries(PERSONAS).map(([id, p]) => [id, p.weight[ph] * (id === 'wfc' ? WEATHER[g.state.weather].wfc : 1)]);
    let r = Math.random() * w.reduce((a, b) => a + b[1], 0);
    for (const [id, v] of w) { r -= v; if (r <= 0) return id; }
    return w[0][0];
  }

  // ---------- Siklus ----------
  update(dMin) {
    const g = this.game;
    const s = g.state;
    if (s.phase !== 'OPEN') return;
    // Kebersihan
    const cleaners = g.onShift('CLEANER');
    s.cleanliness = clamp(s.cleanliness + cleaners.reduce((a, m) => a + (0.06 + m.clean / 1500 + (g.perk(m, 1) ? 0.03 : 0) + (g.perk(m, 3) ? 0.05 : 0)) * g.energyFactor(m), 0) * dMin - 0.01 * dMin, 0, 100);

    if (s.minute < GAME.dayMinutes - 40) {
      this.acc += this.rate() * dMin;
      while (this.acc >= 1) { this.acc -= 1; this.spawn(this.pickPersona()); }
      if (s.channels.delivery) {
        this.accD = (this.accD || 0) + (BASE_RATE[s.tier - 1] / 60) * 0.2 * (HOUR_CURVE[Math.floor(g.hour)] || 1) * (0.55 + s.rep * 0.22) * WEATHER[s.weather].delivery * g.diff.demand * dMin;
        while (this.accD >= 1) { this.accD -= 1; this.spawnDelivery(); }
      }
    }
    this.serveLine(dMin);
    for (const c of this.customers.slice()) this.stepCustomer(c, dMin);
    for (const r of this.riders.slice()) {
      r.w.step(dMin);
      if (!r.w.moving && r.stage === 'in') { r.stage = 'out'; r.w.go([this.A.door, this.A.street]); }
      else if (!r.w.moving && r.stage === 'out') this.riders = this.riders.filter((x) => x !== r);
    }
  }

  line_limit() { return 5 + this.game.state.tier * 2; }

  spawn(personaId) {
    const g = this.game;
    const s = g.state;
    const P = PERSONAS[personaId];
    if (this.customers.length >= 46) return;
    if (this.line.length >= this.line_limit() && Math.random() < 0.6) { s.today.bounced++; return; }
    const size = randInt(P.party[0], P.party[1]);
    const kiosk = s.channels.qris && Math.random() < 0.45;
    const c = {
      id: this.seq++, personaId, P, size, channel: kiosk ? 'kiosk' : Math.random() < P.takeaway ? 'take' : 'dine', state: 'ENTER', waited: 0, t: 0,
      patience: P.patience * g.diff.patience * rand(0.85, 1.25), orders: [], ready: 0, need: 0, failed: 0, bill: 0, qSum: 0, qN: 0, ratioSum: 0, ratioN: 0, manualSum: 0,
      seatUnit: -1, seats: [], noSeat: false, outletOk: true, stay: 0, vip: Boolean(P.vip), soldOut: false, hosp: 0.5,
      walkers: Array.from({ length: size }, (_, i) => new Walker(this.A.street.x + (i % 2) * 0.6 - 0.3, this.A.street.z + Math.floor(i / 2) * 0.7)),
      onDrinkReady: (o) => this.drinkReady(c, o), onOrderFail: (o) => this.orderFail(c, o)
    };
    c.walkers.forEach((w) => { w.idleAction = 'idle'; });
    this.customers.push(c);
    if (c.channel === 'kiosk') this.walkAll(c, this.A.kiosk, 0.5);
    else { this.line.push(c); this.layoutLine(); }
  }

  spawnDelivery() {
    const g = this.game;
    const personaId = pickOne(['commuter', 'wfc', 'hopper']);
    const c = {
      id: this.seq++, personaId, P: PERSONAS[personaId], size: 1, channel: 'delivery', state: 'WAIT', waited: 0, t: 0, patience: 55 * g.diff.patience, orders: [], ready: 0, need: 0, failed: 0, bill: 0,
      qSum: 0, qN: 0, ratioSum: 0, ratioN: 0, manualSum: 0, seatUnit: -1, seats: [], noSeat: false, outletOk: true, stay: 0, vip: false, soldOut: false, hosp: 0.5, walkers: [],
      onDrinkReady: (o) => this.drinkReady(c, o), onOrderFail: (o) => this.orderFail(c, o)
    };
    this.customers.push(c);
    this.placeOrder(c);
  }

  walkAll(c, target, spread = 0.5) {
    c.walkers.forEach((w, i) => {
      const to = { x: target.x + (i % 2 ? spread : -spread) * Math.min(1, i), z: target.z + Math.floor(i / 2) * 0.6 };
      w.go(this.nav.path(w, to));
    });
  }

  layoutLine() {
    this.line.forEach((c, i) => {
      const slot = this.A.queue[Math.min(i, this.A.queue.length - 1)];
      if (c.state === 'ENTER' || c.state === 'QUEUE') {
        const first = c.walkers[0];
        if (c.state === 'ENTER' && Math.hypot(first.x - this.A.street.x, first.z - this.A.street.z) < 0.5) c.walkers.forEach((w, k) => w.go(this.nav.path(w, { x: slot.x + (k ? 0.45 : 0), z: slot.z + k * 0.35 })));
        else c.walkers.forEach((w, k) => w.go([{ x: slot.x + (k ? 0.45 : 0), z: slot.z + k * 0.35, face: Math.PI }]));
        c.slot = i;
      }
    });
  }

  serviceTime(c) {
    const g = this.game;
    if (c.channel === 'kiosk') return 0.8;
    const cash = g.onShift('CASHIER');
    const m = cash[0];
    const speed = m ? (0.6 + (m.hospitality / 100) * 0.8) * g.energyFactor(m) * (g.perk(m, 3) ? 1.4 : 1) : 0.6;
    c.hosp = m ? m.hospitality / 100 : 0.4;
    c.cashier = m || null;
    return (1.5 + 0.35 * (c.size - 1)) / speed;
  }

  serveLine(dMin) {
    const g = this.game;
    const slots = Math.max(1, g.onShift('CASHIER').length);
    const serving = this.line.slice(0, slots);
    for (const c of serving) {
      if (c.state === 'QUEUE') {
        c.state = 'ORDERING';
        c.t = this.serviceTime(c);
      } else if (c.state === 'ORDERING') {
        c.t -= dMin;
        if (c.t <= 0) {
          this.line = this.line.filter((x) => x !== c);
          this.placeOrder(c);
          this.layoutLine();
        }
      }
    }
  }

  // ---------- Pesanan ----------
  chooseRecipe(c) {
    const g = this.game;
    const menu = g.activeMenu().filter((r) => g.canMake(r));
    if (!menu.length) return null;
    const pm = g.priceMul();
    const w = menu.map((r) => {
      const a = analyzeRecipe(r);
      const price = clamp((1.6 - (r.price * pm) / a.fair) / 0.9, 0.05, 1);
      const appeal = (c.P.pref[r.base] || 0.5) * (0.4 + price) * (0.5 + a.quality / 100) * (c.personaId === 'connoisseur' ? 0.5 + a.quality / 60 : 1);
      return [r, appeal * (r.base === 'pastry' ? 0.25 : 1)];
    });
    let r = Math.random() * w.reduce((a, b) => a + b[1], 0);
    for (const [rec, v] of w) { r -= v; if (r <= 0) return rec; }
    return w[0][0];
  }

  placeOrder(c) {
    const g = this.game;
    const s = g.state;
    const drinks = g.activeMenu().filter((r) => r.base !== 'pastry');
    const pastry = g.activeMenu().find((r) => r.base === 'pastry');
    for (let i = 0; i < c.size; i++) {
      const rec = this.chooseRecipe(c);
      if (!rec) break;
      if (rec.base === 'pastry') { this.addPastry(c, rec); continue; }
      c.orders.push({ recipe: rec, bar: this.bar.submit(rec, c, c.vip), pastry: false });
      c.need++;
    }
    // Pastry pendamping (pairing)
    if (pastry && c.need > 0 && g.canMake(pastry)) {
      const upsell = c.cashier && g.perk(c.cashier, 2) ? 0.08 : 0;
      const baker = s.staff.some((m) => m.role === 'PASTRY' && m.level >= 3) ? 0.08 : 0;
      const prob = clamp(c.P.pref.pastry * 0.1 + (g.combos() ? 0.1 : 0) + upsell + baker, 0, 0.7);
      if (Math.random() < prob) this.addPastry(c, pastry);
    }
    if (!drinks.length || c.need + c.orders.filter((o) => o.pastry).length === 0) { c.soldOut = true; this.finish(c, 'soldout'); return; }
    c.state = 'WAIT';
    c.t = 0;
    if (c.channel !== 'delivery') this.walkAll(c, this.A.wait, 0.55);
    if (c.orders.every((o) => o.pastry)) this.maybePickup(c);
  }

  addPastry(c, rec) {
    const used = this.game.consume('pastry', 1);
    if (!used) return;
    this.game.state.today.cogs += used.cost;
    c.orders.push({ recipe: rec, bar: null, pastry: true, quality: 65 });
    c.qSum += 65; c.qN++;
    const a = analyzeRecipe(rec);
    c.ratioSum += rec.price * this.game.priceMul() / a.fair; c.ratioN++;
  }

  drinkReady(c, o) {
    c.ready++;
    c.qSum += o.quality; c.qN++;
    c.manualSum += o.manual || 0;
    const a = analyzeRecipe(o.recipe);
    c.ratioSum += (o.recipe.price * this.game.priceMul()) / a.fair; c.ratioN++;
    const e = c.orders.find((x) => x.bar === o);
    if (e) e.done = true;
    this.maybePickup(c);
  }

  orderFail(c) {
    c.failed++;
    if (c.failed >= c.need) { c.soldOut = true; this.finish(c, 'soldout'); }
    else this.maybePickup(c);
  }

  maybePickup(c) {
    if (c.state !== 'WAIT') return;
    const pending = c.orders.filter((o) => !o.pastry).length - c.ready - c.failed;
    if (pending > 0) return;
    this.pickup(c);
  }

  pickup(c) {
    const g = this.game;
    const s = g.state;
    const t = s.today;
    const pm = g.priceMul();
    let bill = 0;
    for (const o of c.orders) {
      if (o.bar && !o.done) continue;
      bill += Math.round(o.recipe.price * pm);
      t.sales[o.recipe.name] = (t.sales[o.recipe.name] || 0) + 1;
    }
    c.bill = bill;
    const fee = c.channel === 'delivery' ? bill * 0.2 : c.channel === 'kiosk' ? bill * 0.007 : 0;
    s.cash += bill - fee;
    t.revenue += bill;
    t.fees += fee;
    t.channels[c.channel]++;
    t.served += c.size;
    t.hourly[Math.min(23, Math.floor(g.hour))] += bill;
    g.emit('sale', { bill, c });
    if (c.channel === 'delivery') {
      const r = { w: new Walker(this.A.street.x, this.A.street.z), stage: 'in' };
      r.w.idleAction = 'idle';
      r.w.go(this.nav.path(r.w, this.A.pickupDesk));
      this.riders.push(r);
      this.finish(c, 'delivery');
      return;
    }
    if (c.channel === 'take') { this.finish(c, 'take'); return; }
    this.seatCustomer(c);
  }

  // ---------- Duduk ----------
  freeSeats(u) {
    const used = this.occ.get(u.idx) || new Set();
    return u.seats.map((_, i) => i).filter((i) => !used.has(i));
  }

  seatCustomer(c) {
    const g = this.game;
    const rain = g.state.weather === 'HUJAN';
    const cand = this.units.filter((u) => this.freeSeats(u).length >= c.size && !(u.patio && rain));
    if (!cand.length) {
      c.noSeat = true;
      this.finish(c, 'noseat');
      return;
    }
    const score = (u) => {
      let v = Math.random() * 1.5;
      if (c.personaId === 'wfc') v += u.outlets ? 4 : -2;
      if (c.personaId === 'hopper') v += u.type === 'sofa' || u.patio ? 2.5 : 0;
      if (c.personaId === 'group') v += (u.type === 'sofa' || u.type === 'table_4') ? 2 : 0;
      if (c.personaId === 'commuter') v -= Math.hypot(u.center.x - this.A.door.x, u.center.z - this.A.door.z) * 0.12;
      return v;
    };
    cand.sort((a, b) => score(b) - score(a));
    const u = cand[0];
    const free = this.freeSeats(u).slice(0, c.size);
    const set = this.occ.get(u.idx) || new Set();
    free.forEach((i) => set.add(i));
    this.occ.set(u.idx, set);
    c.seatUnit = u.idx;
    c.seats = free;
    c.outletOk = !(c.P.needsOutlet) || u.outlets > 0;
    c.state = 'SEATING';
    c.walkers.forEach((w, i) => {
      const seat = u.seats[free[i]];
      const p = this.nav.path(w, { x: seat.x, z: seat.z }, u.idx);
      p[p.length - 1] = { x: seat.x, z: seat.z, face: seat.face };
      w.go(p);
    });
  }

  stepCustomer(c, dMin) {
    const g = this.game;
    for (const w of c.walkers) w.step(dMin);
    const arrived = c.walkers.every((w) => !w.moving);
    switch (c.state) {
      case 'ENTER':
        c.waited += 0; // waktu jalan tidak dihitung
        if (arrived) {
          if (c.channel === 'kiosk') { c.state = 'ORDERING'; c.t = this.serviceTime(c); c.kioskT = true; }
          else c.state = 'QUEUE';
        }
        break;
      case 'QUEUE':
      case 'WAIT':
        c.waited += dMin;
        if (c.channel === 'delivery' ? c.waited > c.patience * 1.6 : c.waited > c.patience) this.bounce(c);
        break;
      case 'ORDERING':
        c.waited += dMin;
        if (c.kioskT) {
          c.t -= dMin;
          if (c.t <= 0) { c.kioskT = false; this.placeOrder(c); }
        }
        break;
      case 'SEATING':
        if (arrived) {
          c.state = 'STAY';
          const rain = WEATHER[g.state.weather].wfc;
          c.stay = Math.min(rand(c.P.stay[0], c.P.stay[1]) * (c.personaId === 'wfc' ? rain : 1), GAME.dayMinutes - g.state.minute + 5);
          c.walkers.forEach((w, i) => { w.idleAction = c.personaId === 'wfc' ? 'type' : c.size > 1 ? (i % 2 ? 'chat' : 'sip') : 'sip'; w.seated = true; });
          g.state.cleanliness = Math.max(0, g.state.cleanliness - 0.5 * c.size);
        }
        break;
      case 'STAY':
        c.stay -= dMin;
        if (c.stay <= 0 || g.state.minute >= GAME.dayMinutes - 1) this.finish(c, 'dine');
        break;
      case 'LEAVE':
        if (arrived) this.remove(c);
        break;
      default:
        break;
    }
  }

  bounce(c) {
    for (const o of c.orders) if (o.bar && !o.done) this.bar.cancel(o.bar);
    this.line = this.line.filter((x) => x !== c);
    this.layoutLine();
    this.game.state.today.bounced++;
    this.finish(c, 'bounce');
  }

  release(c) {
    if (c.seatUnit >= 0) {
      const set = this.occ.get(c.seatUnit);
      if (set) c.seats.forEach((i) => set.delete(i));
    }
    c.seatUnit = -1;
  }

  remove(c) {
    this.customers = this.customers.filter((x) => x !== c);
  }

  // ---------- Kepuasan dan ulasan ----------
  finish(c, reason) {
    const g = this.game;
    const s = g.state;
    const t = s.today;
    this.release(c);
    c.walkers.forEach((w) => { w.seated = false; w.idleAction = 'idle'; });
    const P = c.P;
    const waitScore = clamp(1 - c.waited / (P.patience * g.diff.patience * 1.1), 0, 1);
    const qAvg = c.qN ? c.qSum / c.qN : 40;
    const qScore = clamp((qAvg - (c.personaId === 'connoisseur' ? 45 : 30)) / (c.personaId === 'connoisseur' ? 45 : 55), 0, 1);
    const ratio = c.ratioN ? c.ratioSum / c.ratioN : 1;
    const priceScore = clamp((1.6 - ratio) / 0.9, 0, 1);
    const ambience = clamp(g.decorScore() / 100 * 0.75 + s.cleanliness / 400, 0, 1);
    let comfort = c.channel === 'dine' ? (c.noSeat ? 0.2 : c.outletOk ? 1 : 0.35) : 0.75;
    if (c.channel === 'dine') comfort = comfort * 0.8 + (s.cleanliness / 100) * 0.2;
    const parts = { speed: waitScore, quality: qScore, price: priceScore, ambience, comfort };
    let total = 0;
    let wsum = 0;
    for (const k of Object.keys(parts)) { total += P.w[k] * parts[k]; wsum += P.w[k]; }
    total /= wsum;
    let stars = 1 + 4 * total + (c.hosp - 0.5) * 0.5 + c.manualSum * 0.4;
    if (reason === 'soldout') stars = 1.8;
    if (reason === 'bounce') stars = Math.min(stars, 1.6);
    stars = Math.round(clamp(stars, 1, 5) * 10) / 10;
    t.ratings.push(stars);
    if (reason === 'soldout') t.bounced++;
    // Tip
    if ((reason === 'dine' || reason === 'take' || reason === 'delivery') && stars >= 4) {
      const perk = c.cashier && g.perk(c.cashier, 1) ? 1.3 : 1;
      const tip = Math.round(c.bill * rand(0.04, 0.12) * P.tip * perk * (1 + c.manualSum * 1.2));
      s.cash += tip;
      t.tips += tip;
    }
    // Ulasan
    if (t.reviews.length < 30 && (stars >= 4.3 || stars <= 2.6 || Math.random() < 0.15)) {
      const keys = Object.keys(parts).filter((k) => P.w[k] >= 0.1);
      keys.sort((a, b) => parts[b] - parts[a]);
      const pick = stars >= 3.5 ? keys[0] : keys[keys.length - 1];
      const bank = REVIEW[pick][stars >= 3.5 ? 'good' : 'bad'];
      const text = reason === 'soldout' ? 'Menu yang saya cari habis. Kecewa.' : reason === 'bounce' ? 'Menyerah, antreannya tidak bergerak.' : pickOne(bank);
      t.reviews.push({ stars, text, persona: P.name, icon: P.icon });
    }
    if (c.channel === 'delivery') { this.customers = this.customers.filter((x) => x !== c); return; }
    this.line = this.line.filter((x) => x !== c);
    c.state = 'LEAVE';
    c.walkers.forEach((w) => w.go(this.nav.path(w, this.A.door).concat([this.A.street])));
  }

  // Dipanggil saat tutup: semua pelanggan yang tersisa dipulangkan
  closeAll() {
    for (const c of this.customers.slice()) {
      if (c.state === 'STAY' || c.state === 'SEATING') this.finish(c, 'dine');
      else if (c.state !== 'LEAVE') { for (const o of c.orders) if (o.bar && !o.done) this.bar.cancel(o.bar); this.game.state.today.bounced++; this.finish(c, 'bounce'); }
    }
    this.customers = [];
    this.line = [];
    this.riders = [];
    this.occ = new Map();
    this.bar.reset();
  }

  snapshot() {
    const used = [...this.occ.values()].reduce((a, s) => a + s.size, 0);
    return { inside: this.customers.length, line: this.line.length, seatsUsed: used, seatsTotal: this.units.reduce((a, u) => a + u.seats.length, 0), orders: this.bar.pending() };
  }
}

