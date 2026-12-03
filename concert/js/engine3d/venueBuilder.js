import * as THREE from 'three';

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

export function VenueBuilder(scene) {
  this.scene = scene;
  this.rootGroup = new THREE.Group();
  this.scene.add(this.rootGroup);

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
  cone.translate(0, -0.5, 0); // titik putar di puncak, seperti lampu sorot asli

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

VenueBuilder.prototype._initPyroSystem = function () {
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
  this.scene.add(this.pyroParticles);
};

VenueBuilder.prototype.triggerPyro = function () {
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
};

VenueBuilder.prototype._clearArena = function () {
  this.spotlights = [];
  this.lightBeams = [];
  this._screenTex = null;
  this.rootGroup.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
  });
  this.rootGroup.clear();
  this._disposables.forEach((d) => d.dispose());
  this._disposables = [];
};

VenueBuilder.prototype._box = function (mat, size, pos) {
  const m = new THREE.Mesh(this._sharedGeo.box, mat);
  m.scale.set(...size);
  m.position.set(...pos);
  m.castShadow = true;
  m.receiveShadow = true;
  this.rootGroup.add(m);
  return m;
};

// Banyak benda sama = satu draw call
VenueBuilder.prototype._instances = function (geo, mat, items) {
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
};

// Rangka truss: 4 batang tepi + batang diagonal
VenueBuilder.prototype._truss = function (out, from, to, w) {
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
};

VenueBuilder.prototype.buildArena = function (opts) {
  this._clearArena();

  const venue = opts.venue || { capacity: 220, tier: 1 };
  const cap = Number(venue.capacity || 220);
  const tier = cap >= 15000 ? 4 : cap >= 3000 ? 3 : cap >= 800 ? 2 : 1;
  const stageTier = Number(opts.stageTier || 1);
  const soundTier = Number(opts.soundTier || 1);
  const lightingTier = Number(opts.lightingTier || 1);
  const accent = new THREE.Color(opts.lightColorHex || '#38bdf8');

  const arenaW = [24, 32, 42, 54][tier - 1];
  const arenaD = [30, 38, 50, 64][tier - 1];
  const stageW = Math.min(arenaW - 6, 12 + stageTier * 4.5);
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

  // Lantai dan panggung
  this._floorTex.repeat.set(arenaW / 6, arenaD / 6);
  this._box(M.floorAsphalt, [arenaW, 0.4, arenaD], [0, -0.2, 0]).castShadow = false;
  this._box(M.darkMetal, [stageW, stageH, stageD], [0, stageH / 2, stageZ]);

  const led = own(new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 2.2 }));
  this._box(led, [stageW + 0.1, 0.1, 0.1], [0, stageH - 0.1, frontZ + 0.04]);

  // Layar LED berpiksel dan bergerak
  this._screenTex = own(canvasTexture(256, ledPixels));
  const screen = own(new THREE.MeshStandardMaterial({
    color: 0x000000, emissive: accent, emissiveMap: this._screenTex, emissiveIntensity: 1.3, roughness: 0.3
  }));
  const screenZ = stageZ - stageD * 0.38;
  this._box(M.speakerBox, [screenW + 0.3, screenH + 0.3, 0.25], [0, stageH + screenH / 2 + 0.3, screenZ - 0.1]);
  const panel = new THREE.Mesh(own(new THREE.PlaneGeometry(screenW, screenH)), screen);
  panel.position.set(0, stageH + screenH / 2 + 0.3, screenZ + 0.04);
  this.rootGroup.add(panel);

  // Truss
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

  // Line array + subwoofer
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

  // Pagar pembatas penonton
  const bars = [];
  const bz = frontZ + 1.5;
  for (let x = -stageW / 2; x <= stageW / 2; x += 0.3) bars.push({ p: [x, 0.55, bz], s: [0.05, 1.1, 0.05] });
  for (const y of [0.15, 1.1]) bars.push({ p: [0, y, bz], s: [stageW, 0.08, 0.1] });
  this._instances(box, M.barrier, bars);

  // Tribun bertingkat (tier 3-4)
  if (tier >= 3) {
    const steps = [];
    for (const side of [-1, 1]) {
      for (let r = 0; r < (tier === 4 ? 9 : 5); r++) {
        steps.push({ p: [side * (arenaW / 2 + 0.6 + r * 1.1), (r + 1) * 0.45, 0], s: [1.1, (r + 1) * 0.9, arenaD] });
      }
    }
    this._instances(box, M.stand, steps);
  }

  // Lampu sorot
  const beamMat = own(new THREE.MeshBasicMaterial({
    color: accent, transparent: true, opacity: 0.07,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  }));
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

  // Hanya satu lampu yang membuat bayangan agar tetap ringan
  const key = own(new THREE.SpotLight(0xfff1e0, 250, 50, 0.75, 0.6, 1.6));
  key.position.set(0, rigH + 2, frontZ + 6);
  key.target.position.set(0, stageH, stageZ);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0005;
  this.rootGroup.add(key, key.target);

  const glow = new THREE.PointLight(accent, 40 + lightingTier * 10, 36, 1.6);
  glow.position.set(0, rigH - 0.8, stageZ);
  this.rootGroup.add(glow, new THREE.HemisphereLight(0x8899bb, 0x111111, 0.5));
  this.spotlights.push(glow);
  this._glowBase = glow.intensity;

  this._pyroOrigin = { y: stageH, z: frontZ - 0.3, width: stageW };

  return { arenaW, arenaD, stageY: stageH, stageZ, stageW, stageD };
};

VenueBuilder.prototype.update = function (elapsed, dt = 0.016) {
  const speed = this.isLiveMode ? 2.4 : 0.7;

  for (const { mesh, phase } of this.lightBeams) {
    mesh.rotation.z = Math.sin(elapsed * speed + phase) * 0.35;
    mesh.rotation.x = Math.cos(elapsed * speed * 0.8 + phase) * 0.25 - 0.15;
  }

  if (this.spotlights.length) {
    this.spotlights[0].intensity = this._glowBase * (this.isLiveMode ? 1 + Math.sin(elapsed * 9) * 0.3 : 1);
  }

  if (this._screenTex) this._screenTex.offset.x = (elapsed * (this.isLiveMode ? 0.18 : 0.03)) % 1;

  if (this.pyroLife > 0) {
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
};
