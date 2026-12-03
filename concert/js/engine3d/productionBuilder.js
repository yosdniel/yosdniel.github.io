import * as THREE from 'three';

// Perlengkapan konser: band, alat musik, rig, FOH, serta booth F&B dan merch

function bandType(genre) {
  const g = String(genre || '').toLowerCase();
  if (/dj|edm|elektro|electro|house|techno/.test(g)) return 'dj';
  if (/hip|rap|r&b/.test(g)) return 'hiphop';
  if (/orkes|orchestra|klasik|classic|symphon/.test(g)) return 'orchestra';
  if (/jazz|blues|soul/.test(g)) return 'jazz';
  if (/akustik|acoustic|folk/.test(g)) return 'acoustic';
  if (/dangdut|koplo/.test(g)) return 'dangdut';
  if (/rock|metal|punk|indie|alternative/.test(g)) return 'rock';
  return 'pop';
}

export function ProductionBuilder(scene) {
  this.scene = scene;
  this.root = new THREE.Group();
  scene.add(this.root);
  this.isLiveMode = false;

  this.geo = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 18),
    ball: new THREE.SphereGeometry(0.5, 12, 10),
    ring: new THREE.TorusGeometry(0.5, 0.07, 8, 24, Math.PI * 1.4),
    cone: new THREE.ConeGeometry(0.5, 1, 4),
    beam: new THREE.CylinderGeometry(0.03, 0.5, 1, 14, 1, true).translate(0, -0.5, 0)
  };

  const m = (color, roughness = 0.6, metalness = 0.1, extra) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const glow = (color, k = 2) => m(color, 0.4, 0, { emissive: color, emissiveIntensity: k });
  this.mat = {
    black: m(0x0b0d12, 0.5, 0.3), chrome: m(0xd7dde6, 0.22, 0.95), brass: m(0xd6a93a, 0.28, 0.9),
    skin: m(0xc99270, 0.7), hair: m(0x1b1210, 0.9), cloth: m(0x1d2433, 0.85), cloth2: m(0x6b1f2a, 0.85),
    white: m(0xeef1f5, 0.5), red: m(0xb3202c, 0.35, 0.4), sunburst: m(0xa8521c, 0.35, 0.2),
    wood: m(0x8a5a34, 0.55), blue: m(0x1d4ed8, 0.35, 0.4), orange: m(0xea7a1c, 0.7), green: m(0x15803d, 0.7),
    screen: glow(0x38bdf8, 1.4), warm: glow(0xffc46b, 1.8), lens: glow(0xf4f8ff, 3)
  };
  this._own = [];
  this._players = [];
  this._heads = [];
  this._jets = null;
}

// Mengumpulkan benda sejenis menjadi InstancedMesh agar hemat draw call
ProductionBuilder.prototype._batch = function () {
  const map = new Map();
  const d = new THREE.Object3D();
  const base = new THREE.Matrix4();
  return {
    at: (x, y, z, ry = 0) => {
      const o = new THREE.Object3D();
      o.position.set(x, y, z);
      o.rotation.y = ry;
      o.updateMatrix();
      base.copy(o.matrix);
    },
    put: (geo, mat, p, s, r = [0, 0, 0]) => {
      d.position.set(...p);
      d.scale.set(...s);
      d.rotation.set(...r);
      d.updateMatrix();
      const key = geo + '|' + mat;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(new THREE.Matrix4().multiplyMatrices(base, d.matrix));
    },
    flush: (parent) => {
      for (const [key, list] of map) {
        const [geo, mat] = key.split('|');
        const mesh = new THREE.InstancedMesh(this.geo[geo], this.mat[mat], list.length);
        list.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
        mesh.castShadow = geo !== 'beam';
        mesh.computeBoundingSphere();
        parent.add(mesh);
      }
      map.clear();
    }
  };
};

