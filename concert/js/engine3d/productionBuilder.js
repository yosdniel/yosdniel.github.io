import * as THREE from 'three';
import { createHuman, animateHuman, material } from './humanoid.js?v=31';

// Produksi konser: band, alat musik, lampu bergerak, FOH, serta booth F&B dan merch
const BOOTH_TONES = { orange: 0xea7a1c, blue: 0x1d4ed8, green: 0x15803d, red: 0xb3202c };

// Sorot cahaya lembut: terang di lampu, memudar ke ujung dan ke tepi
export function beamMaterial(color, strength = 0.2) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength } },
    vertexShader: `varying float vFade; varying vec3 vN; varying vec3 vV;
      void main() {
        vFade = clamp(1.0 + position.y, 0.0, 1.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 uColor; uniform float uStrength; varying float vFade; varying vec3 vN; varying vec3 vV;
      void main() {
        float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.0);
        gl_FragColor = vec4(uColor, uStrength * edge * vFade * vFade);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });
}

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

function guitar(b, color, long = false) {
  b.put('ball', color, [-0.11, 1.0, 0.19], [0.36, 0.34, 0.085]);
  b.put('ball', color, [0.06, 1.08, 0.19], [0.26, 0.25, 0.082]);
  b.put('cyl', 'black', [-0.02, 1.045, 0.235], [0.085, 0.008, 0.085], [Math.PI / 2, 0, 0]);
  b.put('box', 'chrome', [-0.15, 0.98, 0.237], [0.05, 0.11, 0.012], [0, 0, 0.42]);
  const len = long ? 0.74 : 0.56;
  const a = 0.42;
  const nx = 0.14 + Math.cos(a) * len / 2;
  const ny = 1.115 + Math.sin(a) * len / 2;
  b.put('box', 'wood', [nx, ny, 0.2], [len, 0.045, 0.03], [0, 0, a]);
  b.put('box', 'black', [0.14 + Math.cos(a) * (len + 0.06), 1.115 + Math.sin(a) * (len + 0.06), 0.2], [0.14, 0.08, 0.025], [0, 0, a]);
  b.put('box', 'chrome', [nx - 0.08, ny - 0.03, 0.225], [len, 0.004, 0.004], [0, 0, a]);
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
  b.put('cyl', 'chrome', [x, 0.72, z], [0.025, 1.44, 0.025]);
  b.put('ball', 'black', [x, 1.48, z], [0.08, 0.11, 0.08]);
}

function stool(b) {
  b.put('cyl', 'black', [0, 0.5, -0.02], [0.38, 0.09, 0.38]);
  b.put('cyl', 'chrome', [0, 0.25, -0.02], [0.05, 0.46, 0.05]);
  b.put('cyl', 'chrome', [0, 0.03, -0.02], [0.4, 0.04, 0.4]);
}

function drumKit(b, big) {
  const drum = (color, x, y, z, d, h, rx = 0) => {
    b.put('cyl', color, [x, y, z], [d, h, d], [rx, 0, 0]);
    const off = h / 2;
    for (const k of [-1, 1]) {
      b.put('cyl', 'chrome', [x, y + Math.cos(rx) * off * k, z + Math.sin(rx) * off * k], [d * 1.05, 0.022, d * 1.05], [rx, 0, 0]);
    }
    b.put('cyl', 'white', [x, y + Math.cos(rx) * (off + 0.014), z + Math.sin(rx) * (off + 0.014)], [d * 0.94, 0.006, d * 0.94], [rx, 0, 0]);
  };
  drum('red', 0, 0.36, 0.72, 0.68, 0.42, Math.PI / 2);
  drum('red', -0.22, 0.86, 0.66, 0.3, 0.2, 0.35);
  drum('red', 0.22, 0.86, 0.66, 0.3, 0.2, 0.35);
  drum('white', -0.46, 0.68, 0.38, 0.36, 0.15);
  drum('red', 0.6, 0.52, 0.25, 0.46, 0.38);
  if (big) drum('red', 0.76, 0.36, 0.74, 0.66, 0.42, Math.PI / 2);
  const cymbals = [[-0.78, 0.9, 0.45, 0.32], [-0.62, 1.3, 0.75, 0.48], [0.7, 1.26, 0.7, 0.54]];
  if (big) cymbals.push([1.1, 1.42, 0.25, 0.48], [-1.05, 1.36, 0.1, 0.38]);
  for (const [x, y, z, d] of cymbals) {
    b.put('cyl', 'brass', [x, y, z], [d, 0.012, d], [0.12, 0, 0]);
    b.put('cyl', 'chrome', [x, y / 2, z], [0.022, y, 0.022]);
  }
  stool(b);
}

function keyboard(b, double) {
  for (const y of double ? [0.97, 1.13] : [0.99]) {
    b.put('box', 'black', [0, y, 0.43], [1.15, 0.08, 0.32]);
    b.put('box', 'white', [0, y + 0.043, 0.39], [1.06, 0.012, 0.17]);
    for (let i = 0; i < 20; i++) if (i % 7 !== 2 && i % 7 !== 6) b.put('box', 'black', [-0.5 + i * 0.052, y + 0.055, 0.43], [0.022, 0.014, 0.09]);
  }
  for (const k of [-0.4, 0.4]) {
    for (const tilt of [-0.38, 0.38]) b.put('box', 'black', [k, 0.47, 0.43], [0.035, 1.02, 0.035], [tilt, 0, 0]);
  }
}

// Setiap kit: pose manusia + alat musiknya
const KITS = {
  drum: { action: 'drum', make: (b, o) => drumKit(b, o.big) },
  guitar: { action: 'guitar', make: (b) => { guitar(b, 'red'); amp(b, 0.2, -0.85); micStand(b, 0, 0.5); } },
  guitar2: { action: 'guitar', make: (b) => { guitar(b, 'blue'); amp(b, -0.2, -0.85); } },
  bass: { action: 'guitar', make: (b) => { guitar(b, 'sunburst', true); amp(b, 0, -0.85); } },
  keys: { action: 'keys', make: (b, o) => keyboard(b, o.big) },
  acoustic: { action: 'guitar', make: (b) => { guitar(b, 'wood'); micStand(b, 0, 0.42); } },
  cajon: { action: 'sit', make: (b) => { b.put('box', 'wood', [0, 0.27, -0.02], [0.36, 0.54, 0.34]); b.put('cyl', 'black', [0, 0.27, 0.152], [0.12, 0.005, 0.12], [Math.PI / 2, 0, 0]); } },
  kendang: {
    action: 'drum',
    make: (b) => {
      stool(b);
      for (const [x, d] of [[-0.24, 0.3], [0.24, 0.4]]) {
        b.put('cyl', 'wood', [x, 0.66, 0.52], [d, 0.5, d], [0, 0, 1.45]);
        b.put('cyl', 'white', [x - 0.26, 0.69, 0.52], [d * 0.9, 0.025, d * 0.9], [0, 0, 1.45]);
      }
    }
  },
  sax: {
    action: 'sax',
    make: (b) => {
      b.put('cyl', 'brass', [0, 1.17, 0.27], [0.075, 0.55, 0.075], [0.42, 0, 0]);
      b.put('ring', 'brass', [0, 0.9, 0.22], [0.2, 0.2, 0.45], [0, Math.PI / 2, Math.PI * 0.8]);
      b.put('ball', 'brass', [0, 1.02, 0.37], [0.15, 0.08, 0.15]);
    }
  },
  violin: {
    action: 'violin',
    make: (b) => {
      stool(b);
      b.put('ball', 'sunburst', [-0.13, 1.12, 0.2], [0.18, 0.06, 0.3], [0, -0.5, 0]);
      b.put('cyl', 'white', [0.02, 1.15, 0.27], [0.012, 0.6, 0.012], [0, 0, 1.3]);
      b.put('box', 'black', [0, 0.82, 0.8], [0.46, 0.32, 0.025], [-0.35, 0, 0]);
      b.put('cyl', 'chrome', [0, 0.4, 0.8], [0.025, 0.8, 0.025]);
    }
  },
  cello: {
    action: 'violin',
    make: (b) => {
      stool(b);
      b.put('ball', 'sunburst', [0, 0.48, 0.45], [0.4, 0.46, 0.17]);
      b.put('ball', 'sunburst', [0, 0.74, 0.45], [0.31, 0.34, 0.16]);
      b.put('box', 'black', [0, 1.1, 0.43], [0.055, 0.58, 0.04]);
    }
  },
  conductor: { action: 'conduct', make: (b) => b.put('box', 'black', [0, 0.1, 0], [1.1, 0.2, 0.9]) },
  singer: { action: 'sing', make: (b) => micStand(b, 0.35, 0.3) },
  dancer: { action: 'dance', make: () => {} },
  dj: {
    action: 'dj',
    make: (b, o) => {
      b.put('box', 'black', [0, 0.49, 0.62], [2.3, 0.98, 0.62]);
      b.put('box', 'screen', [0, 0.49, 0.935], [2.1, 0.7, 0.01]);
      for (const x of o.big ? [-0.85, -0.34, 0.34, 0.85] : [-0.52, 0.52]) {
        b.put('cyl', 'chrome', [x, 1.0, 0.58], [0.32, 0.035, 0.32]);
        b.put('box', 'screen', [x, 1.02, 0.4], [0.24, 0.02, 0.1]);
      }
      b.put('box', 'cloth', [0, 1.01, 0.58], [0.26, 0.06, 0.34]);
    }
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

export class ProductionBuilder {
  constructor(sceneManager) {
    this.sceneManager = sceneManager;
    this.scene = sceneManager && sceneManager.scene ? sceneManager.scene : null;
    this.targetParent = (sceneManager && sceneManager.venueGroup) || this.scene;

    this.group = new THREE.Group();
    this.group.name = 'StageCraftProductionGroup';
    this.group.userData.layer = 'venue';
    if (this.targetParent) this.targetParent.add(this.group);
    this.isLiveMode = false;

    this.geo = {
      box: new THREE.BoxGeometry(1, 1, 1),
      cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 20),
      ball: new THREE.SphereGeometry(0.5, 16, 12),
      ring: new THREE.TorusGeometry(0.5, 0.07, 8, 24, Math.PI * 1.4),
      beam: new THREE.CylinderGeometry(0.04, 0.5, 1, 20, 1, true).translate(0, -0.5, 0)
    };
    const m = (color, roughness = 0.6, metalness = 0.1) => material(color, roughness, metalness);
    const glow = (color, k) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k });
    this.mat = {
      black: m(0x0b0d12, 0.45, 0.35), chrome: m(0xd7dde6, 0.2, 0.95), brass: m(0xd6a93a, 0.28, 0.9),
      cloth: m(0x1d2433, 0.85), white: m(0xeef1f5, 0.45), red: m(0x8f1220, 0.22, 0.45),
      sunburst: m(0xa8521c, 0.25, 0.25), wood: m(0x8a5a34, 0.5), blue: m(0x1d4ed8, 0.25, 0.45),
      orange: m(0xea7a1c, 0.7), green: m(0x15803d, 0.7),
      screen: glow(0x38bdf8, 1.2), warm: glow(0xffc46b, 1.6), lens: glow(0xf4f8ff, 3)
    };
    this._own = [];
    this._humans = [];
    this._heads = [];
    this._jets = null;
  }

  _ensureAttachedToVenueGroup() {
    const venueGroup = this.sceneManager && this.sceneManager.venueGroup;
    if (venueGroup && this.group.parent !== venueGroup) venueGroup.add(this.group);
  }

  _clear() {
    this.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
    this.group.clear();
    this._own.forEach((x) => x.dispose());
    this._own = [];
    this._humans = [];
    this._heads = [];
    this._jets = null;
  }

  // Benda sejenis digabung menjadi InstancedMesh agar hemat draw call
  _batch() {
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
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.computeBoundingSphere();
          parent.add(mesh);
        }
        map.clear();
      }
    };
  }

  _human(x, y, z, ry, action, look = {}, parent = this.group) {
    const human = createHuman({ height: 0.96 + Math.random() * 0.06, ...look });
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    holder.rotation.y = ry;
    holder.add(human.group);
    parent.add(holder);
    animateHuman(human, action, 0, 0);
    this._humans.push({ human, action, holder, y, ry });
    return holder;
  }

  _sign(text, color) {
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
  }

  _booths(batch, s, tier, cafe) {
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
      this._human(x - Math.sin(ry) * 0.2, 0, z - Math.cos(ry) * 0.2, ry, 'keys', { shirt: BOOTH_TONES[tone] });
      // Antrean pembeli
      for (let n = 0; n < (cafe ? 1 : 2); n++) {
        this._human(x + Math.sin(ry) * (1.3 + n * 0.7), 0, z + Math.cos(ry) * (1.3 + n * 0.7), ry + Math.PI, n ? 'phone' : 'idle');
      }
      const sign = this._sign(label, color);
      sign.position.set(x + Math.sin(ry) * 0.95, 3.15, z + Math.cos(ry) * 0.95);
      sign.rotation.y = ry;
      this.group.add(sign);
    }
    batch.at(0, 0, 0);
  }

  buildProduction(bounds = {}, gear = {}) {
    this._ensureAttachedToVenueGroup();
    this._clear();

    const s = {
      arenaW: Number(bounds.arenaW || bounds.width) || 38,
      arenaD: Number(bounds.arenaD || bounds.depth) || 32,
      stageY: Number(bounds.stageY) || 1.5,
      stageZ: Number(bounds.stageZ ?? -10),
      stageW: Number(bounds.stageW) || 14,
      stageD: Number(bounds.stageD) || 8
    };
    const venue = gear.venue || {};
    const cap = Number(venue.capacity) || 350;
    const tier = cap >= 15000 ? 4 : cap >= 3000 ? 3 : cap >= 800 ? 2 : 1;
    const cafe = s.stageW <= 7;
    const stageTier = gear.stageEqId ? 3 : 1;
    const soundTier = gear.soundEqId ? 3 : 1;
    const lightingTier = gear.lightEqId ? 3 : 1;
    const front = s.stageZ + s.stageD / 2;
    const batch = this._batch();

    // 1. Band sesuai genre artis paling populer
    const lineup = gear.lineup || [];
    const star = [...lineup].sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0))[0];
    const type = cafe ? 'acoustic' : bandType(star && star.genre);
    const size = cafe ? 2 : Math.min(LINEUPS[type].length, 2 + tier * 2 + (type === 'orchestra' ? tier : 0));
    const rowZ = cafe ? [-0.9, -0.5, -0.15] : [-s.stageD * 0.24, -s.stageD * 0.12, 0];
    LINEUPS[type].slice(0, size).forEach(([name, x, row]) => {
      const kit = KITS[name];
      const px = x * s.stageW * (cafe ? 0.36 : 0.41);
      let y = s.stageY;
      const z = s.stageZ + rowZ[row];
      if (row === 0 && !cafe) {
        batch.at(px, y, z + 0.2);
        batch.put('box', 'black', [0, 0.25, 0], [2.9, 0.5, 2.1]);
        batch.put('box', 'screen', [0, 0.25, 1.06], [2.8, 0.06, 0.02]);
        y += 0.5;
      }
      const holder = this._human(px, y, z, -x * 0.25, kit.action, name === 'conductor' ? { shirt: 0x0c0c10, longSleeve: true } : {});
      const own = this._batch();
      own.at(0, 0, 0);
      kit.make(own, { big: tier >= 3 });
      own.flush(holder);
    });

    batch.at(0, 0, 0);
    if (!cafe) {
      // 2. Monitor panggung dan flight case
      const wedges = 2 + tier + soundTier;
      for (let i = 0; i < wedges; i++) {
        const x = (i / (wedges - 1) - 0.5) * s.stageW * 0.85;
        batch.put('box', 'black', [x, s.stageY + 0.14, front - 0.4], [0.66, 0.26, 0.42], [0.45, 0, 0]);
      }
      for (let i = 0; i < tier * 2; i++) {
        const k = i % 2 ? 1 : -1;
        const x = k * (s.stageW / 2 - 0.55);
        const z = s.stageZ - s.stageD * 0.28 + Math.floor(i / 2) * 0.85;
        batch.put('box', 'black', [x, s.stageY + 0.35, z], [0.75, 0.7, 0.7]);
        batch.put('box', 'chrome', [x, s.stageY + 0.7, z], [0.79, 0.04, 0.74]);
      }

      // 3. Moving head di truss depan
      const rigY = s.stageY + 3.2 + stageTier * 1.35 + 2.2;
      const count = Math.min(18, 2 + tier * 2 + lightingTier * 2);
      const colors = [gear.lightColorHex || '#38bdf8', '#c026d3'];
      const beams = colors.map((color) => {
        const mat = beamMaterial(color);
        this._own.push(mat);
        return mat;
      });
      for (let i = 0; i < count; i++) {
        const x = (i / (count - 1) - 0.5) * s.stageW * 0.92;
        const z = s.stageZ + s.stageD * 0.42;
        batch.put('box', 'black', [x, rigY - 0.3, z], [0.28, 0.16, 0.28]);
        const head = new THREE.Group();
        head.position.set(x, rigY - 0.55, z);
        const body = new THREE.Mesh(this.geo.cyl, this.mat.black);
        body.scale.set(0.3, 0.34, 0.3);
        const lens = new THREE.Mesh(this.geo.cyl, this.mat.lens);
        lens.scale.set(0.2, 0.03, 0.2);
        lens.position.y = -0.18;
        const ray = new THREE.Mesh(this.geo.beam, beams[i % 2]);
        ray.scale.set(1.5, rigY - s.stageY + 2, 1.5);
        ray.position.y = -0.2;
        head.add(body, lens, ray);
        this.group.add(head);
        this._heads.push({ head, phase: i * 0.55, side: i % 2 ? 1 : -1 });
      }
    }

    // 4. Meja FOH beserta kru
    if (tier >= 2) {
      const z = s.arenaD * 0.39;
      batch.put('box', 'black', [0, 0.2, z], [4.2, 0.4, 2.6]);
      batch.put('box', 'black', [0, 1.25, z - 0.55], [3, 0.12, 0.8], [0.12, 0, 0]);
      batch.put('box', 'black', [0, 0.8, z - 0.7], [3, 0.8, 0.1]);
      for (let i = 0; i < 3 + soundTier; i++) batch.put('box', 'screen', [-1.3 + i * (2.6 / (2 + soundTier)), 1.55, z - 0.85], [0.34, 0.27, 0.035]);
      for (const x of [-2, 2]) for (const dz of [-1.2, 1.2]) batch.put('cyl', 'chrome', [x, 1.65, z + dz], [0.08, 2.9, 0.08]);
      batch.put('box', 'black', [0, 3.15, z], [4.4, 0.1, 2.8]);
      this._human(-0.7, 0.4, z + 0.05, Math.PI, 'keys', { shirt: 0x111111 });
      this._human(0.8, 0.4, z + 0.05, Math.PI, 'dj', { shirt: 0x111111 });
    }

    // 5. Menara speaker delay
    if (tier >= 3) {
      for (const x of [-1, 1]) {
        for (const z of tier === 4 ? [s.arenaD * 0.08, s.arenaD * 0.3] : [s.arenaD * 0.2]) {
          batch.at(x * s.arenaW * 0.43, 0, z);
          for (const kx of [-0.45, 0.45]) for (const kz of [-0.45, 0.45]) batch.put('cyl', 'chrome', [kx, 4, kz], [0.12, 8, 0.12]);
          for (let i = 0; i < 3 + soundTier; i++) batch.put('box', 'black', [0, 7.7 - i * 0.44, 0.58], [1.05, 0.4, 0.52], [i * 0.07, 0, 0]);
          batch.put('box', 'warm', [0, 8.1, 0], [0.35, 0.12, 0.35]);
        }
      }
      batch.at(0, 0, 0);
    }

    // 6. Booth F&B dan merchandise
    this._booths(batch, s, tier, cafe);
    batch.flush(this.group);

    // 7. Semburan CO2 untuk venue besar
    if (tier >= 3 || (gear.fxEqId && !cafe)) {
      const smoke = beamMaterial('#e2e8f0', 0.45);
      this._own.push(smoke);
      this._jets = new THREE.Group();
      for (let i = 0; i < 6; i++) {
        const jet = new THREE.Mesh(this.geo.beam, smoke);
        jet.rotation.x = Math.PI;
        jet.position.set((i / 5 - 0.5) * s.stageW, s.stageY, front - 0.15);
        this._jets.add(jet);
      }
      this._jets.visible = false;
      this.group.add(this._jets);
    }

    this.group.traverse((child) => { child.userData.layer = 'venue'; });
  }

  update(elapsed) {
    const live = this.isLiveMode;
    const energy = live ? 1 : 0;
    for (const p of this._humans) animateHuman(p.human, p.action, elapsed, energy);
    for (const h of this._heads) {
      const speed = live ? 1.8 : 0.35;
      h.head.rotation.x = -0.3 + Math.sin(elapsed * speed + h.phase) * 0.5;
      h.head.rotation.z = h.side * Math.cos(elapsed * speed * 0.7 + h.phase) * 0.42;
    }
    if (this._jets) {
      const burst = live && elapsed % 6 < 0.9;
      this._jets.visible = burst;
      if (burst) this._jets.children.forEach((j) => j.scale.set(1.2, 1.5 + (elapsed % 6) * 4, 1.2));
    }
  }
}
