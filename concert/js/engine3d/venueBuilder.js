import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { beamMaterial } from './productionBuilder.js?v=31';

// Tekstur dibuat lewat canvas: tanpa file unduhan dan hemat memori
function canvasTexture(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function noise(base, spread) {
  return (g, s) => {
    g.fillStyle = `rgb(${base},${base},${base})`;
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < s * s * 0.25; i++) {
      const v = Math.round(base + (Math.random() - 0.5) * spread);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(Math.random() * s, Math.random() * s, 2, 2);
    }
  };
}

function ledPixels(g, s) {
  g.fillStyle = '#000';
  g.fillRect(0, 0, s, s);
  for (let x = 0; x < s; x += 8) {
    for (let y = 0; y < s; y += 8) {
      const wave = 0.5 + 0.5 * Math.sin(x * 0.035 + Math.sin(y * 0.03) * 2.5);
      const v = Math.round(40 + wave * 215);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(x + 1, y + 1, 6, 6);
    }
  }
}

// Tampilan khas tiap venue, kuncinya = id di tabel master_venues
const STYLES = {
  v_loteng_senja:    { sky: 0x2b1a2e, floor: 0x8a5a3b, extras: ['bulbs', 'city'] },
  v_gudang_besi:     { sky: 0x0b0807, floor: 0x45403c, wall: 0x6e3527, extras: ['columns', 'roof'] },
  v_graha_swara:     { sky: 0x0c0705, floor: 0x5a1d22, wall: 0x7a5230, extras: ['seats', 'curtain'] },
  v_gor_cakra:       { sky: 0x070b14, floor: 0x9a6b3f, wall: 0x2c3e5c, stands: 5, extras: ['roof'] },
  v_pelataran_arca:  { sky: 0x0a1030, floor: 0x6d675c, extras: ['temple', 'stars'] },
  v_istana_gelora:   { sky: 0x05060f, floor: 0x252a36, wall: 0x1c1f33, stands: 8, extras: ['roof', 'sideScreens'] },
  v_hall_samudra:    { sky: 0x080d14, floor: 0x555d66, wall: 0x8993a0, extras: ['roof', 'sideScreens'] },
  v_arena_nusantara: { sky: 0x03040b, floor: 0x1b202c, wall: 0x111827, stands: 11, extras: ['roof', 'ring', 'sideScreens'] },
  v_taman_merdeka:   { sky: 0x101b3d, floor: 0x2f4a2a, extras: ['tents', 'stars', 'sideScreens', 'city'] },
  v_stadion_garuda:  { sky: 0x070d22, floor: 0x24502c, stands: 27, extras: ['bowl', 'stars', 'sideScreens'] }
};

// Pemandangan sekitar: warna langit, tanah, dan jumlah objek
const SCENERY = {
  v_loteng_senja:    { top: 0x2b2d6e, horizon: 0xf08a5d, ground: 0x3a3438, clouds: 0.7, mountains: 1, city: 150, trees: 60 },
  v_gudang_besi:     { top: 0x0a1028, horizon: 0x4a3a55, ground: 0x26252a, clouds: 0.4, city: 110, trees: 20 },
  v_graha_swara:     { top: 0x14275a, horizon: 0x8d7aa8, ground: 0x2c3330, clouds: 0.5, city: 90, trees: 140 },
  v_gor_cakra:       { top: 0x3f7fd0, horizon: 0xcfe6f7, ground: 0x4c6b45, clouds: 0.8, mountains: 1, city: 80, trees: 180, day: true },
  v_pelataran_arca:  { top: 0x070d2b, horizon: 0x6b4a7d, ground: 0x2c3a28, clouds: 0.35, mountains: 1, trees: 420 },
  v_istana_gelora:   { top: 0x08102e, horizon: 0x52467a, ground: 0x242a30, clouds: 0.4, city: 190, trees: 80 },
  v_hall_samudra:    { top: 0x2f78c4, horizon: 0xd8ecf5, ground: 0x6b6f72, clouds: 0.9, mountains: 1, city: 100, trees: 100, sea: true, day: true },
  v_arena_nusantara: { top: 0x040920, horizon: 0x3b3f73, ground: 0x1d222b, clouds: 0.3, city: 260, trees: 60 },
  v_taman_merdeka:   { top: 0x34489a, horizon: 0xffb27a, ground: 0x35552c, clouds: 1, mountains: 1, city: 70, trees: 450 },
  v_stadion_garuda:  { top: 0x050b24, horizon: 0x3d4a82, ground: 0x20262c, clouds: 0.45, mountains: 1, city: 280, trees: 160 }
};

// Tribun stadion: 3 tingkat, makin ke atas makin curam
function bowlRows(W, D) {
  const rows = [];
  let offset = 0;
  let y = 1;
  [[10, 0.7], [8, 0.95], [9, 1.2]].forEach(([count, rise], tier) => {
    if (tier) { offset += 1; y += 2.6; }
    for (let i = 0; i < count; i++) {
      rows.push({ rx: W * 0.72 + offset, rz: D * 0.72 + offset, y, rise, tier, first: i === 0 });
      offset += 1.3;
      y += rise;
    }
  });
  return rows;
}

// Potongan-potongan elips penuh 360 derajat
function ellipse(rx, rz, y, height, depth, n = 96) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const b = ((i + 1) / n) * Math.PI * 2;
    const dx = rx * (Math.cos(b) - Math.cos(a));
    const dz = rz * (Math.sin(b) - Math.sin(a));
    return {
      p: [rx * Math.cos((a + b) / 2), y, rz * Math.sin((a + b) / 2)],
      s: [Math.hypot(dx, dz) * 1.07, height, depth],
      r: [0, Math.atan2(-dz, dx), 0], i
    };
  });
}

