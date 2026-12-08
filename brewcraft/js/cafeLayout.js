// Logika tata letak murni (tanpa THREE): grid 1 m, tabrakan, posisi kursi, dan pencarian jalur
import { FURNITURE, TIERS } from './gameData.js?v=1';

export const PATIO_ROWS = 3;
export const STREET_ROWS = 7;

export function dims(tier) {
  const t = TIERS[Math.max(0, Math.min(2, (tier || 1) - 1))];
  return { W: t.w, D: t.d, barLen: Math.round(t.w * 0.55) };
}

const inRect = (gx, gz, r) => gx >= r[0] && gx < r[2] && gz >= r[1] && gz < r[3];

// Area terlarang untuk furnitur
export function reservedRects(state) {
  const { W, D, barLen } = dims(state.tier);
  const list = [[0, 0, barLen + 3, 5], [W - 3, D - 2, W, D]];
  if (state.roastery && state.roastery.owned) list.push([W - 5, 0, W, 4]);
  return list;
}

// Area yang tidak bisa dilewati orang
export function navBlockedRects(state) {
  const { W, D, barLen } = dims(state.tier);
  const list = [[0, 0, barLen + 1, 3]];
  if (state.roastery && state.roastery.owned) list.push([W - 5, 0, W, 4]);
  return list;
}

export function footprint(type, rot = 0) {
  const def = FURNITURE[type];
  const a = ((rot % 180) + 180) % 180 * Math.PI / 180;
  const c = Math.abs(Math.cos(a));
  const s = Math.abs(Math.sin(a));
  return { w: Math.max(1, Math.ceil(def.w * c + def.d * s - 1e-6)), d: Math.max(1, Math.ceil(def.w * s + def.d * c - 1e-6)) };
}

export const centerOf = (state, item) => {
  const { W, D } = dims(state.tier);
  const f = footprint(item.type, item.rot);
  return { x: item.gx + f.w / 2 - W / 2, z: item.gz + f.d / 2 - D / 2 };
};

export function canPlace(state, type, gx, gz, rot, ignoreIdx = -1) {
  const def = FURNITURE[type];
  const { W, D } = dims(state.tier);
  const f = footprint(type, rot);
  const maxZ = D + PATIO_ROWS;
  if (gx < 0 || gz < 0 || gx + f.w > W || gz + f.d > maxZ) return { ok: false, reason: 'Di luar area kedai' };
  const inPatio = gz >= D;
  const cross = gz < D && gz + f.d > D;
  if (cross) return { ok: false, reason: 'Tidak boleh menembus dinding kaca' };
  if (def.patio && !inPatio) return { ok: false, reason: 'Set teras hanya di teras luar' };
  if (!def.patio && inPatio && !['plant', 'lamp'].includes(type)) return { ok: false, reason: 'Teras hanya untuk set teras, tanaman, dan lampu' };
  if (!inPatio) {
    for (const r of reservedRects(state)) {
      if (gx < r[2] && gx + f.w > r[0] && gz < r[3] && gz + f.d > r[1]) return { ok: false, reason: 'Area bar, antrean, atau pintu masuk' };
    }
  }
  if (def.flat) return { ok: true };
  for (let i = 0; i < state.layout.length; i++) {
    if (i === ignoreIdx) continue;
    const o = state.layout[i];
    if (FURNITURE[o.type].flat) continue;
    const of = footprint(o.type, o.rot);
    if (gx < o.gx + of.w && gx + f.w > o.gx && gz < o.gz + of.d && gz + f.d > o.gz) return { ok: false, reason: 'Bertabrakan dengan furnitur lain' };
  }
  return { ok: true };
}

export function seatUnits(state) {
  const units = [];
  state.layout.forEach((item, idx) => {
    const def = FURNITURE[item.type];
    if (!def.seats) return;
    const c = centerOf(state, item);
    const th = (item.rot || 0) * Math.PI / 180;
    const cos = Math.cos(th);
    const sin = Math.sin(th);
    units.push({
      idx, type: item.type, patio: Boolean(def.patio), outlets: def.outlets || 0, center: c,
      seats: def.seats.map(([sx, sz, face]) => ({ x: c.x + sx * cos + sz * sin, z: c.z - sx * sin + sz * cos, face: face + th }))
    });
  });
  return units;
}