ProductionBuilder.prototype._clear = function () {
  this.root.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
  this.root.clear();
  this._own.forEach((x) => x.dispose());
  this._own = [];
  this._players = [];
  this._heads = [];
  this._jets = null;
};

function person(b, shirt = 'cloth', sitting = false) {
  const hip = sitting ? 0.62 : 0.9;
  for (const k of [-0.12, 0.12]) {
    if (sitting) {
      b.put('box', 'black', [k, hip, 0.2], [0.14, 0.14, 0.45]);
      b.put('box', 'black', [k, 0.31, 0.4], [0.13, 0.62, 0.13]);
    } else b.put('cyl', 'black', [k, 0.45, 0], [0.16, 0.9, 0.16]);
  }
  b.put('cyl', shirt, [0, hip + 0.32, 0], [0.42, 0.64, 0.28]);
  for (const k of [-1, 1]) {
    b.put('cyl', shirt, [k * 0.25, hip + 0.42, 0.08], [0.11, 0.36, 0.11], [-0.5, 0, k * 0.2]);
    b.put('cyl', 'skin', [k * 0.23, hip + 0.22, 0.26], [0.085, 0.34, 0.085], [-1.25, 0, -k * 0.25]);
  }
  b.put('ball', 'skin', [0, hip + 0.82, 0], [0.25, 0.29, 0.25]);
  b.put('ball', 'hair', [0, hip + 0.9, -0.03], [0.27, 0.19, 0.27]);
}

function guitar(b, color, long = false) {
  b.put('cyl', color, [-0.14, 1.02, 0.24], [0.36, 0.08, 0.36], [Math.PI / 2, 0, 0]);
  b.put('cyl', color, [0.04, 1.09, 0.24], [0.27, 0.08, 0.27], [Math.PI / 2, 0, 0]);
  const len = long ? 0.82 : 0.6;
  b.put('box', 'wood', [0.1 + len * 0.45, 1.12 + len * 0.2, 0.26], [len, 0.055, 0.04], [0, 0, 0.42]);
  b.put('box', 'black', [0.12 + len * 0.91, 1.12 + len * 0.41, 0.26], [0.15, 0.09, 0.04], [0, 0, 0.42]);
}

function amp(b, x, z) {
  b.put('box', 'black', [x, 0.45, z], [0.9, 0.9, 0.45]);
  for (const kx of [-0.21, 0.21]) {
    for (const ky of [-0.21, 0.21]) b.put('cyl', 'cloth', [x + kx, 0.45 + ky, z + 0.23], [0.34, 0.02, 0.34], [Math.PI / 2, 0, 0]);
  }
  b.put('box', 'black', [x, 1.08, z], [0.85, 0.3, 0.4]);
  b.put('box', 'brass', [x, 1.08, z + 0.21], [0.75, 0.07, 0.02]);
}

function micStand(b, x, z) {
  b.put('cyl', 'chrome', [x, 0.02, z], [0.35, 0.04, 0.35]);
  b.put('cyl', 'chrome', [x, 0.72, z], [0.03, 1.44, 0.03]);
  b.put('ball', 'black', [x, 1.48, z], [0.09, 0.12, 0.09]);
}

