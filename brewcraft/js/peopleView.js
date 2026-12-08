// Tampilan 3D pelanggan, rider, dan staf: menyelaraskan Walker simulasi dengan model humanoid
import * as THREE from 'three';
import { createHuman, animateHuman, pick, SHIRT_TONES } from './humanoid.js?v=1';
import { THEMES } from './gameData.js?v=1';

const PERSONA_SHIRT = { commuter: [0x1f2937, 0x1e3a8a, 0x111111], wfc: [0x5b6770, 0x0f766e, 0xe7e5e4], hopper: [0xe879a0, 0xf59e0b, 0x8b5cf6], connoisseur: [0x3b2a1e, 0x14532d, 0x111111], group: SHIRT_TONES };

export class PeopleView {
  constructor(sm, game, cust, bar) {
    this.sm = sm;
    this.game = game;
    this.cust = cust;
    this.bar = bar;
    this.group = new THREE.Group();
    sm.scene.add(this.group);
    this.map = new Map();
    this.staffW = new Map();
    sm.registerUpdatable((t) => this.sync(t));
  }

  _make(opts) {
    const human = createHuman({ detail: this.map.size < 22 ? 'high' : 'low', ...opts });
    const holder = new THREE.Group();
    holder.add(human.group);
    this.group.add(holder);
    return { human, holder };
  }

  _touch(seen, key, w, opts, t, energy = 0.5) {
    let e = this.map.get(key);
    if (!e) { e = this._make(opts()); this.map.set(key, e); }
    seen.add(key);
    e.holder.position.set(w.x, 0, w.z);
    e.holder.rotation.y = w.face;
    animateHuman(e.human, w.action, t, energy);
  }

  sync(t) {
    const g = this.game;
    if (!g.state || !this.cust) return;
    const seen = new Set();
    for (const c of this.cust.customers) {
      c.walkers.forEach((w, i) => this._touch(seen, w, w, () => ({ shirt: pick(PERSONA_SHIRT[c.personaId]), hairStyle: undefined }), t));
    }
    for (const r of this.cust.riders) this._touch(seen, r.w, r.w, () => ({ shirt: 0x16a34a, hairStyle: 'cap' }), t);

    const A = this.cust.A;
    const theme = THEMES[g.state.theme.id];
    const slots = this.bar.slotInfo();
    const staff = g.onShift();
    const keep = new Set();
    const stand = (key, x, z, face, action, shirt, look = {}) => {
      let w = this.staffW.get(key);
      if (!w) { w = { x, z, face }; this.staffW.set(key, w); }
      Object.assign(w, { x, z, face, action });
      keep.add(key);
      this._touch(seen, w, w, () => ({ shirt, ...look }), t, 0.7);
    };
    slots.forEach((s, i) => {
      const p = A.baristas[i % A.baristas.length];
      const pour = s.action === 'pour';
      stand(s.key, p.x, pour ? A.zb + 1.5 : p.z, pour ? 0 : Math.PI, s.action === 'idle' ? 'idle' : s.action, s.staff ? theme.accent : 0x6b7280, s.staff ? { hairStyle: 'bun' } : { hairStyle: 'short' });
    });
    const line = this.cust.line.length;
    for (const m of staff) {
      if (m.role === 'CASHIER') stand(m.id, A.cashier.x, A.cashier.z, 0, line ? 'serve' : 'idle', 0xe7e5e4);
      else if (m.role === 'PASTRY') stand(m.id, A.pastry.x, A.pastry.z, 0, this.bar.pending() ? 'serve' : 'idle', 0xf5d0a9);
      else if (m.role === 'TECH') {
        const broken = Object.values(g.state.equipment).some((e) => e.broken);
        const p = g.state.roastery.owned ? A.roasterSpot : A.baristas[A.baristas.length - 1];
        stand(m.id, p.x, p.z + 0.2, Math.PI, broken ? 'wipe' : 'idle', 0x374151);
      } else if (m.role === 'CLEANER') {
        const stops = [{ x: -A.W * 0.2, z: A.D * 0.2 }, { x: 0, z: A.D * 0.28 }, { x: A.W * 0.15, z: A.D * 0.22 }, { x: -A.W * 0.15, z: A.D * 0.15 }];
        const w = this.staffW.get(m.id) || { x: stops[0].x, z: stops[0].z, face: 0, stop: 0, wait: 0 };
        const tgt = stops[w.stop % stops.length];
        const d = Math.hypot(tgt.x - w.x, tgt.z - w.z);
        if (d > 0.1) { w.x += ((tgt.x - w.x) / d) * 0.03 * (g.state.phase === 'OPEN' ? 1 : 0); w.z += ((tgt.z - w.z) / d) * 0.03 * (g.state.phase === 'OPEN' ? 1 : 0); w.face = Math.atan2(tgt.x - w.x, tgt.z - w.z); w.action = 'walk'; }
        else { w.wait = (w.wait || 0) + 1; w.action = 'wipe'; if (w.wait > 160) { w.wait = 0; w.stop++; } }
        this.staffW.set(m.id, w);
        keep.add(m.id);
        this._touch(seen, w, w, () => ({ shirt: 0x2f8f4e }), t, 0.6);
      }
    }
    for (const [k, e] of this.map) {
      if (!seen.has(k)) { this.group.remove(e.holder); this.map.delete(k); }
    }
    for (const k of this.staffW.keys()) if (!keep.has(k)) this.staffW.delete(k);
  }

  dispose() {
    this.sm.scene.remove(this.group);
    this.map.clear();
  }
}