export function anchors(state) {
  const { W, D, barLen } = dims(state.tier);
  const xb = -W / 2;
  const zb = -D / 2;
  const bars = [2.9, 4.4, 5.8, 7.2, 8.6].filter((x) => x < barLen);
  return {
    W, D, barLen, xb, zb,
    door: { x: W / 2 - 2, z: D / 2 + 0.3 },
    street: { x: W / 2 - 2, z: D / 2 + PATIO_ROWS + 5 },
    register: { x: xb + 1.6, z: zb + 2.5 },
    cashier: { x: xb + 1.6, z: zb + 1.5 },
    pastry: { x: xb + 3.2, z: zb + 1.5 },
    baristas: bars.map((x) => ({ x: xb + x, z: zb + 1.2 })),
    queue: Array.from({ length: Math.max(4, Math.min(9, Math.floor(barLen * 0.9))) }, (_, k) => ({ x: xb + 1.6 + k * 0.85, z: zb + 3.7 })),
    pickup: { x: xb + barLen + 1.2, z: zb + 3.5 },
    pickupDesk: { x: xb + barLen - 0.7, z: zb + 2.0 },
    roasterSpot: { x: W / 2 - 2.2, z: zb + 1.8 },
    exitMark: { x: W / 2 - 2, z: D / 2 - 1 }
  };
}

// Pencarian jalur A* pada grid 1 m (4 arah)
export class Nav {
  constructor(state) {
    this.W = dims(state.tier).W;
    this.D = dims(state.tier).D;
    this.rows = this.D + PATIO_ROWS + STREET_ROWS;
    this.blocked = new Uint8Array(this.W * this.rows);
    this.owner = new Int16Array(this.W * this.rows).fill(-1);
    const set = (x, z, v) => { if (x >= 0 && z >= 0 && x < this.W && z < this.rows) this.blocked[z * this.W + x] = v; };
    for (const r of navBlockedRects(state)) for (let z = r[1]; z < r[3]; z++) for (let x = r[0]; x < r[2]; x++) set(x, z, 1);
    const doorX = this.W - 3;
    for (let x = 0; x < this.W; x++) if (x < doorX || x >= doorX + 2) set(x, this.D, 1); // dinding kaca depan, kecuali pintu
    state.layout.forEach((item, idx) => {
      const def = FURNITURE[item.type];
      if (def.flat) return;
      const f = footprint(item.type, item.rot);
      for (let z = item.gz; z < item.gz + f.d; z++) for (let x = item.gx; x < item.gx + f.w; x++) { set(x, z, 1); this.owner[z * this.W + x] = idx; }
    });
  }

  cell(p) {
    return [Math.max(0, Math.min(this.W - 1, Math.floor(p.x + this.W / 2))), Math.max(0, Math.min(this.rows - 1, Math.floor(p.z + this.D / 2)))];
  }

  world(x, z) {
    return { x: x + 0.5 - this.W / 2, z: z + 0.5 - this.D / 2 };
  }

  path(from, to, allowIdx = -2) {
    const [sx, sz] = this.cell(from);
    const [tx, tz] = this.cell(to);
    const W = this.W;
    const free = (x, z) => x >= 0 && z >= 0 && x < W && z < this.rows
      && (!this.blocked[z * W + x] || (allowIdx >= 0 && this.owner[z * W + x] === allowIdx) || (x === sx && z === sz));
    const key = (x, z) => z * W + x;
    const g = new Map([[key(sx, sz), 0]]);
    const prev = new Map();
    const open = [[Math.abs(sx - tx) + Math.abs(sz - tz), sx, sz]];
    let found = false;
    let guard = 0;
    while (open.length && guard++ < 6000) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
      const [, x, z] = open.splice(bi, 1)[0];
      if (x === tx && z === tz) { found = true; break; }
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const nz = z + dz;
        if (!free(nx, nz)) continue;
        const cost = g.get(key(x, z)) + 1;
        if (cost < (g.get(key(nx, nz)) ?? 1e9)) {
          g.set(key(nx, nz), cost);
          prev.set(key(nx, nz), [x, z]);
          open.push([cost + Math.abs(nx - tx) + Math.abs(nz - tz), nx, nz]);
        }
      }
    }
    if (!found) return [to];
    const cells = [[tx, tz]];
    let cur = [tx, tz];
    while (prev.has(key(cur[0], cur[1]))) {
      cur = prev.get(key(cur[0], cur[1]));
      cells.push(cur);
    }
    cells.reverse();
    const pts = cells.map(([x, z]) => this.world(x, z));
    // buang titik yang segaris
    const out = [];
    pts.forEach((p, i) => {
      const a = out[out.length - 1];
      const b = pts[i + 1];
      if (a && b && Math.abs((p.x - a.x) * (b.z - p.z) - (p.z - a.z) * (b.x - p.x)) < 1e-6) return;
      out.push(p);
    });
    out.push(to);
    return out.slice(1);
  }
}