function drumKit(b, big) {
  const drum = (color, x, y, z, d, h, rx = 0) => {
    b.put('cyl', color, [x, y, z], [d, h, d], [rx, 0, 0]);
    b.put('cyl', 'chrome', [x, y, z], [d * 1.04, h * 0.12, d * 1.04], [rx, 0, 0]);
  };
  drum('red', 0, 0.38, 0.62, 0.72, 0.45, Math.PI / 2);
  b.put('cyl', 'white', [0, 0.38, 0.855], [0.64, 0.01, 0.64], [Math.PI / 2, 0, 0]);
  drum('red', -0.24, 0.9, 0.55, 0.34, 0.22, 0.35);
  drum('red', 0.24, 0.9, 0.55, 0.34, 0.22, 0.35);
  drum('white', -0.55, 0.7, 0.3, 0.4, 0.17);
  drum('red', 0.66, 0.55, 0.15, 0.5, 0.4);
  if (big) drum('red', 0.82, 0.38, 0.62, 0.7, 0.45, Math.PI / 2);
  const cymbals = [[-0.85, 0.95, 0.4, 0.34], [-0.65, 1.35, 0.7, 0.5], [0.75, 1.3, 0.65, 0.56]];
  if (big) cymbals.push([1.15, 1.45, 0.2, 0.5], [-1.1, 1.4, 0.05, 0.4]);
  for (const [x, y, z, d] of cymbals) {
    b.put('cyl', 'brass', [x, y, z], [d, 0.015, d], [0.12, 0, 0]);
    b.put('cyl', 'chrome', [x, y / 2, z], [0.025, y, 0.025]);
  }
}

function keyboard(b, double) {
  for (const y of double ? [0.98, 1.18] : [0.98]) {
    b.put('box', 'black', [0, y, 0.42], [1.2, 0.09, 0.34]);
    b.put('box', 'white', [0, y + 0.05, 0.47], [1.1, 0.015, 0.18]);
  }
  for (const k of [-0.4, 0.4]) {
    for (const tilt of [-0.4, 0.4]) b.put('box', 'chrome', [k, 0.48, 0.42], [0.04, 1.05, 0.04], [tilt, 0, 0]);
  }
}

const KITS = {
  drum: (b, o) => { person(b, 'cloth', true); drumKit(b, o.big); },
  guitar: (b) => { person(b, 'cloth2'); guitar(b, 'red'); amp(b, 0.15, -0.8); },
  guitar2: (b) => { person(b, 'cloth'); guitar(b, 'blue'); amp(b, -0.15, -0.8); },
  bass: (b) => { person(b, 'cloth'); guitar(b, 'sunburst', true); amp(b, 0, -0.8); },
  keys: (b, o) => { person(b, 'cloth2'); keyboard(b, o.big); },
  acoustic: (b) => { person(b, 'cloth2', true); guitar(b, 'wood'); b.put('cyl', 'wood', [0, 0.52, 0], [0.4, 0.09, 0.4]); micStand(b, 0, 0.62); },
  cajon: (b) => { person(b, 'cloth', true); b.put('box', 'wood', [0, 0.3, 0.05], [0.4, 0.6, 0.4]); },
  kendang: (b) => {
    person(b, 'green', true);
    for (const [x, d] of [[-0.3, 0.36], [0.22, 0.46]]) {
      b.put('cyl', 'wood', [x, 0.62, 0.55], [d, 0.65, d], [0, 0, 1.45]);
      b.put('cyl', 'white', [x - 0.33, 0.66, 0.55], [d * 0.85, 0.03, d * 0.85], [0, 0, 1.45]);
    }
  },
  sax: (b) => {
    person(b, 'cloth2');
    b.put('cyl', 'brass', [0.02, 1.15, 0.28], [0.09, 0.6, 0.09], [0.35, 0, 0]);
    b.put('ring', 'brass', [0.02, 0.86, 0.23], [0.22, 0.22, 0.5], [0, Math.PI / 2, Math.PI * 0.8]);
    b.put('ball', 'brass', [0.02, 0.98, 0.38], [0.17, 0.09, 0.17]);
  },
  violin: (b) => {
    person(b, 'cloth', true);
    b.put('box', 'sunburst', [-0.16, 1.2, 0.24], [0.2, 0.07, 0.36], [0, -0.5, 0]);
    b.put('cyl', 'white', [0.05, 1.23, 0.3], [0.015, 0.7, 0.015], [0, 0, 1.3]);
    b.put('box', 'black', [0, 0.75, 0.75], [0.5, 0.36, 0.03], [-0.35, 0, 0]);
    b.put('cyl', 'chrome', [0, 0.37, 0.75], [0.03, 0.74, 0.03]);
  },
  cello: (b) => {
    person(b, 'cloth', true);
    b.put('ball', 'sunburst', [0, 0.65, 0.48], [0.52, 0.8, 0.2]);
    b.put('box', 'wood', [0, 1.28, 0.44], [0.07, 0.65, 0.05]);
  },
  conductor: (b) => { person(b, 'black'); b.put('cyl', 'white', [0.3, 1.35, 0.42], [0.015, 0.45, 0.015], [-1, 0, 0]); },
  singer: (b) => { person(b, 'white'); micStand(b, 0, 0.35); },
  dancer: (b) => person(b, 'red'),
  dj: (b, o) => {
    person(b, 'black');
    b.put('box', 'black', [0, 0.55, 0.65], [2.4, 1.1, 0.7]);
    b.put('box', 'screen', [0, 0.55, 1.01], [2.2, 0.75, 0.02]);
    for (const x of o.big ? [-0.85, -0.32, 0.32, 0.85] : [-0.55, 0.55]) {
      b.put('cyl', 'chrome', [x, 1.13, 0.65], [0.36, 0.05, 0.36]);
      b.put('box', 'screen', [x, 1.14, 0.42], [0.28, 0.03, 0.14]);
    }
    b.put('box', 'cloth', [0, 1.14, 0.7], [0.24, 0.07, 0.4]);
  }
};