export class VenueBuilder {
  constructor(sceneOrManager) {
    if (sceneOrManager && sceneOrManager.scene) {
      this.sceneManager = sceneOrManager;
      this.scene = sceneOrManager.scene;
    } else {
      this.sceneManager = null;
      this.scene = sceneOrManager;
    }

    this.targetParent = (this.sceneManager && this.sceneManager.venueGroup) || this.scene;

    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'StageCraftVenueRootGroup';
    this.rootGroup.userData.layer = 'venue';
    this.group = this.rootGroup;

    if (this.targetParent) {
      this.targetParent.add(this.rootGroup);
    }

    this.isLiveMode = false;
    this.spotlights = [];
    this.lightBeams = [];
    this.pyroParticles = null;
    this.pyroLife = 0;
    this._screenTex = null;
    this._pyroOrigin = { y: 1.8, z: -7.2, width: 14 };
    this._dummy = new THREE.Object3D();
    this._disposables = [];

    const cone = new THREE.ConeGeometry(1, 1, 20, 1, true);
    cone.translate(0, -0.5, 0);

    this._sharedGeo = {
      box: new THREE.BoxGeometry(1, 1, 1),
      circle: new THREE.CircleGeometry(1, 20),
      cone: cone
    };

    this._floorTex = canvasTexture(256, noise(150, 90));
    this._deckTex = canvasTexture(256, noise(170, 40));
    this._deckTex.repeat.set(6, 3);

    const std = (o) => new THREE.MeshStandardMaterial(o);
    this._sharedMat = {
      darkMetal: std({ color: 0x2a2f3a, map: this._deckTex, metalness: 0.4, roughness: 0.38 }),
      trussSteel: std({ color: 0x8b95a5, metalness: 0.9, roughness: 0.32 }),
      floorAsphalt: std({ color: 0x30343c, map: this._floorTex, bumpMap: this._floorTex, bumpScale: 0.6, roughness: 0.9 }),
      speakerBox: std({ color: 0x0b0d12, metalness: 0.2, roughness: 0.55 }),
      speakerCone: std({ color: 0x1b1f27, metalness: 0.6, roughness: 0.35 }),
      barrier: std({ color: 0x6b7280, metalness: 0.85, roughness: 0.4 }),
      stand: std({ color: 0x1a2233, metalness: 0.2, roughness: 0.8 })
    };

    this._initPyroSystem();
  }

  _ensureAttachedToVenueGroup() {
    const parent = (this.sceneManager && this.sceneManager.venueGroup) || this.scene;
    if (parent && this.rootGroup.parent !== parent) {
      parent.add(this.rootGroup);
    }
    if (this.pyroParticles && this.scene && this.pyroParticles.parent !== this.scene) {
      this.scene.add(this.pyroParticles);
    }
  }

  _tagVenueLayer() {
    this.rootGroup.userData.layer = 'venue';
    this.rootGroup.traverse((child) => {
      child.userData.layer = 'venue';
    });
  }

  _initPyroSystem() {
    const count = 200;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) positions[i * 3 + 1] = -50;
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this._pyroVelocities = new Float32Array(count * 3);

