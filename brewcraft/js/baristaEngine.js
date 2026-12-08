// Produksi minuman di bar: antrean pesanan, kecepatan barista, kualitas, keausan alat, dan mini-game barista
import { BASES, BEANS, EQUIPMENT } from './gameData.js?v=2';
import { analyzeRecipe, beanFresh, clamp } from './economyState.js?v=2';

export function stagesFor(recipe) {
  if (recipe.base === 'espresso') return recipe.milk !== 'none' && !recipe.iced ? ['extract', 'steam'] : ['extract'];
  if (recipe.base === 'pourover') return ['bloom', 'pour'];
  if (recipe.base === 'coldbrew') return ['pour'];
  if (recipe.base === 'matcha') return ['whisk'];
  return [];
}

export const STAGE_LABEL = { extract: 'Ekstraksi espresso', steam: 'Steam susu', bloom: 'Bloom', pour: 'Tuang air', whisk: 'Kocok matcha' };

export function neededEquipment(r) {
  const need = [...BASES[r.base].equip];
  if (r.base === 'espresso' && r.milk !== 'none' && !r.iced) need.push('steamer');
  if (r.iced && !need.includes('chiller') && r.base !== 'pastry') need.push('chiller');
  return need;
}

export class BaristaEngine {
  constructor(game) {
    this.game = game;
    this.orders = [];
    this.slots = new Map();
    this.seq = 1;
  }

  reset() { this.orders = []; this.slots = new Map(); }

  submit(recipe, cust, vip = false) {
    const o = { id: this.seq++, recipe, cust, vip, state: 'WAIT', remaining: 0, total: 0, quality: 0, manual: 0, key: null, cost: 0, blocked: false };
    this.orders.push(o);
    return o;
  }

  cancel(o) {
    if (o.state === 'MAKE') this.slots.delete(o.key);
    this.orders = this.orders.filter((x) => x !== o);
  }

  activeSlots() {
    const crew = this.game.onShift('BARISTA');
    return crew.length ? crew.map((m) => ({ key: m.id, m })) : [{ key: 'owner', m: null }];
  }

  staffSpeed(m) {
    if (!m) return 0.7;
    return (0.55 + (m.speed / 100) * 0.9) * this.game.energyFactor(m) * (this.game.perk(m, 2) ? 1.18 : 1);
  }

  duration(o, m) {
    const need = neededEquipment(o.recipe);
    let eq = 1;
    if (need.length) {
      eq = need.reduce((a, k) => { const e = this.game.state.equipment[k]; return a + EQUIPMENT[k].tiers[e.tier].speed * this.game.eqFactor(k); }, 0) / need.length;
    }
    const t = BASES[o.recipe.base].time / (this.staffSpeed(m) * Math.max(0.4, eq));
    return Math.max(0.8, t);
  }

  quality(o, m, beanAge) {
    const g = this.game;
    const a = analyzeRecipe(o.recipe);
    let q = a.quality;
    const need = neededEquipment(o.recipe);
    for (const k of need) {
      const e = g.state.equipment[k];
      q += EQUIPMENT[k].tiers[e.tier].q / Math.max(1, need.length) * 1.4;
      if (e.clean < 40) q -= 4;
      if (e.cond < 50) q -= 3;
    }
    if (m) {
      q += (m.quality - 50) * 0.3;
      if (g.perk(m, 1)) q += 3;
      if (g.perk(m, 3)) q += 6;
    }
    if (o.recipe.base !== 'matcha' && o.recipe.base !== 'pastry') q += (beanFresh(beanAge) - 1) * 35;
    return clamp(Math.round(q), 10, 100);
  }

  // Mini-game: bonus kualitas, tip, dan buzz
  applyManual(o, accuracy) {
    if (!o || o.manual) return;
    o.manual = clamp(accuracy, 0, 1);
    o.quality = clamp(Math.round(o.quality + o.manual * 12), 0, 100);
    if (o.manual > 0.6 && o.state === 'MAKE') o.remaining *= 0.8;
    this.game.state.buzz = Math.min(0.15, this.game.state.buzz + o.manual * 0.02);
  }

  update(dMin) {
    const g = this.game;
    const active = this.activeSlots();
    const keys = new Set(active.map((s) => s.key));
    // Barista yang selesai shift menyerahkan pekerjaannya
    for (const [key, o] of this.slots) {
      if (!keys.has(key)) { o.state = 'WAIT'; o.key = null; this.slots.delete(key); }
    }
    for (const s of active) {
      let o = this.slots.get(s.key);
      if (!o) {
        const next = this.orders.find((x) => x.state === 'WAIT' && !neededEquipment(x.recipe).some((k) => g.state.equipment[k].broken));
        o = next;
        if (o) {
          // Bahan diambil saat produksi dimulai
          let age = 0;
          let cost = 0;
          let ok = true;
          const usage = analyzeRecipe(o.recipe).usage;
          for (const k of Object.keys(usage)) if (g.stock(k) < usage[k]) ok = false;
          if (!ok) { o.state = 'FAIL'; this.orders = this.orders.filter((x) => x !== o); o.cust.onOrderFail(o); o = null; continue; }
          for (const [k, v] of Object.entries(usage)) {
            const used = g.consume(k, v);
            cost += used.cost;
            if (BEANS[o.recipe.bean] && k === BEANS[o.recipe.bean].item) age = used.age;
          }
          g.state.today.cogs += cost;
          o.cost = cost;
          o.state = 'MAKE';
          o.key = s.key;
          o.total = o.remaining = this.duration(o, s.m);
          o.quality = this.quality(o, s.m, age);
          o.maker = s.m;
          for (const k of neededEquipment(o.recipe)) g.wearUse(k);
          this.slots.set(s.key, o);
          g.emit('brew', o);
        }
      }
      if (o && o.state === 'MAKE') {
        o.remaining -= dMin;
        if (o.remaining <= 0) {
          o.state = 'READY';
          this.slots.delete(s.key);
          this.orders = this.orders.filter((x) => x !== o);
          g.emit('orderReady', o);
          o.cust.onDrinkReady(o);
        }
      }
    }
  }

  pending() { return this.orders.length; }

  // Untuk rel tiket di UI dan animasi staf
  tickets() {
    return this.orders.filter((o) => o.state !== 'READY').slice(0, 6).map((o) => ({ id: o.id, name: o.recipe.name, vip: o.vip, state: o.state, manual: o.manual, left: Math.max(0, o.remaining), total: o.total, stages: stagesFor(o.recipe), base: o.recipe.base }));
  }

  slotInfo() {
    return this.activeSlots().map((s, i) => {
      const o = this.slots.get(s.key);
      return { index: i, key: s.key, staff: s.m, action: o ? (o.recipe.base === 'pourover' || o.recipe.base === 'coldbrew' ? 'pour' : 'espresso') : 'idle' };
    });
  }

  findOrder(id) { return this.orders.find((o) => o.id === id); }
}