// [jenis, posisi x (-1..1), baris: 0 belakang tengah, 1 tengah, 2 depan samping]
const LINEUPS = {
  rock: [['drum', 0, 0], ['guitar', -0.75, 2], ['bass', 0.75, 2], ['guitar2', -0.5, 1], ['keys', 0.5, 1]],
  pop: [['drum', 0, 0], ['guitar', -0.75, 2], ['bass', 0.75, 2], ['keys', -0.5, 1], ['singer', 0.5, 1], ['dancer', -0.95, 2], ['dancer', 0.95, 2]],
  jazz: [['drum', 0, 0], ['sax', -0.7, 2], ['cello', 0.7, 2], ['keys', -0.45, 1], ['guitar2', 0.45, 1], ['sax', -0.92, 1]],
  acoustic: [['acoustic', -0.75, 2], ['cajon', 0.75, 2], ['keys', -0.45, 1], ['bass', 0.45, 1], ['violin', 0, 0]],
  dangdut: [['kendang', -0.72, 2], ['guitar', 0.72, 2], ['drum', 0, 0], ['bass', 0.48, 1], ['keys', -0.48, 1], ['singer', 0.95, 2]],
  hiphop: [['dj', 0, 0], ['dancer', -0.7, 2], ['dancer', 0.7, 2], ['drum', -0.6, 0], ['dancer', 0.92, 1]],
  dj: [['dj', 0, 0], ['dancer', -0.75, 2], ['dancer', 0.75, 2], ['dancer', -0.5, 1], ['dancer', 0.5, 1]],
  orchestra: [['conductor', 0, 2], ['violin', -0.8, 2], ['violin', -0.55, 2], ['cello', 0.8, 2], ['cello', 0.55, 2],
    ['violin', -0.7, 1], ['violin', -0.42, 1], ['sax', 0.42, 1], ['sax', 0.7, 1], ['drum', 0, 0], ['keys', -0.55, 0], ['cello', 0.55, 0]]
};