    const dot = canvasTexture(64, (g, s) => {
      const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, s, s);
    });

    const mat = new THREE.PointsMaterial({
      color: 0xffaa33, size: 0.55, map: dot, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false
    });

    this.pyroParticles = new THREE.Points(geo, mat);
    this.pyroParticles.frustumCulled = false;
    this.pyroParticles.userData.layer = 'venue';
    if (this.scene) {
      this.scene.add(this.pyroParticles);
    }
  }

  triggerPyro() {
    this._ensureAttachedToVenueGroup();
    if (this._noPyro || !this.pyroParticles) return;
    this.pyroLife = 1.6;
    const pos = this.pyroParticles.geometry.attributes.position.array;
    const vel = this._pyroVelocities;
    const o = this._pyroOrigin;

    for (let i = 0; i < pos.length / 3; i++) {
      const nozzleX = ((i % 4) / 3 - 0.5) * o.width * 0.85;
      pos.set([nozzleX + (Math.random() - 0.5) * 0.3, o.y, o.z], i * 3);
      vel.set([(Math.random() - 0.5) * 1.8, 5 + Math.random() * 6, (Math.random() - 0.5) * 1.6], i * 3);
    }
    this.pyroParticles.geometry.attributes.position.needsUpdate = true;
  }

  _clearArena() {
    this._ensureAttachedToVenueGroup();
    this.spotlights = [];
    this.lightBeams = [];
    this._screenTex = null;
    this._lasers = this._confetti = this._twinkle = null;
    this._noPyro = false;
    this.pyroLife = 0;
    if (this.pyroParticles) {
      const p = this.pyroParticles.geometry.attributes.position;
      for (let i = 1; i < p.array.length; i += 3) p.array[i] = -50;
      p.needsUpdate = true;
    }
    this.rootGroup.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
    });
    this.rootGroup.clear();
    this._disposables.forEach((d) => d.dispose());
    this._disposables = [];
  }

  _box(mat, size, pos) {
    const m = new THREE.Mesh(this._sharedGeo.box, mat);
    m.scale.set(...size);
    m.position.set(...pos);
    m.castShadow = true;
    m.receiveShadow = true;
    this.rootGroup.add(m);
    return m;
  }

  _instances(geo, mat, items) {
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    const d = this._dummy;
    items.forEach((it, i) => {
      d.position.set(...it.p);
      d.scale.set(...it.s);
      d.rotation.set(...(it.r || [0, 0, 0]));
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
    });
    mesh.computeBoundingSphere();
    this.rootGroup.add(mesh);
    return mesh;
  }

  _truss(out, from, to, w) {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a);
    const len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const add = (local, size, tilt) => {
      const p = new THREE.Vector3(...local).applyQuaternion(q).add(a);
      const rot = q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, tilt)));
      const e = new THREE.Euler().setFromQuaternion(rot);
      out.push({ p: p.toArray(), s: size, r: [e.x, e.y, e.z] });
    };
    for (const x of [-w / 2, w / 2]) {
      for (const z of [-w / 2, w / 2]) add([x, len / 2, z], [0.07, len, 0.07], 0);
    }
    const steps = Math.max(1, Math.round(len / w));
    const h = len / steps;
    for (let i = 0; i < steps; i++) {
      const tilt = Math.atan2(w, h) * (i % 2 ? 1 : -1);
      for (const z of [-w / 2, w / 2]) add([0, (i + 0.5) * h, z], [0.04, Math.hypot(w, h), 0.04], tilt);
    }
  }

  buildVenue(venue = {}, gear = {}) {
    const cap = Number(venue.capacity || 220);
    const tier = cap >= 15000 ? 4 : cap >= 3000 ? 3 : cap >= 800 ? 2 : 1;
    const stageTier = gear.stageEqId ? 3 : 1;
    const soundTier = gear.soundEqId ? 3 : 1;
    const lightingTier = gear.lightEqId ? 3 : 1;
    const normalizedVenue = {
      ...venue,
      id: venue.id || (venue.is_indoor ? 'v_arena_nusantara' : 'v_stadion_garuda'),
      venue_type: venue.venue_type || (cap >= 15000 ? 'stadium' : venue.is_indoor ? 'indoor' : 'outdoor'),
      tier
    };

    const info = this.buildArena({
      venue: normalizedVenue,
      stageTier,
      soundTier,
      lightingTier,
      lightColorHex: gear.lightColorHex || '#38bdf8'
    });

    return {
      width: info.arenaW,
      depth: info.arenaD,
      arenaW: info.arenaW,
      arenaD: info.arenaD,
      stageY: info.stageY,
      stageZ: info.stageZ,
      stageW: info.stageW,
      stageD: info.stageD,
      room: info.room
    };
  }

  buildArena(opts) {
    this._clearArena();

    const venue = opts.venue || { capacity: 220, tier: 1 };
    const cap = Number(venue.capacity || 220);
    const tier = cap >= 15000 ? 4 : cap >= 3000 ? 3 : cap >= 800 ? 2 : 1;
    const stageTier = Number(opts.stageTier || 1);
    const soundTier = Number(opts.soundTier || 1);
    const lightingTier = Number(opts.lightingTier || 1);
    const accent = new THREE.Color(opts.lightColorHex || '#38bdf8');

    const type = venue.venue_type || 'indoor';
    const style = STYLES[venue.id] || {
      sky: 0x03050c, floor: 0x30343c,
      wall: type === 'indoor' ? 0x1c2333 : undefined,
      stands: type === 'stadium' ? 12 : tier >= 3 ? 5 : 0,
      extras: type === 'indoor' ? ['roof'] : ['stars']
    };

    const arenaW = Number(venue.width_m) || [24, 32, 42, 54][tier - 1];
    const arenaD = Number(venue.depth_m) || [30, 38, 50, 64][tier - 1];
    const stageW = Math.min(arenaW - 6, (12 + stageTier * 4.5) * Math.max(0.8, Math.sqrt(arenaW / 34)));
    const stageD = 7 + stageTier * 1.2;
    const stageH = 1.2 + stageTier * 0.35;
    const stageZ = -arenaD * 0.28;
    const screenW = stageW * 0.72;
    const screenH = 3.2 + stageTier * 1.35;
    const rigH = stageH + screenH + 2.2;
    const frontZ = stageZ + stageD * 0.5;
    const M = this._sharedMat;
    const box = this._sharedGeo.box;
    const own = (x) => { this._disposables.push(x); return x; };

    const indoor = type === 'indoor' && !style.extras.includes('bowl');
    const env = SCENERY[venue.id] || {
      top: 0x08102e, horizon: 0x52467a, ground: 0x242a30, clouds: 0.5, mountains: 1,
      city: type === 'outdoor' ? 60 : 150, trees: 150
    };
    const haze = indoor ? style.sky : env.horizon;
    if (this.scene && this.scene.background && this.scene.background.isColor) this.scene.background.setHex(haze);
    if (this.scene && this.scene.fog) {
      this.scene.fog.color.setHex(haze);
      this.scene.fog.density = indoor ? 0.006 : 0.0022;
    }
    M.floorAsphalt.color.setHex(style.floor);

    if (venue.id === 'v_loteng_senja') {
      const res = this._buildCafe({ style, env, arenaW, arenaD, accent, own });
      this._tagVenueLayer();
      return res;
    }

    this._floorTex.repeat.set(arenaW / 6, arenaD / 6);
    this._box(M.floorAsphalt, [arenaW, 0.4, arenaD], [0, -0.2, 0]).castShadow = false;
    this._box(M.darkMetal, [stageW, stageH, stageD], [0, stageH / 2, stageZ]);
    // Lantai panggung hitam mengilap
    const gloss = own(new THREE.MeshPhysicalMaterial({ color: 0x0a0b10, roughness: 0.22, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.15 }));
    this._box(gloss, [stageW - 0.12, 0.02, stageD - 0.12], [0, stageH + 0.008, stageZ]).castShadow = false;

    const led = own(new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 1.5 }));
    this._box(led, [stageW + 0.1, 0.1, 0.1], [0, stageH - 0.1, frontZ + 0.04]);

    this._screenTex = own(canvasTexture(256, ledPixels));
    const screen = own(new THREE.MeshStandardMaterial({
      color: 0x000000, emissive: accent, emissiveMap: this._screenTex, emissiveIntensity: 1.3, roughness: 0.3
    }));
    const screenZ = stageZ - stageD * 0.38;
    this._box(M.speakerBox, [screenW + 0.3, screenH + 0.3, 0.25], [0, stageH + screenH / 2 + 0.3, screenZ - 0.1]);
    const panel = new THREE.Mesh(own(new THREE.PlaneGeometry(screenW, screenH)), screen);
    panel.position.set(0, stageH + screenH / 2 + 0.3, screenZ + 0.04);
    this.rootGroup.add(panel);

    const truss = [];
    const px = stageW * 0.48;
    const zBack = stageZ - stageD * 0.42;
    const zFront = stageZ + stageD * 0.42;
    for (const x of [-px, px]) {
      for (const z of [zBack, zFront]) this._truss(truss, [x, 0, z], [x, rigH, z], 0.4);
      this._truss(truss, [x, rigH, zBack], [x, rigH, zFront], 0.4);
    }
    for (const z of [zBack, zFront]) this._truss(truss, [-px, rigH, z], [px, rigH, z], 0.4);
    this._instances(box, M.trussSteel, truss);

    const cabs = [];
    const cones = [];
    const speaker = (x, y, z, w, h) => {
      cabs.push({ p: [x, y, z], s: [w, h, 0.8] });
      for (const k of [-0.25, 0.25]) cones.push({ p: [x + k * w, y, z + 0.41], s: [h * 0.36, h * 0.36, 1] });
    };
    for (const side of [-1, 1]) {
      for (let s = 0; s < 2 + soundTier; s++) speaker(side * stageW * 0.56, rigH - 0.9 - s * 0.55, zFront, 1.15, 0.5);
      for (let s = 0; s < soundTier; s++) speaker(side * (stageW * 0.5 - 0.8 - s * 1.35), 0.45, frontZ + 0.45, 1.3, 0.9);
    }
    this._instances(box, M.speakerBox, cabs);
    this._instances(this._sharedGeo.circle, M.speakerCone, cones);

    const bars = [];
    const bz = frontZ + 1.5;
    for (let x = -stageW / 2; x <= stageW / 2; x += 0.3) bars.push({ p: [x, 0.55, bz], s: [0.05, 1.1, 0.05] });
    for (const y of [0.15, 1.1]) bars.push({ p: [0, y, bz], s: [stageW, 0.08, 0.1] });
    this._instances(box, M.barrier, bars);

    if (style.stands && !style.extras.includes('bowl')) {
      const steps = [];
      for (const side of [-1, 1]) {
        for (let r = 0; r < style.stands; r++) {
          steps.push({ p: [side * (arenaW / 2 + 0.6 + r * 1.1), (r + 1) * 0.45, 0], s: [1.1, (r + 1) * 0.9, arenaD] });
        }
      }
      this._instances(box, M.stand, steps);
    }

    const clear = Math.max(arenaW, arenaD) * (style.extras.includes('bowl') ? 1.2 : 0.8) + 30;
    if (!indoor) this._buildScenery(env, clear, own);

    const sideDepth = style.stands ? style.stands * 1.1 + 0.6 : 0.3;
    const backDepth = indoor && style.stands ? sideDepth : 0.3;
    const wallH = Math.max(14, rigH + 3, arenaD * 0.2, (style.stands || 0) * 0.9 + 6);
    const room = indoor ? { halfW: arenaW / 2 + sideDepth, minZ: -arenaD / 2, maxZ: arenaD / 2 + backDepth, height: wallH } : null;

    this._buildAtmosphere({ arenaW, arenaD, stageW, stageH, stageZ, rigH, frontZ, room, style, accent, own });
    this._decorate(style, { arenaW, arenaD, stageW, stageH, stageZ, screenH, rigH, frontZ, screen, led, own, room });

    const beamMat = own(beamMaterial(accent, 0.16));
    const beamCount = Math.min(6, 2 + lightingTier);
    const lamps = [];
    for (let b = 0; b < beamCount; b++) {
      const x = (b / (beamCount - 1) - 0.5) * stageW * 0.78;
      const beam = new THREE.Mesh(this._sharedGeo.cone, beamMat);
      beam.scale.set(1.7, rigH + 1, 1.7);
      beam.position.set(x, rigH - 0.3, zFront);
      this.rootGroup.add(beam);
      this.lightBeams.push({ mesh: beam, phase: b * 1.1 });
      lamps.push({ p: [x, rigH - 0.25, zFront], s: [0.4, 0.35, 0.4] });
    }
    this._instances(box, M.speakerBox, lamps);

    const key = own(new THREE.SpotLight(0xfff1e0, 130 * Math.max(1, stageW / 20), 110, 0.75, 0.6, 1.6));
    key.position.set(0, rigH + 2, frontZ + 6);
    key.target.position.set(0, stageH, stageZ);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0005;
    this.rootGroup.add(key, key.target);

    const glow = new THREE.PointLight(accent, 40 + lightingTier * 10, 36, 1.6);
    glow.position.set(0, rigH - 0.8, stageZ);
    this.rootGroup.add(glow, new THREE.HemisphereLight(indoor ? 0xaab4d4 : env.horizon, indoor ? 0x2a2020 : env.ground, indoor ? 1 : env.day ? 1.8 : 0.9));
    this.spotlights.push(glow);
    this._glowBase = glow.intensity;

    this._pyroOrigin = { y: stageH, z: frontZ - 0.3, width: stageW };
    this._tagVenueLayer();

    return { arenaW, arenaD, stageY: stageH, stageZ, stageW, stageD, room };
  }

  _buildCafe({ style, env, arenaW, arenaD, accent, own }) {
    const stageW = 6;
    const stageD = 3.4;
    const stageH = 0.35;
    const stageZ = -arenaD * 0.28;
    const frontZ = stageZ + stageD / 2;
    const backZ = stageZ - stageD / 2;
    const M = this._sharedMat;
    const box = this._sharedGeo.box;
    const mat = (color, extra) => own(new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra }));
    const wood = mat(0x9b6a43, { map: this._deckTex });
    const darkWood = mat(0x4a2f20, { map: this._deckTex });
    const warm = mat(0xffd9a0, { emissive: 0xffb056, emissiveIntensity: 2 });

    this._noPyro = true;
    this._floorTex.repeat.set(arenaW / 5, arenaD / 5);
    this._box(M.floorAsphalt, [arenaW, 0.4, arenaD], [0, -0.2, 0]).castShadow = false;

    this._box(wood, [stageW, stageH, stageD], [0, stageH / 2, stageZ]);
    this._box(mat(0x7f2a2a), [stageW * 0.7, 0.03, stageD * 0.65], [0, stageH + 0.015, stageZ + 0.2]);
    this._box(darkWood, [stageW + 0.4, 3.2, 0.2], [0, 1.6, backZ - 0.15]);
    this._instances(box, wood, Array.from({ length: 12 }, (_, i) => (
      { p: [(i / 11 - 0.5) * stageW, 1.6, backZ - 0.02], s: [0.16, 3.2, 0.06] })));

    const neon = mat(accent.getHex(), { emissive: accent, emissiveIntensity: 2.4 });
    const ring = new THREE.Mesh(own(new THREE.TorusGeometry(0.55, 0.04, 8, 40)), neon);
    ring.position.set(0, 2.35, backZ + 0.08);
    this.rootGroup.add(ring);
    this._box(neon, [1.7, 0.07, 0.05], [0, 1.55, backZ + 0.08]);

    for (const k of [-1, 1]) {
      this._box(M.barrier, [0.06, 1.2, 0.06], [k * 2.7, stageH + 0.6, frontZ - 0.4]);
      this._box(M.speakerBox, [0.45, 0.7, 0.4], [k * 2.7, stageH + 1.5, frontZ - 0.4]);
      this._box(M.barrier, [0.03, 1.4, 0.03], [k * 0.9, stageH + 0.7, frontZ - 0.55]);
      this._box(M.speakerBox, [0.09, 0.09, 0.2], [k * 0.9, stageH + 1.43, frontZ - 0.55]);
    }
    this._box(M.speakerBox, [0.9, 0.65, 0.45], [-1.9, stageH + 0.33, backZ + 0.5]);

    const tops = [];
    const legs = [];
    const seats = [];
    const candles = [];
    for (const k of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const x = k * (arenaW / 2 - 2);
        const z = -arenaD * 0.18 + i * arenaD * 0.17;
        tops.push({ p: [x, 0.76, z], s: [0.6, 0.07, 0.6] });
        legs.push({ p: [x, 0.38, z], s: [0.07, 0.76, 0.07] });
        candles.push({ p: [x, 0.88, z], s: [0.06, 0.16, 0.06] });
        for (const side of [-1, 1]) {
          seats.push({ p: [x, 0.45, z + side * 0.95], s: [0.45, 0.08, 0.45] });
          seats.push({ p: [x, 0.8, z + side * 1.16], s: [0.45, 0.65, 0.06] });
          legs.push({ p: [x, 0.22, z + side * 0.95], s: [0.08, 0.44, 0.08] });
        }
      }
    }
    const round = own(new THREE.CylinderGeometry(1, 1, 1, 18));
    this._instances(round, wood, tops);
    this._instances(box, darkWood, seats);
    this._instances(box, M.speakerBox, legs);
    this._instances(box, warm, candles);

    const plants = [-1, 1].flatMap((k) => [[k * 3.8, stageZ], [k * 4.4, frontZ + 0.6]]);
    this._instances(round, mat(0xa3573a), plants.map(([x, z]) => ({ p: [x, 0.3, z], s: [0.32, 0.6, 0.32] })));
    this._instances(own(new THREE.IcosahedronGeometry(1, 1)), mat(0x3f7d45, { flatShading: true }),
      plants.map(([x, z]) => ({ p: [x, 1.05, z], s: [0.5, 0.65, 0.5] })));

    const clear = Math.max(arenaW, arenaD) * 0.8 + 14;
    this._buildScenery(env, clear, own);
    this._decorate(style, { arenaW, arenaD, stageW, stageH, stageZ, screenH: 3, rigH: 4, frontZ, own, room: null });

    const key = own(new THREE.SpotLight(0xffe2bd, 38, 30, 0.7, 0.7, 1.5));
    key.position.set(0, 6, frontZ + 4);
    key.target.position.set(0, 1, stageZ);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0005;
    const glow = new THREE.PointLight(0xffb56b, 18, 18, 1.6);
    glow.position.set(0, 3.4, stageZ + 0.5);
    this.rootGroup.add(key, key.target, glow, new THREE.HemisphereLight(env.horizon, env.ground, 1));
    this.spotlights.push(glow);
    this._glowBase = glow.intensity;

    return { arenaW, arenaD, stageY: stageH, stageZ, stageW, stageD, room: null };
  }

  _decorate(style, c) {
    const { arenaW: W, arenaD: D, stageW, stageH, stageZ, screenH, rigH, frontZ, screen, led, own, room } = c;
    const has = (name) => style.extras.includes(name);
    const box = this._sharedGeo.box;
    const mat = (color, extra) => own(new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra }));
    const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
    const wallH = room ? room.height : rigH + 2;

    if (room) {
      const wallMat = mat(style.wall ?? 0x1c2333, { map: this._deckTex });
      const length = room.maxZ - room.minZ;
      const midZ = (room.maxZ + room.minZ) / 2;
      const plane = (w, h, material, pos, rx, ry) => {
        const m = new THREE.Mesh(own(new THREE.PlaneGeometry(w, h)), material);
        m.position.set(...pos);
        m.rotation.set(rx, ry, 0);
        this.rootGroup.add(m);
      };
      plane(room.halfW * 2, wallH, wallMat, [0, wallH / 2, room.minZ], 0, 0);
      plane(room.halfW * 2, wallH, wallMat, [0, wallH / 2, room.maxZ], 0, Math.PI);
      plane(length, wallH, wallMat, [-room.halfW, wallH / 2, midZ], 0, Math.PI / 2);
      plane(length, wallH, wallMat, [room.halfW, wallH / 2, midZ], 0, -Math.PI / 2);
      plane(room.halfW * 2, length, mat(0x0b0d14), [0, wallH, midZ], Math.PI / 2, 0);

      const panels = [];
      const strips = [];
      for (let z = room.minZ + 2; z < room.maxZ - 1; z += 4) {
        for (const k of [-1, 1]) {
          panels.push({ p: [k * (room.halfW - 0.15), wallH / 2, z], s: [0.25, wallH, 0.7] });
          strips.push({ p: [k * (room.halfW - 0.3), wallH * 0.72, z], s: [0.08, wallH * 0.35, 0.16] });
        }
      }
      for (let x = -room.halfW + 2; x < room.halfW - 1; x += 4) {
        panels.push({ p: [x, wallH / 2, room.maxZ - 0.15], s: [0.7, wallH, 0.25] });
        strips.push({ p: [x, wallH * 0.72, room.maxZ - 0.3], s: [0.16, wallH * 0.35, 0.08] });
      }
      this._instances(box, mat(0x151923), panels);
      this._instances(box, led, strips);

      const downlights = [];
      for (let x = -room.halfW + 3; x < room.halfW - 2; x += 5) {
        for (let z = room.minZ + 3; z < room.maxZ - 2; z += 5) downlights.push({ p: [x, wallH - 0.08, z], s: [0.45, 0.1, 0.45] });
      }
      this._instances(box, mat(0xfff2d8, { emissive: 0xffe2ad, emissiveIntensity: 1.6 }), downlights);

      if (style.stands) {
        this._instances(box, this._sharedMat.stand, Array.from({ length: style.stands }, (_, r) => (
          { p: [0, (r + 1) * 0.45, D / 2 + 0.6 + r * 1.1], s: [W, (r + 1) * 0.9, 1.1] })));
      }
    }

    if (has('roof')) {
      const beams = [];
      for (let z = -D / 2 + 3; z < D / 2; z += 8) this._truss(beams, [-W / 2, wallH, z], [W / 2, wallH, z], 0.5);
      this._instances(box, this._sharedMat.trussSteel, beams);
    }

    if (has('columns')) {
      this._instances(box, this._sharedMat.trussSteel, [-1, 1].flatMap((s) =>
        many(5, (i) => ({ p: [s * (W / 2 - 0.5), wallH / 2, -D / 2 + (i + 0.5) * D / 5], s: [0.5, wallH, 0.5] }))));
    }

    if (has('seats')) {
      const seats = [];
      for (let z = D * 0.28; z < D / 2 - 0.5; z += 1.2) {
        for (let x = -W / 2 + 1.5; x < W / 2 - 1; x += 0.85) seats.push({ p: [x, 0.5, z], s: [0.65, 1, 0.25] });
      }
      this._instances(box, mat(0x8b1e2d), seats);
    }

    if (has('curtain')) {
      this._instances(box, mat(0x6d1220), [-1, 1].flatMap((s) => many(7, (i) => ({
        p: [s * (stageW * 0.38 + i * 0.35), stageH + (screenH + 1) / 2, stageZ - 1 + (i % 2) * 0.25],
        s: [0.38, screenH + 1, 0.3]
      }))));
    }

    if (has('bulbs')) {
      const bulb = mat(0xffd08a, { emissive: 0xffb347, emissiveIntensity: 3 });
      this._instances(box, bulb, many(5, (r) => r).flatMap((r) => many(24, (i) => ({
        p: [-W / 2 + (i + 0.5) * W / 24, 5.5 - Math.sin((i + 0.5) / 24 * Math.PI) * 0.9, -D * 0.2 + r * D * 0.14],
        s: [0.12, 0.16, 0.12]
      }))));
      this._instances(box, this._sharedMat.barrier, [-1, 1].map((s) => ({ p: [s * W / 2, 1, 0], s: [0.12, 0.12, D] })));
    }

    if (has('temple')) {
      const stone = mat(0x8d8272, { map: this._floorTex });
      const parts = [];
      for (const [x, k] of [[-W * 0.34, 0.7], [0, 1.15], [W * 0.34, 0.7]]) {
        for (let i = 0; i < 7; i++) {
          const size = (9 - i * 1.15) * k;
          parts.push({ p: [x, (i + 0.5) * 2 * k, -D / 2 - 3], s: [size, 2 * k, size * 0.6] });
        }
      }
      this._instances(box, stone, parts);
    }

    if (has('tents')) {
      const roofGeo = own(new THREE.ConeGeometry(1, 1, 4));
      const spots = [-1, 1].flatMap((s) => many(5, (i) => [s * (W / 2 - 3), -D * 0.2 + i * D * 0.15]));
      this._instances(roofGeo, mat(0xe5e7eb), spots.map(([x, z]) => ({ p: [x, 3.6, z], s: [2.8, 1.8, 2.8], r: [0, Math.PI / 4, 0] })));
      this._instances(box, this._sharedMat.stand, spots.map(([x, z]) => ({ p: [x, 1.35, z], s: [3.4, 2.7, 3.4] })));
    }

    if (has('sideScreens') && screen) {
      const x = Math.min(W / 2 - 3, stageW / 2 + 5);
      for (const s of [-1, 1]) {
        const m = new THREE.Mesh(own(new THREE.PlaneGeometry(6, screenH)), screen);
        m.position.set(s * x, stageH + screenH / 2 + 1, stageZ);
        m.rotation.y = -s * 0.25;
        this.rootGroup.add(m);
      }
    }

    if (has('ring')) {
      const ring = new THREE.Mesh(own(new THREE.TorusGeometry(W * 0.22, 0.25, 8, 64)), led);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, wallH - 1, 0);
      this.rootGroup.add(ring);
    }

    if (has('bowl')) {
      const rows = bowlRows(W, D);
      const seats = [];
      const aisles = [];
      const fascia = [];
      const bands = [];
      for (const row of rows) {
        for (const seg of ellipse(row.rx, row.rz, row.y - (row.rise + 0.7) / 2, row.rise + 0.7, 1.35)) {
          (seg.i % 8 === 0 ? aisles : seats).push({ ...seg, tier: row.tier });
        }
        if (row.first && row.tier) {
          fascia.push(...ellipse(row.rx - 0.9, row.rz - 0.9, row.y - 2, 2.4, 0.5));
          bands.push(...ellipse(row.rx - 1.2, row.rz - 1.2, row.y - 1.4, 0.5, 0.12));
        }
      }
      const bowl = this._instances(box, mat(0xffffff), seats);
      const tone = new THREE.Color();
      seats.forEach((seat, i) => bowl.setColorAt(i, tone.setHex([0x1e40af, 0xe5e7eb, 0x1e3a8a][seat.tier])));
      this._instances(box, mat(0x9ca3af), aisles);
      this._instances(box, mat(0x111827), fascia);
      this._instances(box, led, bands);

      const last = rows[rows.length - 1];
      const ox = last.rx + 2;
      const oz = last.rz + 2;
      const top = last.y + 6;
      const skin = mat(0xd5dbe3, { metalness: 0.8, roughness: 0.3 });
      const louvers = [];
      for (let y = 1; y < top; y += 2.2) {
        const bulge = Math.sin((y / top) * Math.PI) * 2.5;
        louvers.push(...ellipse(ox + 1 + bulge, oz + 1 + bulge, y, 1.5, 0.4));
      }
      this._instances(box, mat(0x1f2937), ellipse(ox, oz, top / 2, top, 0.6));
      this._instances(box, skin, louvers);

      this._instances(box, skin, ellipse(ox - 6, oz - 6, top, 0.5, 18));
      this._instances(box, mat(0xffffff, { emissive: 0xe0efff, emissiveIntensity: 3 }),
        ellipse(ox - 15, oz - 15, top - 0.5, 0.4, 0.6).filter((seg) => seg.i % 2 === 0));
      this._instances(box, this._sharedMat.trussSteel,
        ellipse(ox - 10, oz - 10, top + 0.9, 0.35, 0.35));
      this._instances(box, this._sharedMat.trussSteel,
        ellipse(ox - 6, oz - 6, top + 0.7, 0.4, 18).filter((seg) => seg.i % 4 === 0).map((seg) => ({ ...seg, s: [0.35, 0.8, 18] })));

      const line = mat(0xe5e7eb);
      const lw = W * 0.8;
      const ld = D * 0.8;
      this._instances(box, line, [
        ...[-1, 1].map((k) => ({ p: [k * lw / 2, 0.02, 0], s: [0.3, 0.03, ld] })),
        ...[-1, 0, 1].map((k) => ({ p: [0, 0.02, k * ld / 2], s: [lw, 0.03, 0.3] }))
      ]);
      const circle = new THREE.Mesh(own(new THREE.RingGeometry(8.85, 9.15, 64)), line);
      circle.rotation.x = -Math.PI / 2;
      circle.position.y = 0.04;
      this.rootGroup.add(circle);
    }

    if (has('towers')) {
      const poles = [];
      const lamps = [];
      for (const x of [-1, 1]) {
        for (const z of [-1, 1]) {
          const px = x * (W * 0.72 + style.stands);
          const pz = z * (D * 0.72 + style.stands);
          this._truss(poles, [px, 0, pz], [px, 32, pz], 1.2);
          lamps.push({ p: [px, 33, pz], s: [5, 2.5, 0.8], r: [0, Math.atan2(-px, -pz), 0] });
        }
      }
      this._instances(box, this._sharedMat.trussSteel, poles);
      this._instances(box, mat(0xffffff, { emissive: 0xdbeafe, emissiveIntensity: 3 }), lamps);
    }

    if (has('stars')) {
      const pos = new Float32Array(600 * 3);
      for (let i = 0; i < 600; i++) {
        const a = Math.random() * Math.PI * 2;
        const e = 0.12 + Math.random() * 1.3;
        pos.set([560 * Math.cos(e) * Math.cos(a), 560 * Math.sin(e), 560 * Math.cos(e) * Math.sin(a)], i * 3);
      }
      const geo = own(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.rootGroup.add(new THREE.Points(geo, own(new THREE.PointsMaterial({ color: 0xffffff, size: 1.4, sizeAttenuation: false, fog: false }))));
    }
  }

  _buildScenery(env, clear, own) {
    const mat = (color, extra) => own(new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...extra }));
    const rand = (a, b) => a + Math.random() * (b - a);
    const ring = (min, max) => {
      let a = rand(0, Math.PI * 2);
      if (env.sea) a = rand(-0.1, Math.PI + 0.1);
      const r = rand(min, max);
      return [Math.cos(a) * r, Math.sin(a) * r];
    };

    const sky = canvasTexture(1024, (g, s) => {
      const hex = (c) => '#' + c.toString(16).padStart(6, '0');
      const grad = g.createLinearGradient(0, 0, 0, s * 0.52);
      grad.addColorStop(0, hex(env.top));
      grad.addColorStop(1, hex(env.horizon));
      g.fillStyle = grad;
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < env.clouds * 45; i++) {
        const cx = rand(60, s - 60);
        const cy = rand(s * 0.18, s * 0.44);
        for (let j = 0; j < 14; j++) {
          const x = cx + rand(-45, 45);
          const y = cy + rand(-8, 8);
          const r = rand(10, 28);
          const puff = g.createRadialGradient(x, y, 0, x, y, r);
          puff.addColorStop(0, `rgba(255,255,255,${env.day ? 0.28 : 0.1})`);
          puff.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = puff;
          g.fillRect(x - r, y - r, r * 2, r * 2);
        }
      }
    });
    const dome = new THREE.Mesh(
      own(new THREE.SphereGeometry(600, 32, 20)),
      own(new THREE.MeshBasicMaterial({ map: own(sky), side: THREE.BackSide, fog: false, depthWrite: false }))
    );
    dome.renderOrder = -1;
    this.rootGroup.add(dome);

    const ground = new THREE.Mesh(own(new THREE.CircleGeometry(590, 64)), mat(env.ground));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.5;
    ground.receiveShadow = true;
    this.rootGroup.add(ground);

    if (env.sea) {
      const sea = new THREE.Mesh(own(new THREE.PlaneGeometry(900, 450)), mat(0x1f6f93, { metalness: 0.5, roughness: 0.2 }));
      sea.rotation.x = -Math.PI / 2;
      sea.position.set(0, -0.4, -clear - 250);
      this.rootGroup.add(sea);
    }

    if (env.mountains) {
      const geo = own(new THREE.ConeGeometry(1, 1, 7));
      for (const [count, dist, height, color] of [[26, 430, 105, 0x56698a], [22, 350, 60, 0x2f4a42]]) {
        const items = Array.from({ length: count }, (_, i) => {
          const a = (i / count) * Math.PI * 2 + rand(-0.08, 0.08);
          const h = height * rand(0.55, 1.25);
          return { p: [Math.cos(a) * dist, h / 2 - 2, Math.sin(a) * dist], s: [rand(55, 90), h, rand(55, 90)], r: [0, rand(0, 3), 0] };
        }).filter((m) => !env.sea || m.p[2] > -100);
        this._instances(geo, mat(color, { flatShading: true }), items);
      }
    }

    if (env.city) {
      const windows = own(canvasTexture(128, (g, s) => {
        g.fillStyle = '#000';
        g.fillRect(0, 0, s, s);
        for (let x = 4; x < s; x += 16) {
          for (let y = 4; y < s; y += 12) {
            if (Math.random() > 0.55) continue;
            g.fillStyle = Math.random() > 0.3 ? '#ffd58a' : '#bfdbfe';
            g.fillRect(x, y, 8, 6);
          }
        }
      }));
      const tower = mat(env.day ? 0x9aa9bd : 0x1b2133, {
        emissive: 0xffffff, emissiveMap: windows, emissiveIntensity: env.day ? 0.08 : 0.9, roughness: 0.5
      });
      this._instances(this._sharedGeo.box, tower, Array.from({ length: env.city }, () => {
        const [x, z] = ring(clear + 20, clear + 190);
        const h = rand(8, 28) + (Math.random() > 0.9 ? rand(20, 45) : 0);
        return { p: [x, h / 2 - 0.5, z], s: [rand(6, 13), h, rand(6, 13)], r: [0, rand(-0.3, 0.3), 0] };
      }));
    }

    if (env.trees) {
      const spots = Array.from({ length: env.trees }, () => [...ring(clear, clear + 130), rand(0.7, 1.4)]);
      this._instances(own(new THREE.CylinderGeometry(0.25, 0.35, 1, 6)), mat(0x4a3426),
        spots.map(([x, z, k]) => ({ p: [x, k, z], s: [k, 2.4 * k, k] })));
      this._instances(own(new THREE.IcosahedronGeometry(1, 1)), mat(0x2f6b38, { flatShading: true }),
        spots.map(([x, z, k]) => ({ p: [x, 3.4 * k, z], s: [1.8 * k, 2.2 * k, 1.8 * k] })));
    }
  }

  loadLandmark(id) {
    if (this._landmark) {
      this.scene.remove(this._landmark);
      this._landmark.traverse((o) => {
        if (!o.isMesh) return;
        o.geometry.dispose();
        [].concat(o.material).forEach((m) => {
          Object.values(m).forEach((v) => v && v.isTexture && v.dispose());
          m.dispose();
        });
      });
      this._landmark = null;
    }
    const request = (this._landmarkRequest = (this._landmarkRequest || 0) + 1);
    new GLTFLoader().load(`/models/venues/${id}.glb`, (gltf) => {
      if (request !== this._landmarkRequest) return;
      this._landmark = gltf.scene;
      this._landmark.userData.layer = 'venue';
      this.scene.add(this._landmark);
    }, undefined, () => console.warn('Belum ada model untuk', id));
  }

  _buildAtmosphere(c) {
    const { arenaW: W, arenaD: D, stageW, stageH, stageZ, rigH, frontZ, room, style, accent, own } = c;
    const bowl = style.extras.includes('bowl');
    const rand = (a, b) => a + Math.random() * (b - a);
    const spots = [];

    if (style.stands && bowl) {
      for (const row of bowlRows(W, D)) {
        const n = Math.floor(Math.PI * (row.rx + row.rz) / 0.8);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          if (Math.floor((i / n) * 96) % 8 === 0) continue;
          spots.push([row.rx * Math.cos(a), row.y, row.rz * Math.sin(a)]);
        }
      }
    } else if (style.stands) {
      for (let r = 0; r < style.stands; r++) {
        const y = (r + 1) * 0.9;
        for (let z = stageZ; z < D / 2; z += 0.8) {
          for (const k of [-1, 1]) spots.push([k * (W / 2 + 0.6 + r * 1.1), y, z]);
        }
        if (room) for (let x = -W / 2 + 0.5; x < W / 2; x += 0.8) spots.push([x, y, D / 2 + 0.6 + r * 1.1]);
      }
    }

    const time = (this._time = this._time || { value: 0 });
    this._cheer = this._cheer || { value: 0.03 };

    if (spots.length) {
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      const limit = bowl ? (coarse ? 5000 : 16000) : (coarse ? 2500 : 7000);
      for (let i = spots.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [spots[i], spots[j]] = [spots[j], spots[i]];
      }
      spots.length = Math.min(spots.length, limit);

      // Siluet penonton: badan, bahu, kepala, rambut, dan lengan terangkat
      const body = new THREE.LatheGeometry([[0.001, 0], [0.15, 0.05], [0.14, 0.28], [0.21, 0.52], [0.17, 0.62], [0.05, 0.68], [0.001, 0.7]]
        .map(([r, y]) => new THREE.Vector2(r, y)), 6);
      body.scale(1, 1, 0.66);
      const head = new THREE.IcosahedronGeometry(0.125, 0);
      head.scale(0.9, 1.12, 0.95);
      head.translate(0, 0.84, 0);
      const arms = [-1, 1].map((k) => {
        const a = new THREE.CylinderGeometry(0.035, 0.05, 0.46, 4);
        a.rotateZ(-k * 0.45);
        a.translate(k * 0.3, 0.72, 0);
        return a;
      });
      const raw = [body, head, ...arms];
      const parts = raw.map((g) => (g.index ? g.toNonIndexed() : g.clone()));
      const person = own(mergeGeometries(parts));
      [...raw, ...parts].forEach((g) => g.dispose());

      const crowdMat = own(new THREE.MeshStandardMaterial({ roughness: 0.8 }));
      crowdMat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = time;
        shader.uniforms.uCheer = this._cheer;
        shader.vertexShader = 'uniform float uTime;\nuniform float uCheer;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\ntransformed.y += abs(sin(uTime * 5.0 + instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3)) * uCheer;'
        );
      };

      const mesh = this._instances(person, crowdMat, spots.map((p) => {
        const k = rand(0.85, 1.1);
        return { p, s: [k, k, k], r: [0, rand(-3, 3), 0] };
      }));
      mesh.frustumCulled = false;
      const color = new THREE.Color();
      const palette = [0xe5e7eb, 0x1f2937, 0xdc2626, 0x2563eb, 0xf59e0b, 0x16a34a, 0xdb2777, 0xd9a47e];
      spots.forEach((_, i) => mesh.setColorAt(i, color.setHex(palette[Math.floor(Math.random() * palette.length)])));
    }

    const lights = spots.filter((_, i) => i % 6 === 0).map(([x, y, z]) => [x, y + 1.15, z]);
    for (let i = 0; i < 220; i++) lights.push([rand(-W * 0.38, W * 0.38), rand(1.7, 2.3), rand(frontZ + 2.5, D * 0.45)]);
    this._twinkle = [0, 1, 2].map((group) => {
      const pts = lights.filter((_, i) => i % 3 === group);
      const geo = own(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
      const m = own(new THREE.PointsMaterial({
        color: [0xffffff, accent.getHex(), 0xff6ad5][group], size: 0.22,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      this.rootGroup.add(new THREE.Points(geo, m));
      return m;
    });

    this._lasers = new THREE.Group();
    const laserGeo = own(new THREE.CylinderGeometry(0.025, 0.025, 1, 4, 1, true));
    laserGeo.translate(0, 0.5, 0);
    const laserMats = [accent.getHex(), 0xff3df0].map((color) => own(new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false
    })));
    for (let i = 0; i < 12; i++) {
      const beam = new THREE.Mesh(laserGeo, laserMats[i % 2]);
      beam.scale.y = room ? Math.min(24, D * 0.55) : D * 0.8;
      beam.position.set((i / 11 - 0.5) * stageW * 0.9, stageH + 0.2, stageZ - 1);
      beam.userData = { phase: i * 0.7, spread: (i / 11 - 0.5) * 1.4 };
      this._lasers.add(beam);
    }
    this._lasers.visible = false;
    this.rootGroup.add(this._lasers);

    const count = 600;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const tone = new THREE.Color();
    for (let i = 0; i < count; i++) {
      pos.set([rand(-W / 2, W / 2), rand(0, rigH), rand(stageZ, D * 0.4)], i * 3);
      tone.setHSL(Math.random(), 0.9, 0.6).toArray(col, i * 3);
    }
    const geo = own(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this._confetti = new THREE.Points(geo, own(new THREE.PointsMaterial({ size: 0.18, vertexColors: true })));
    this._confetti.userData.top = rigH;
    this._confetti.frustumCulled = false;
    this._confetti.visible = false;
    this.rootGroup.add(this._confetti);
  }

  _updateAtmosphere(elapsed, dt) {
    const live = this.isLiveMode;
    if (this._time) this._time.value = elapsed;
    if (this._cheer) this._cheer.value = live ? 0.32 : 0.03;
    if (this._twinkle) this._twinkle.forEach((m, i) => { m.opacity = 0.55 + 0.45 * Math.sin(elapsed * (live ? 6 : 1.5) + i * 2.1); });

    if (this._lasers) {
      this._lasers.visible = live;
      for (const b of this._lasers.children) {
        b.rotation.set(0.9 + Math.sin(elapsed * 1.3 + b.userData.phase) * 0.55, 0, b.userData.spread * Math.cos(elapsed * 0.9));
      }
    }

    const confetti = this._confetti;
    if (confetti) {
      confetti.visible = live;
      if (live) {
        const p = confetti.geometry.attributes.position.array;
        for (let i = 0; i < p.length; i += 3) {
          p[i] += Math.sin(elapsed * 2 + i) * dt * 0.5;
          p[i + 1] -= dt * (1 + (i % 5) * 0.25);
          if (p[i + 1] < 0) p[i + 1] = confetti.userData.top;
        }
        confetti.geometry.attributes.position.needsUpdate = true;
      }
    }
  }

  update(elapsed, dt = 0.016) {
    const speed = this.isLiveMode ? 2.4 : 0.7;
    this._updateAtmosphere(elapsed, dt);

    for (const { mesh, phase } of this.lightBeams) {
      mesh.rotation.z = Math.sin(elapsed * speed + phase) * 0.35;
      mesh.rotation.x = Math.cos(elapsed * speed * 0.8 + phase) * 0.25 - 0.15;
    }

    if (this.spotlights.length) {
      this.spotlights[0].intensity = this._glowBase * (this.isLiveMode && !this._noPyro ? 1 + Math.sin(elapsed * 9) * 0.3 : 1);
    }

    if (this._screenTex) this._screenTex.offset.x = (elapsed * (this.isLiveMode ? 0.18 : 0.03)) % 1;

    if (this.pyroLife > 0 && this.pyroParticles) {
      this.pyroLife -= dt;
      const pos = this.pyroParticles.geometry.attributes.position.array;
      const vel = this._pyroVelocities;
      for (let j = 0; j < pos.length; j += 3) {
        pos[j] += vel[j] * dt;
        pos[j + 1] += vel[j + 1] * dt;
        pos[j + 2] += vel[j + 2] * dt;
        vel[j + 1] -= 9.8 * dt;
        if (this.pyroLife <= 0) pos[j + 1] = -50;
      }
      this.pyroParticles.geometry.attributes.position.needsUpdate = true;
    }
  }
}
