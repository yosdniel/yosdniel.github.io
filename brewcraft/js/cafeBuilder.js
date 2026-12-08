// Dunia 3D kedai: ruang makan, bar espresso, roastery, jalan, dan furnitur yang bisa ditata
import * as THREE from 'three';
import { THEMES, SKINS, FURNITURE, EQUIPMENT } from './gameData.js?v=2';
import { anchors, centerOf, footprint, PATIO_ROWS } from './cafeLayout.js?v=2';

export class CafeBuilder {
  constructor(sm) {
    this.sm = sm;
    this.root = new THREE.Group();
    this.furn = new THREE.Group();
    this.sm.scene.add(this.root, this.furn);
    this.own = [];
    this.furnOwn = [];
    this.mats = new Map();
    this.spin = [];
    this.vehicles = [];
    this.running = false;
    this.ghostMesh = null;
    this.selMesh = null;
    sm.registerUpdatable((t, dt) => this.update(t, dt));
  }

  // ---------- Helper ----------
  M(color, rough = 0.7, metal = 0, store = this.own) {
    const key = `${color}|${rough}|${metal}|${store === this.own ? 'o' : 'f'}`;
    if (!this.mats.has(key)) { const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }); this.mats.set(key, m); store.push(m); }
    return this.mats.get(key);
  }
  emi(color, k = 1, store = this.own) {
    const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k });
    store.push(m);
    return m;
  }
  box(parent, w, h, d, mat, x, y, z, store = this.own, shadow = true) {
    const g = new THREE.BoxGeometry(w, h, d);
    store.push(g);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  cyl(parent, rt, rb, h, mat, x, y, z, store = this.own, seg = 16) {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg);
    store.push(g);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  ball(parent, r, mat, x, y, z, store = this.own) {
    const g = new THREE.SphereGeometry(r, 14, 10);
    store.push(g);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  }
  sign(text, bg, w = 1.6, h = 0.4, color = '#fff') {
    const c = document.createElement('canvas');
    c.width = 512; c.height = Math.round(512 * h / w);
    const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = color; g.font = `800 ${Math.round(c.height * 0.5)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, c.width / 2, c.height / 2 + 3);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    const geo = new THREE.PlaneGeometry(w, h);
    this.own.push(tex, mat, geo);
    return new THREE.Mesh(geo, mat);
  }

  clear(group, store) {
    group.clear();
    store.forEach((x) => x.dispose());
    store.length = 0;
  }

  // ---------- Bangunan ----------
  build(state) {
    this.clear(this.root, this.own);
    this.mats.clear();
    this.spin = [];
    this.vehicles = [];
    this.sm.resetLights();
    const A = anchors(state);
    const { W, D, barLen, xb, zb } = A;
    this.A = A;
    const theme = THEMES[state.theme.id];
    const floorC = SKINS.floor[state.theme.floor].color;
    const wallC = SKINS.wall[state.theme.wall].color;
    const cs = SKINS.counter[state.theme.counter];
    const R = this.root;
    this.sm.setDims(W, D);

    const wall = this.M(wallC, 0.9);
    const floorM = this.M(floorC, 0.55);
    const glassM = new THREE.MeshPhysicalMaterial({ color: 0xcfe8f5, transparent: true, opacity: 0.1, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false });
    this.own.push(glassM);
    const frame = this.M(0x1d1f24, 0.4, 0.6);
    const wood = this.M(theme.floor, 0.6);

    this.box(R, W, 0.2, D, floorM, 0, -0.1, 0);
    if (state.theme.floor === 'tile') {
      const dark = this.M(0xb7a98d, 0.5);
      for (let i = 0; i < W; i++) for (let j = 0; j < D; j++) if ((i + j) % 2) this.box(R, 1, 0.01, 1, dark, i - W / 2 + 0.5, 0.005, j - D / 2 + 0.5, this.own, false);
    }
    this.box(R, W + 0.4, 3.4, 0.2, wall, 0, 1.7, -D / 2 - 0.1);
    this.box(R, 0.2, 3.4, D, wall, -W / 2 - 0.1, 1.7, 0);
    // dinding depan dan kanan: bawah rendah + kaca
    const doorX0 = W / 2 - 3;
    this.box(R, doorX0 + W / 2, 0.9, 0.16, wall, (-W / 2 + doorX0) / 2, 0.45, D / 2);
    this.box(R, 1, 0.9, 0.16, wall, W / 2 - 0.5, 0.45, D / 2);
    this.box(R, 0.16, 0.9, D, wall, W / 2, 0.45, 0);
    for (let x = -W / 2; x <= W / 2; x += 2) { if (x > doorX0 - 0.1 && x < doorX0 + 2.1) continue; this.box(R, 0.06, 2.5, 0.06, frame, x, 2.15, D / 2, this.own, false); }
    this.box(R, W, 0.08, 0.08, frame, 0, 3.4, D / 2, this.own, false);
    this.box(R, 0.08, 0.08, D, frame, W / 2, 3.4, 0, this.own, false);
    for (let z = -D / 2; z <= D / 2; z += 2) this.box(R, 0.06, 2.5, 0.06, frame, W / 2, 2.15, z, this.own, false);
    const gf = new THREE.PlaneGeometry(W, 2.5); this.own.push(gf);
    const g1 = new THREE.Mesh(gf, glassM); g1.position.set(0, 2.15, D / 2); R.add(g1);
    const gr = new THREE.PlaneGeometry(D, 2.5); this.own.push(gr);
    const g2 = new THREE.Mesh(gr, glassM); g2.position.set(W / 2, 2.15, 0); g2.rotation.y = Math.PI / 2; R.add(g2);
    // papan nama di pintu
    const door = this.sign('OPEN  •  BREWCRAFT', '#2b1d14', 1.8, 0.4, '#f6d9a8');
    door.position.set(W / 2 - 2, 2.9, D / 2 + 0.1); R.add(door);

    this._bar(state, A, cs, theme);
    if (state.roastery.owned) this._roastery(state, A);
    this._pendants(state, A, theme);
    this._exterior(state, A);
    this.build_done = true;
    this.buildFurniture(state);
  }

  _bar(state, A, cs, theme) {
    const R = this.root;
    const { xb, zb, barLen } = A;
    const eq = state.equipment;
    const top = this.M(cs.color, cs.rough, cs.metal);
    const dark = this.M(0x1b1e24, 0.5, 0.3);
    const chrome = this.M(0xd9dee6, 0.2, 0.95);
    const black = this.M(0x0e1014, 0.4, 0.4);
    const cx = xb + 0.4 + (barLen - 0.4) / 2;
    // meja kasir depan + back bar
    this.box(R, barLen - 0.4, 1.0, 0.8, dark, cx, 0.5, zb + 2.1);
    this.box(R, barLen - 0.2, 0.07, 1.0, top, cx, 1.03, zb + 2.1);
    for (let i = 0; i < (barLen - 0.6) / 0.25; i++) this.box(R, 0.1, 0.9, 0.03, this.M(theme.accent, 0.6), xb + 0.6 + i * 0.25, 0.5, zb + 2.52, this.own, false);
    this.box(R, barLen - 0.4, 0.95, 0.6, dark, cx, 0.475, zb + 0.4);
    this.box(R, barLen - 0.3, 0.06, 0.7, top, cx, 0.98, zb + 0.4);
    // rak dan stoples
    const shelf = this.M(0x5a4030, 0.6);
    for (const y of [1.65, 2.15]) {
      this.box(R, barLen - 0.6, 0.05, 0.28, shelf, cx, y, zb + 0.2);
      for (let i = 0; i < (barLen - 1) / 0.4; i++) {
        const col = [0x8b5a2b, 0xd8c3a5, 0x3b6b4a, 0xc2433a][(i + (y > 2 ? 1 : 0)) % 4];
        this.cyl(R, 0.11, 0.11, 0.26, this.M(col, 0.5), xb + 0.9 + i * 0.4, y + 0.16, zb + 0.2);
      }
    }
    const board = this.sign('BREWCRAFT  ☕  KOPI & ROTI', '#17110d', 2.6, 0.7, '#f6d9a8');
    board.position.set(xb + barLen / 2 + 1.2, 2.9, zb + 0.07); R.add(board);
    // mesin espresso
    const et = eq.espresso.tier;
    const mx = xb + 2.9;
    const mw = 0.7 + et * 0.3;
    this.box(R, mw, 0.5, 0.55, chrome, mx, 1.26, zb + 0.4);
    this.box(R, mw + 0.04, 0.06, 0.6, black, mx, 1.52, zb + 0.4);
    for (let i = 0; i < et + 1; i++) {
      const gx = mx - mw / 2 + 0.2 + i * ((mw - 0.4) / Math.max(1, et));
      this.cyl(R, 0.06, 0.06, 0.12, black, gx, 1.0 + 0.12, zb + 0.72);
      this.box(R, 0.12, 0.05, 0.1, black, gx, 1.06, zb + 0.78);
    }
    this.cyl(R, 0.012, 0.012, 0.35, chrome, mx + mw / 2 - 0.05, 1.2, zb + 0.72);
    this.box(R, mw * 0.8, 0.03, 0.3, black, mx, 1.02, zb + 0.68);
    const led = this.emi(0xffb26b, 1.3);
    this.box(R, mw * 0.5, 0.025, 0.02, led, mx, 1.4, zb + 0.69, this.own, false);
    this.sm.addGlow(led, 1.2);
    // gerinda dan knock box
    const gt = eq.grinder.tier;
    const gx = xb + 3.9;
    this.box(R, 0.28, 0.5, 0.3, black, gx, 1.23, zb + 0.4);
    this.cyl(R, 0.1 + gt * 0.015, 0.06, 0.3, this.M(0x8a5a2e, 0.2, 0, this.own), gx, 1.63, zb + 0.4);
    this.box(R, 0.3, 0.16, 0.22, black, gx + 0.45, 1.06, zb + 0.5);
    this.box(R, 0.2, 0.03, 0.04, chrome, gx + 0.45, 1.15, zb + 0.5);
    // V60
    const vx = xb + 4.6;
    this.cyl(R, 0.012, 0.012, 0.5, chrome, vx - 0.18, 1.33, zb + 2.0);
    this.cyl(R, 0.012, 0.012, 0.5, chrome, vx + 0.18, 1.33, zb + 2.0);
    this.box(R, 0.4, 0.02, 0.3, chrome, vx, 1.6, zb + 2.0);
    this.cyl(R, 0.1, 0.02, 0.12, this.M(0xf2eee6, 0.3), vx, 1.52, zb + 2.0);
    this.cyl(R, 0.07, 0.07, 0.16, this.M(0xaaccdd, 0.1, 0.2), vx, 1.15, zb + 2.0);
    this.cyl(R, 0.09, 0.11, 0.17, chrome, vx + 0.55, 1.14, zb + 2.0);
    // chiller, sirup, es
    const ct = eq.chiller.tier;
    this.box(R, 0.8 + ct * 0.1, 0.9, 0.55, this.M(0xeef1f5, 0.4, 0.3), xb + 5.6, 0.45, zb + 0.4);
    this.box(R, 0.55, 0.45, 0.02, this.emi(0x9edcff, 0.7), xb + 5.6, 0.55, zb + 0.7, this.own, false);
    [0xd98a2b, 0xf3e6b3, 0xb5703a, 0x7c8f6b].forEach((c, i) => this.cyl(R, 0.045, 0.045, 0.28, this.M(c, 0.3), xb + 5.4 + i * 0.12, 1.15, zb + 0.35));
    // etalase pastry
    const px = xb + 3.2;
    this.box(R, 1.0, 0.5, 0.6, this.M(0xf2eee6, 0.5), px, 1.32, zb + 2.1);
    const cg = new THREE.MeshPhysicalMaterial({ color: 0xdcecf5, transparent: true, opacity: 0.2, roughness: 0.05, depthWrite: false });
    this.own.push(cg);
    this.box(R, 1.0, 0.4, 0.6, cg, px, 1.7, zb + 2.1, this.own, false);
    const cr = this.M(0xc4813b, 0.6);
    for (let i = 0; i < 6; i++) {
      const c = this.ball(R, 0.1, cr, px - 0.35 + (i % 3) * 0.35, 1.62, zb + 1.95 + Math.floor(i / 3) * 0.2);
      c.scale.set(1.5, 0.7, 1);
    }
    const warm = this.emi(0xffd9a0, 1.2);
    this.box(R, 0.9, 0.02, 0.05, warm, px, 1.88, zb + 2.1, this.own, false);
    this.sm.addGlow(warm, 1.2);
    // kasir dan pickup
    this.box(R, 0.34, 0.24, 0.05, this.emi(0x7dd3fc, 0.8), xb + 1.6, 1.22, zb + 2.0, this.own, false).rotation.x = -0.35;
    const pk = this.box(R, 1.2, 0.08, 0.5, top, xb + barLen - 0.7, 1.05, zb + 2.0);
    const ps = this.sign('PICKUP', '#14532d', 1.0, 0.28);
    ps.position.set(xb + barLen - 0.7, 1.6, zb + 2.5); R.add(ps);
    if (state.channels.delivery) {
      const bag = this.M(0x16a34a, 0.6);
      this.box(R, 0.28, 0.32, 0.2, bag, xb + barLen - 0.9, 1.25, zb + 2.0);
      this.box(R, 0.28, 0.32, 0.2, bag, xb + barLen - 0.5, 1.25, zb + 2.0);
    }
    if (state.channels.qris) {
      const k = A;
      const kx = xb + barLen + 2.4;
      this.box(R, 0.5, 1.1, 0.4, black, kx, 0.55, zb + 4.8);
      const ks = this.box(R, 0.42, 0.34, 0.04, this.emi(0x7dd3fc, 1), kx, 1.1, zb + 4.6, this.own, false);
      ks.rotation.x = -0.5;
      const qr = this.sign('QRIS', '#ffffff', 0.4, 0.12, '#111');
      qr.position.set(kx, 0.85, zb + 4.59); R.add(qr);
      this.kioskAt = k;
    }
  }

  _roastery(state, A) {
    const R = this.root;
    const { W, zb } = A;
    const x0 = W / 2 - 2.4;
    const metal = this.M(0x2c3036, 0.35, 0.7);
    const copper = this.M(0xb06a3b, 0.35, 0.8);
    this.box(R, 4, 0.12, 3.4, this.M(0x3a3028, 0.8), x0, 0.06, zb + 1.9);
    this.box(R, 1.4, 0.7, 0.9, metal, x0, 0.55, zb + 1.2);
    const drum = this.cyl(R, 0.38, 0.38, 1.1, copper, x0, 1.2, zb + 1.2);
    drum.rotation.z = Math.PI / 2;
    this.spin.push({ mesh: drum, axis: 'x', speed: 1.4 });
    this.cyl(R, 0.4, 0.12, 0.4, metal, x0 - 0.3, 1.75, zb + 1.2);
    this.cyl(R, 0.07, 0.07, 3, metal, x0 + 0.3, 2.5, zb + 1.0);
    const cool = this.cyl(R, 0.62, 0.62, 0.1, metal, x0 - 1.3, 0.75, zb + 2.5);
    const arm = this.box(cool, 1.1, 0.04, 0.06, copper, 0, 0.07, 0, this.own, false);
    this.spin.push({ mesh: arm, axis: 'y', speed: 1.2 });
    this.cyl(R, 0.05, 0.05, 0.75, metal, x0 - 1.3, 0.37, zb + 2.5);
    const sackG = this.M(0x9a8a52, 0.95);
    const sackR = this.M(0x4a3020, 0.95);
    [[1.4, 1.2, sackG], [1.6, 1.7, sackG], [0.9, 2.7, sackR], [1.1, 3.0, sackR]].forEach(([dx, dz, m]) => {
      const s = this.cyl(R, 0.22, 0.28, 0.7, m, x0 + dx, 0.35, zb + dz);
      s.scale.x = 1.15;
    });
    // oven dan rak roti
    this.box(R, 1.1, 1.0, 0.7, metal, x0 + 1.5, 0.5, zb + 0.5);
    this.box(R, 0.7, 0.5, 0.02, this.emi(0xff7a2b, 1.4), x0 + 1.5, 0.55, zb + 0.86, this.own, false);
    this.sm.addGlow(this.own[this.own.length - 2], 1.4);
    for (let i = 0; i < 4; i++) {
      this.box(R, 1.3, 0.04, 0.5, this.M(0x6b5640, 0.6), x0 - 0.6, 0.5 + i * 0.4, zb + 3.1);
      for (let j = 0; j < 4; j++) { const c = this.ball(R, 0.07, this.M(0xc4813b, 0.6), x0 - 1 + j * 0.28, 0.58 + i * 0.4, zb + 3.1); c.scale.set(1.6, 0.7, 1); }
    }
    this.box(R, 1.5, 0.06, 0.06, this.M(0x6b5640, 0.6), x0 - 0.6, 2.2, zb + 3.1);
    const rs = this.sign('ROASTERY & BAKERY', '#2b1d14', 1.6, 0.34, '#f6d9a8');
    rs.position.set(x0, 2.35, zb + 0.08); R.add(rs);
  }

  _pendants(state, A, theme) {
    const R = this.root;
    const { W, D, xb, zb } = A;
    const spots = [[xb + 2.6, zb + 1.7], [xb + 4.8, zb + 1.7], [-W * 0.18, D * 0.05], [W * 0.2, D * 0.12]];
    if (state.tier > 1) spots.push([W * 0.05, D * 0.3]);
    spots.forEach(([x, z], i) => {
      this.cyl(R, 0.01, 0.01, 1.0, this.M(0x111111, 0.5), x, 2.9, z, this.own, 6);
      const shade = this.cyl(R, 0.12, 0.26, 0.22, this.M(theme.accent, 0.5, 0.3), x, 2.35, z);
      const bulb = this.emi(theme.light, 2.2);
      this.ball(R, 0.08, bulb, x, 2.22, z);
      this.sm.addGlow(bulb, 2.2);
      if (i < 4) {
        const l = new THREE.PointLight(theme.light, 6, 9, 1.6);
        l.position.set(x, 2.1, z);
        R.add(l);
        this.sm.addPractical(l, 5);
      }
      shade.castShadow = false;
    });
  }

  _exterior(state, A) {
    const R = this.root;
    const { W, D } = A;
    const zf = D / 2;
    // teras, trotoar, jalan
    this.box(R, W, 0.18, PATIO_ROWS, this.M(0x8f8a80, 0.9), 0, -0.09, zf + PATIO_ROWS / 2);
    this.box(R, 90, 0.2, 4, this.M(0x9a9690, 0.9), 0, -0.1, zf + PATIO_ROWS + 2);
    this.box(R, 140, 0.2, 14, this.M(0x2b2e33, 0.95), 0, -0.12, zf + PATIO_ROWS + 11);
    this.box(R, 140, 0.2, 40, this.M(0x4d5a45, 1), 0, -0.2, zf + PATIO_ROWS + 38);
    for (let x = -60; x < 60; x += 6) this.box(R, 2.6, 0.02, 0.18, this.M(0xe9e4d2, 0.8), x, 0, zf + PATIO_ROWS + 11, this.own, false);
    // pagar teras
    const rail = this.M(0x1d1f24, 0.4, 0.6);
    this.box(R, W, 0.06, 0.05, rail, 0, 0.9, zf + PATIO_ROWS, this.own, false);
    for (let x = -W / 2; x <= W / 2; x += 2) this.box(R, 0.05, 0.9, 0.05, rail, x, 0.45, zf + PATIO_ROWS, this.own, false);
    const bulb = this.emi(0xffe2a8, 1.6);
    for (let i = 0; i < W; i++) this.ball(R, 0.05, bulb, -W / 2 + i + 0.5, 2.5 - Math.sin((i / W) * Math.PI) * -0.2, zf + PATIO_ROWS - 0.1).scale.setScalar(1);
    this.sm.addGlow(bulb, 1.6);
    // gedung seberang dengan jendela menyala
    const cols = [0x6d7480, 0x8b8f94, 0x5c6470, 0x7a6f66, 0x4d5560];
    const win = this.emi(0xffd88a, 1.0);
    this.sm.addGlow(win, 1.0);
    const zb0 = zf + PATIO_ROWS + 24;
    const winGeo = new THREE.BoxGeometry(1.1, 1.3, 0.1);
    this.own.push(winGeo);
    const wins = [];
    for (let i = 0; i < 9; i++) {
      const w = 9 + (i % 3) * 3;
      const h = 12 + ((i * 7) % 5) * 5;
      const x = -52 + i * 13;
      this.box(R, w, h, 9, this.M(cols[i % cols.length], 0.85), x, h / 2, zb0 + (i % 2) * 4, this.own, false);
      for (let fy = 2; fy < h - 1; fy += 3) for (let fx = -w / 2 + 1.5; fx < w / 2 - 1; fx += 2.6) if (Math.random() < 0.7) wins.push([x + fx, fy, zb0 + (i % 2) * 4 - 4.6]);
    }
    const im = new THREE.InstancedMesh(winGeo, win, wins.length);
    const m4 = new THREE.Matrix4();
    wins.forEach((p, i) => { m4.makeTranslation(p[0], p[1], p[2]); im.setMatrixAt(i, m4); });
    R.add(im);
    // pohon dan lampu jalan
    for (let i = 0; i < 6; i++) {
      const x = -W / 2 + 1 + i * (W / 5.2) - 6 + (i % 2) * 8;
      this.cyl(R, 0.12, 0.16, 1.6, this.M(0x5a3b24, 0.9), x * 1.1, 0.8, zf + PATIO_ROWS + 2.4);
      this.ball(R, 1.0, this.M(0x2f7a3e + i * 0x010100, 0.9), x * 1.1, 2.4, zf + PATIO_ROWS + 2.4);
    }
    [-W * 0.7, W * 0.1].forEach((x, i) => {
      this.cyl(R, 0.06, 0.08, 4.2, this.M(0x222428, 0.5, 0.6), x, 2.1, zf + PATIO_ROWS + 4.3);
      const lamp = this.emi(0xffe0a8, 2);
      this.ball(R, 0.2, lamp, x, 4.3, zf + PATIO_ROWS + 4.3);
      this.sm.addGlow(lamp, 2);
      const l = new THREE.PointLight(0xffe0a8, 9, 16, 1.5);
      l.position.set(x, 4.1, zf + PATIO_ROWS + 4.3);
      R.add(l);
      this.sm.addPractical(l, i ? 3 : 4);
    });
    // kendaraan
    const colors = [0xc2433a, 0x2f6fb5, 0xe9e4d2, 0x3b3f46];
    for (let i = 0; i < 4; i++) {
      const car = new THREE.Group();
      this.box(car, 3.6, 0.7, 1.7, this.M(colors[i], 0.35, 0.5), 0, 0.55, 0);
      this.box(car, 1.9, 0.6, 1.5, this.M(0x1a2230, 0.2, 0.6), -0.1, 1.15, 0);
      const hl = this.emi(0xfff2c8, 2);
      this.box(car, 0.08, 0.2, 0.3, hl, 1.82, 0.65, 0.55, this.own, false);
      this.box(car, 0.08, 0.2, 0.3, hl, 1.82, 0.65, -0.55, this.own, false);
      this.sm.addGlow(hl, 2);
      R.add(car);
      this.vehicles.push({ car, dir: i % 2 ? 1 : -1, speed: 3 + i * 0.8, x: -50 + i * 28, z: zf + PATIO_ROWS + (i % 2 ? 9 : 13) });
      car.rotation.y = i % 2 ? 0 : Math.PI;
    }
  }

  // ---------- Furnitur ----------
  buildFurniture(state) {
    this.clear(this.furn, this.furnOwn);
    this.furnMats = new Map();
    const theme = THEMES[state.theme.id];
    const F = (c, r = 0.7, m = 0) => {
      const key = `${c}|${r}|${m}`;
      if (!this.furnMats.has(key)) { const mm = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }); this.furnMats.set(key, mm); this.furnOwn.push(mm); }
      return this.furnMats.get(key);
    };
    const so = this.furnOwn;
    const woodM = F(0x8a5a34, 0.55);
    const accent = F(theme.accent, 0.8);
    const cream = F(0xe7dcc8, 0.85);
    const iron = F(0x1d1f24, 0.4, 0.6);
    state.layout.forEach((item, idx) => {
      const def = FURNITURE[item.type];
      const g = new THREE.Group();
      const c = centerOf(state, item);
      g.position.set(c.x, 0, c.z);
      g.rotation.y = (item.rot * Math.PI) / 180;
      g.userData.idx = idx;
      const chair = (sx, sz, face) => {
        const ch = new THREE.Group();
        ch.position.set(sx, 0, sz);
        ch.rotation.y = face;
        this.box(ch, 0.42, 0.06, 0.42, woodM, 0, 0.48, 0, so);
        this.box(ch, 0.42, 0.5, 0.05, woodM, 0, 0.78, -0.2, so);
        for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) this.box(ch, 0.04, 0.46, 0.04, iron, lx, 0.23, lz, so, false);
        g.add(ch);
      };
      const k = def.kind;
      if (k === 'table' || k === 'patio') {
        const r = item.type === 'table_4' ? 0.5 : 0.42;
        this.cyl(g, r, r, 0.05, woodM, 0, 0.75, 0, so, 24);
        this.cyl(g, 0.05, 0.08, 0.72, iron, 0, 0.37, 0, so, 10);
        this.cyl(g, 0.3, 0.3, 0.02, iron, 0, 0.01, 0, so, 16);
        this.cyl(g, 0.03, 0.03, 0.18, F(0xffffff, 0.3), 0.1, 0.87, 0.05, so, 8);
        this.ball(g, 0.05, F(0xe66a8a, 0.6), 0.1, 0.99, 0.05, so);
        def.seats.forEach(([sx, sz, face]) => chair(sx, sz, face));
        if (k === 'patio') {
          this.cyl(g, 0.02, 0.02, 2.0, iron, 0, 1.0, 0, so, 6);
          const um = this.cyl(g, 0.02, 1.1, 0.4, accent, 0, 2.1, 0, so, 14);
          um.castShadow = true;
        }
      } else if (k === 'wfc') {
        this.box(g, 2.9, 0.06, 0.8, woodM, 0, 0.76, 0, so);
        for (const x of [-1.3, 1.3]) this.box(g, 0.06, 0.74, 0.7, iron, x, 0.37, 0, so, false);
        const strip = F(0x111111, 0.4);
        for (let i = 0; i < 4; i++) this.box(g, 0.16, 0.025, 0.08, F(0xfff3c4, 0.4), -1.1 + i * 0.73, 0.8, 0, so, false);
        this.box(g, 2.6, 0.02, 0.06, strip, 0, 0.79, 0.15, so, false);
        def.seats.forEach(([sx, sz, face]) => chair(sx, sz, face));
      } else if (k === 'sofa') {
        const fab = F(theme.accent, 0.95);
        this.box(g, 2.1, 0.4, 0.8, fab, 0, 0.3, 0.6, so);
        this.box(g, 2.1, 0.5, 0.2, fab, 0, 0.6, 0.95, so);
        for (const x of [-0.95, 0.95]) this.box(g, 0.18, 0.55, 0.8, fab, x, 0.45, 0.6, so);
        this.box(g, 0.9, 0.12, 0.2, cream, -0.5, 0.58, 0.7, so, false).rotation.x = -0.3;
        this.box(g, 0.8, 0.05, 0.5, woodM, 0, 0.38, -0.1, so);
        for (const [lx, lz] of [[-0.35, -0.3], [0.35, -0.3], [-0.35, 0.1], [0.35, 0.1]]) this.box(g, 0.04, 0.36, 0.04, iron, lx, 0.18, lz, so, false);
        this.box(g, 0.6, 0.35, 0.55, fab, 0, 0.26, -0.85, so);
        this.box(g, 0.6, 0.45, 0.12, fab, 0, 0.55, -1.1, so);
      } else if (k === 'plant') {
        this.cyl(g, 0.22, 0.17, 0.4, F(0xb0663a, 0.8), 0, 0.2, 0, so, 12);
        const leaf = F(0x2f8f4e, 0.8);
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          const b = this.ball(g, 0.2, leaf, Math.cos(a) * 0.18, 0.7 + (i % 3) * 0.2, Math.sin(a) * 0.18, so);
          b.scale.set(1, 1.6, 0.6);
          b.rotation.y = a;
        }
      } else if (k === 'lamp') {
        this.cyl(g, 0.15, 0.17, 0.04, iron, 0, 0.02, 0, so, 12);
        this.cyl(g, 0.015, 0.015, 1.5, iron, 0, 0.77, 0, so, 6);
        const bulb = this.emi(theme.light, 2);
        so.push(bulb);
        this.cyl(g, 0.12, 0.24, 0.3, bulb, 0, 1.6, 0, so, 14);
        this.sm.addGlow(bulb, 2);
      } else if (k === 'art') {
        this.box(g, 0.7, 0.05, 0.05, iron, 0, 1.55, 0, so, false);
        const legs = this.box(g, 0.05, 1.5, 0.05, iron, -0.3, 0.75, 0, so, false);
        this.box(g, 0.05, 1.5, 0.05, iron, 0.3, 0.75, 0, so, false);
        const col = [0xc2733a, 0x7c8f6b, 0x4a6fa5][idx % 3];
        this.box(g, 0.56, 0.7, 0.04, F(0xf4efe4, 0.6), 0, 1.1, 0.03, so);
        this.box(g, 0.4, 0.5, 0.045, F(col, 0.7), 0, 1.1, 0.04, so, false);
        legs.visible = true;
      } else if (k === 'shelf') {
        this.box(g, 1.9, 1.8, 0.35, woodM, 0, 0.9, 0, so);
        for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) {
          this.box(g, 0.1, 0.3, 0.22, F([0xb5523b, 0x3b6b8a, 0xd8b45a, 0x4f7a4a, 0x7a4f8a][(i + r) % 5], 0.7), -0.8 + i * 0.2, 0.3 + r * 0.42, 0.04, so, false);
        }
      } else if (k === 'rug') {
        this.box(g, 2.8, 0.02, 1.8, F(theme.accent, 1), 0, 0.01, 0, so, false);
        this.box(g, 2.3, 0.025, 1.3, cream, 0, 0.012, 0, so, false);
      }
      g.traverse((o) => { o.userData.idx = idx; });
      this.furn.add(g);
    });
  }

  // Pratinjau penempatan
  showGhost(state, type, gx, gz, rot, ok) {
    this.hideGhost();
    const f = footprint(type, rot);
    const g = new THREE.BoxGeometry(f.w, 0.25, f.d);
    const m = new THREE.MeshBasicMaterial({ color: ok ? 0x22c55e : 0xef4444, transparent: true, opacity: 0.45, depthWrite: false });
    const e = new THREE.EdgesGeometry(g);
    const line = new THREE.LineSegments(e, new THREE.LineBasicMaterial({ color: ok ? 0xbbf7d0 : 0xfecaca }));
    this.ghostMesh = new THREE.Mesh(g, m);
    this.ghostMesh.add(line);
    const { W, D } = this.A;
    this.ghostMesh.position.set(gx + f.w / 2 - W / 2, 0.13, gz + f.d / 2 - D / 2);
    this.ghostMesh.rotation.y = 0;
    this.sm.scene.add(this.ghostMesh);
  }
  hideGhost() {
    if (!this.ghostMesh) return;
    this.sm.scene.remove(this.ghostMesh);
    this.ghostMesh.geometry.dispose();
    this.ghostMesh.material.dispose();
    this.ghostMesh.children.forEach((c) => { c.geometry.dispose(); c.material.dispose(); });
    this.ghostMesh = null;
  }
  select(state, idx) {
    if (this.selMesh) {
      this.sm.scene.remove(this.selMesh);
      this.selMesh.geometry.dispose();
      this.selMesh.material.dispose();
      this.selMesh = null;
    }
    const item = state.layout[idx];
    if (!item) return;
    const f = footprint(item.type, item.rot);
    const c = centerOf(state, item);
    this.selMesh = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(f.w, 1.6, f.d)), new THREE.LineBasicMaterial({ color: 0xfbbf24 }));
    this.selMesh.position.set(c.x, 0.8, c.z);
    this.sm.scene.add(this.selMesh);
  }
  pickFurniture(raycaster) {
    const hit = raycaster.intersectObjects(this.furn.children, true)[0];
    return hit ? hit.object.userData.idx : -1;
  }
  floorPoint(raycaster) {
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const p = new THREE.Vector3();
    return raycaster.ray.intersectPlane(plane, p) ? p : null;
  }

  update(t, dt) {
    if (!this.build_done) return;
    for (const s of this.spin) if (this.running) s.mesh.rotation[s.axis] += s.speed * dt;
    for (const v of this.vehicles) {
      v.x += v.dir * v.speed * dt;
      if (v.x > 70) v.x = -70;
      if (v.x < -70) v.x = 70;
      v.car.position.set(v.x, 0, v.z);
    }
  }

  dispose() {
    this.hideGhost();
    this.clear(this.root, this.own);
    this.clear(this.furn, this.furnOwn);
    this.sm.scene.remove(this.root, this.furn);
  }
}

export { EQUIPMENT };