ProductionBuilder.prototype.build = function (o) {
  this._clear();
  const { bounds: s, venue = {}, lineup = [] } = o;
  const cap = Number(venue.capacity || 220);
  const tier = cap >= 15000 ? 4 : cap >= 3000 ? 3 : cap >= 800 ? 2 : 1;
  const cafe = venue.id === 'v_loteng_senja';
  const stageTier = Number(o.stageTier || 1);
  const soundTier = Number(o.soundTier || 1);
  const lightingTier = Number(o.lightingTier || 1);
  const front = s.stageZ + s.stageD / 2;
  const batch = this._batch();

  // 1. Band sesuai genre artis paling populer
  const star = [...lineup].sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0))[0];
  const type = cafe ? 'acoustic' : bandType(star && star.genre);
  const size = cafe ? 2 : Math.min(LINEUPS[type].length, 2 + tier * 2 + (type === 'orchestra' ? tier : 0));
  const rowZ = cafe ? [-0.9, -0.5, -0.1] : [-s.stageD * 0.24, -s.stageD * 0.13, -s.stageD * 0.03];
  LINEUPS[type].slice(0, size).forEach(([kit, x, row], i) => {
    const group = new THREE.Group();
    const px = x * s.stageW * (cafe ? 0.34 : 0.4);
    let y = s.stageY;
    const z = s.stageZ + rowZ[row];
    if (row === 0 && !cafe) {
      y += 0.5;
      batch.at(px, s.stageY, z + 0.2);
      batch.put('box', 'black', [0, 0.25, 0], [3, 0.5, 2.1]);
      batch.put('box', 'screen', [0, 0.25, 1.06], [2.9, 0.08, 0.02]);
    }
    const own = this._batch();
    own.at(0, 0, 0);
    KITS[kit](own, { big: tier >= 3 });
    own.flush(group);
    group.position.set(px, y, z);
    this.root.add(group);
    this._players.push({ group, y, phase: i * 1.7, move: kit === 'dancer' ? 1 : kit === 'drum' ? 0.15 : 0.35 });
  });

  // 2. Perlengkapan panggung, bertambah sesuai tier
  batch.at(0, 0, 0);
  if (!cafe) {
    const wedges = 2 + tier + soundTier;
    for (let i = 0; i < wedges; i++) {
      const x = (i / (wedges - 1) - 0.5) * s.stageW * 0.85;
      batch.put('box', 'black', [x, s.stageY + 0.16, front - 0.45], [0.7, 0.3, 0.45], [0.45, 0, 0]);
      batch.put('box', 'chrome', [x, s.stageY + 0.025, front - 0.12], [0.6, 0.02, 0.04]);
    }
    // Flight case di belakang sayap panggung
    for (let i = 0; i < tier * 2; i++) {
      const k = i % 2 ? 1 : -1;
      const x = k * (s.stageW / 2 - 0.6);
      const z = s.stageZ - s.stageD * 0.3 + Math.floor(i / 2) * 0.85;
      batch.put('box', 'black', [x, s.stageY + 0.35, z], [0.8, 0.7, 0.7]);
      batch.put('box', 'chrome', [x, s.stageY + 0.7, z], [0.84, 0.05, 0.74]);
    }

    // Moving head di truss depan
    const rigY = s.stageY + 3.2 + stageTier * 1.35 + 2.2;
    const count = Math.min(20, 2 + tier * 2 + lightingTier * 2);
    const beam = new THREE.MeshBasicMaterial({
      color: o.lightColorHex || '#38bdf8', transparent: true, opacity: 0.06,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    this._own.push(beam);
    for (let i = 0; i < count; i++) {
      const x = (i / (count - 1) - 0.5) * s.stageW * 0.92;
      const z = s.stageZ + s.stageD * 0.42;
      batch.put('box', 'black', [x, rigY - 0.3, z], [0.3, 0.18, 0.3]);
      const head = new THREE.Group();
      head.position.set(x, rigY - 0.55, z);
      const body = new THREE.Mesh(this.geo.cyl, this.mat.black);
      body.scale.set(0.3, 0.36, 0.3);
      const lens = new THREE.Mesh(this.geo.cyl, this.mat.lens);
      lens.scale.set(0.22, 0.03, 0.22);
      lens.position.y = -0.19;
      const ray = new THREE.Mesh(this.geo.beam, beam);
      ray.scale.set(1.2, rigY - s.stageY + 1, 1.2);
      ray.position.y = -0.2;
      head.add(body, lens, ray);
      this.root.add(head);
      this._heads.push({ head, phase: i * 0.55, side: i % 2 ? 1 : -1 });
    }
  }

  // 3. Meja FOH, kamera, dan menara delay
  if (tier >= 2) {
    const z = s.arenaD * 0.39;
    batch.put('box', 'black', [0, 0.25, z], [4.2, 0.5, 2.6]);
    batch.put('box', 'black', [0, 1.05, z - 0.5], [3, 0.16, 0.9], [0.15, 0, 0]);
    for (let i = 0; i < 3 + soundTier; i++) batch.put('box', 'screen', [-1.3 + i * (2.6 / (2 + soundTier)), 1.42, z - 0.85], [0.36, 0.3, 0.04]);
    for (const x of [-2, 2]) {
      for (const dz of [-1.2, 1.2]) batch.put('cyl', 'chrome', [x, 1.7, z + dz], [0.09, 3, 0.09]);
    }
    batch.put('box', 'black', [0, 3.25, z], [4.4, 0.12, 2.8]);
    batch.at(-0.7, 0.5, z + 0.5, Math.PI);
    person(batch, 'cloth');
    batch.at(0.9, 0.5, z + 0.4, Math.PI);
    person(batch, 'black');
    batch.put('box', 'black', [0, 1.5, 0.45], [0.3, 0.3, 0.55]);
    batch.put('cyl', 'chrome', [0, 0.75, 0.45], [0.07, 1.4, 0.07]);
    batch.at(0, 0, 0);
  }
  if (tier >= 3) {
    for (const x of [-1, 1]) {
      for (const z of tier === 4 ? [s.arenaD * 0.08, s.arenaD * 0.3] : [s.arenaD * 0.2]) {
        batch.at(x * s.arenaW * 0.44, 0, z);
        for (const kx of [-0.5, 0.5]) {
          for (const kz of [-0.5, 0.5]) batch.put('cyl', 'chrome', [kx, 4, kz], [0.13, 8, 0.13]);
        }
        for (let i = 0; i < 3 + soundTier; i++) batch.put('box', 'black', [0, 7.7 - i * 0.46, 0.62], [1.1, 0.42, 0.55], [i * 0.07, 0, 0]);
        batch.put('box', 'warm', [0, 8.15, 0], [0.4, 0.15, 0.4]);
      }
    }
    batch.at(0, 0, 0);
  }

  // 4. Booth F&B dan merchandise
  this._booths(batch, s, tier, cafe);
  batch.flush(this.root);

  // 5. Semburan CO2 untuk venue besar
  if (tier >= 3) {
    const smoke = new THREE.MeshBasicMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.2, depthWrite: false });
    this._own.push(smoke);
    this._jets = new THREE.Group();
    for (let i = 0; i < tier * 2; i++) {
      const jet = new THREE.Mesh(this.geo.beam, smoke);
      jet.rotation.x = Math.PI;
      jet.position.set((i / (tier * 2 - 1) - 0.5) * s.stageW, s.stageY, front - 0.15);
      this._jets.add(jet);
    }
    this._jets.visible = false;
    this.root.add(this._jets);
  }
};

ProductionBuilder.prototype._sign = function (text, color) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#fff';
  g.font = '800 62px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 68);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map });
  const geo = new THREE.PlaneGeometry(2.6, 0.65);
  this._own.push(map, mat, geo);
  return new THREE.Mesh(geo, mat);
};

ProductionBuilder.prototype._booths = function (batch, s, tier, cafe) {
  const kinds = [
    ['FOOD & DRINK', '#c2410c', 'orange'], ['MERCHANDISE', '#1d4ed8', 'blue'],
    ['KOPI & MINUMAN', '#15803d', 'green'], ['STREET FOOD', '#b91c1c', 'red']
  ];
  const total = cafe ? 2 : [2, 3, 6, 10][tier - 1];
  for (let i = 0; i < total; i++) {
    const side = i % 2 ? 1 : -1;
    const x = cafe ? side * 4.4 : side * (s.arenaW / 2 - 1.5);
    const z = cafe ? s.arenaD / 2 - 1.6 : s.arenaD * 0.4 - Math.floor(i / 2) * 4.2;
    const ry = cafe ? Math.PI : -side * Math.PI / 2;
    const [label, color, tone] = kinds[i % kinds.length];
    batch.at(x, 0, z, ry);
    batch.put('box', 'wood', [0, 0.5, 0.45], [2.7, 1, 0.55]);
    batch.put('box', 'white', [0, 1.03, 0.45], [2.85, 0.08, 0.7]);
    batch.put('box', tone, [0, 1.35, -0.75], [2.7, 2.7, 0.08]);
    for (const k of [-1.35, 1.35]) batch.put('cyl', 'chrome', [k, 1.35, 0.7], [0.07, 2.7, 0.07]);
    for (let n = 0; n < 8; n++) batch.put('box', n % 2 ? 'white' : tone, [-1.31 + n * 0.375, 2.72, 0.05], [0.375, 0.08, 1.75], [0.14, 0, 0]);
    batch.put('box', 'warm', [0, 2.45, 0.2], [2.4, 0.05, 0.08]);
    if (label === 'MERCHANDISE') {
      for (let n = 0; n < 5; n++) {
        const c = ['black', 'white', 'red', 'blue', 'black'][n];
        batch.put('box', c, [-1 + n * 0.5, 1.85, -0.68], [0.34, 0.45, 0.03]);
        batch.put('box', c, [-1 + n * 0.5, 2, -0.68], [0.5, 0.15, 0.025]);
        batch.put('box', c, [-1 + n * 0.5, 1.13, 0.45], [0.32, 0.1, 0.3]);
      }
    } else {
      for (let n = 0; n < 7; n++) batch.put('cyl', n % 2 ? 'red' : 'white', [-1.1 + n * 0.3, 1.19, 0.55], [0.13, 0.24, 0.13]);
      batch.put('box', 'chrome', [0.8, 1.35, -0.3], [0.7, 0.55, 0.45]);
      batch.put('box', 'screen', [-0.6, 1.9, -0.69], [1, 0.6, 0.03]);
    }
    person(batch, tone);
    // Antrean pembeli
    for (let n = 0; n < (cafe ? 1 : 2); n++) {
      batch.at(x + Math.sin(ry) * (1.25 + n * 0.65), 0, z + Math.cos(ry) * (1.25 + n * 0.65), ry + Math.PI);
      person(batch, ['cloth', 'cloth2', 'white'][(i + n) % 3]);
    }
    const sign = this._sign(label, color);
    sign.position.set(x + Math.sin(ry) * 0.95, 3.15, z + Math.cos(ry) * 0.95);
    sign.rotation.y = ry;
    this.root.add(sign);
  }
  batch.at(0, 0, 0);
};

ProductionBuilder.prototype.update = function (elapsed) {
  const live = this.isLiveMode;
  for (const p of this._players) {
    const beat = Math.sin(elapsed * (live ? 7 : 1.6) + p.phase);
    p.group.position.y = p.y + (live ? Math.abs(beat) * 0.09 * p.move : 0);
    p.group.rotation.y = beat * p.move * (live ? 0.22 : 0.04);
  }
  for (const h of this._heads) {
    const speed = live ? 1.9 : 0.4;
    h.head.rotation.x = -0.25 + Math.sin(elapsed * speed + h.phase) * 0.5;
    h.head.rotation.z = h.side * Math.cos(elapsed * speed * 0.7 + h.phase) * 0.45;
  }
  if (this._jets) {
    const burst = live && elapsed % 6 < 0.9;
    this._jets.visible = burst;
    if (burst) this._jets.children.forEach((j) => j.scale.set(1, 1.5 + (elapsed % 6) * 4, 1));
  }
};
