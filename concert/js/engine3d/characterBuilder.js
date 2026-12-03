import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const DEFAULT_MODEL = '/models/artist.glb'; // di Vercel/Vite: public/models/artist.glb
const HUMAN_HEIGHT = 1.75;
const SKIN = [0xf1c7a5, 0xd9a47e, 0xbd8662, 0x9a6a4a, 0x6f4a35];
const SHIRT = [0x1f2937, 0xe5e7eb, 0x7f1d1d, 0x1e3a8a, 0x14532d, 0xa16207, 0x6b21a8];
const PANTS = [0x111827, 0x1e293b, 0x334155, 0x3f3a36];

function capsule(radius, length, x, y, z, tiltZ = 0, segments = 6) {
  const g = new THREE.CapsuleGeometry(radius, length, 2, segments);
  g.rotateZ(tiltZ);
  g.translate(x, y, z);
  return g;
}

function merge(parts) {
  const result = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return result;
}

// Siluet manusia low-poly, tinggi sekitar 1,75, telapak kaki di y = 0
function createHumanParts() {
  const legs = merge([
    capsule(0.085, 0.68, -0.11, 0.43, 0),
    capsule(0.085, 0.68, 0.11, 0.43, 0)
  ]);

  const torso = capsule(0.17, 0.34, 0, 1.17, 0, 0, 8);
  torso.scale(1.15, 1, 0.75);
  const shirt = merge([
    torso,
    capsule(0.055, 0.52, -0.27, 1.11, 0, -0.12),
    capsule(0.055, 0.52, 0.27, 1.11, 0, 0.12)
  ]);

  const head = new THREE.SphereGeometry(0.125, 10, 8);
  head.scale(0.92, 1.1, 0.95);
  head.translate(0, 1.61, 0);
  const neck = new THREE.CylinderGeometry(0.05, 0.055, 0.1, 6);
  neck.translate(0, 1.46, 0);
  const skin = merge([
    head,
    neck,
    new THREE.SphereGeometry(0.05, 6, 4).translate(-0.31, 0.78, 0),
    new THREE.SphereGeometry(0.05, 6, 4).translate(0.31, 0.78, 0)
  ]);

  const hair = new THREE.SphereGeometry(0.135, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);
  hair.rotateX(-0.35);
  hair.translate(0, 1.645, -0.008);

  return { legs, shirt, skin, hair };
}

export function CharacterBuilder(scene) {
  this.scene = scene;
  this.lineupGroup = new THREE.Group();
  this.scene.add(this.lineupGroup);

  this.isLiveMode = false;
  this.artistMeshes = [];

  this.maxCrowd = 1500;
  this.activeCrowdCount = 0;
  this._crowdData = [];
  this._dummy = new THREE.Object3D();
  this._lastElapsed = 0;
  this._spawnId = 0;
  this._modelCache = new Map();

  this._loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  this._loader.setDRACOLoader(draco);

  // Geometry dipakai bersama oleh penonton dan artis cadangan
  this._parts = createHumanParts();

  // Penonton: 4 InstancedMesh = hanya 4 draw call
  this.crowdMeshes = {};
  for (const key of Object.keys(this._parts)) {
    const mat = new THREE.MeshStandardMaterial({ roughness: key === 'skin' ? 0.65 : 0.85 });
    const mesh = new THREE.InstancedMesh(this._parts[key], mat, this.maxCrowd);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    this.crowdMeshes[key] = mesh;
    this.scene.add(mesh);
  }
}

CharacterBuilder.prototype._loadModel = function (url) {
  if (!this._modelCache.has(url)) {
    const promise = this._loader.loadAsync(url).catch((err) => {
      this._modelCache.delete(url);
      throw err;
    });
    this._modelCache.set(url, promise);
  }
  return this._modelCache.get(url);
};

CharacterBuilder.prototype._createFallback = function (outfit) {
  const group = new THREE.Group();
  const colors = { legs: 0x1e293b, shirt: outfit, skin: 0xd9a47e, hair: 0x1c1410 };
  for (const key of Object.keys(this._parts)) {
    const mat = new THREE.MeshStandardMaterial({ color: colors[key], roughness: 0.7 });
    const mesh = new THREE.Mesh(this._parts[key], mat);
    mesh.castShadow = true;
    group.add(mesh);
  }
  return group;
};

CharacterBuilder.prototype._createFromGltf = function (gltf, outfit) {
  const model = cloneSkinned(gltf.scene);

  model.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.frustumCulled = false;
    const tint = (m) => {
      const copy = m.clone();
      // Hanya material bernama outfit/shirt/top yang diwarnai
      if (/outfit|shirt|top/i.test(copy.name)) copy.color.set(outfit);
      return copy;
    };
    obj.material = Array.isArray(obj.material) ? obj.material.map(tint) : tint(obj.material);
  });

  // Samakan tinggi dan letakkan kaki di y = 0
  const box = new THREE.Box3().setFromObject(model);
  const scale = HUMAN_HEIGHT / Math.max(0.001, box.max.y - box.min.y);
  model.scale.multiplyScalar(scale);
  model.position.y -= box.min.y * scale;

  const group = new THREE.Group();
  group.add(model);
  return { group, model };
};

CharacterBuilder.prototype._clearLineup = function () {
  for (const a of this.artistMeshes) {
    if (a.mixer) a.mixer.stopAllAction();
    // Geometry dan tekstur tetap di cache; hanya material salinan yang dibuang
    a.mesh.traverse((obj) => {
      if (obj.isMesh) [].concat(obj.material).forEach((m) => m.dispose());
      if (obj.isSkinnedMesh) obj.skeleton.dispose();
    });
    this.lineupGroup.remove(a.mesh);
  }
  this.artistMeshes = [];
};

CharacterBuilder.prototype.spawnLineup = function (artists, bounds) {
  this._clearLineup();
  const spawnId = ++this._spawnId;

  const list = artists && artists.length ? artists : [{ name: 'Stage Crew', outfit_color_hex: '#38bdf8' }];
  const stageY = bounds.stageY ?? 1.5;
  const stageZ = bounds.stageZ ?? -10;
  const stageW = bounds.stageW ?? 14;

  list.forEach((art, i) => {
    const outfit = art.outfit_color_hex || '#38bdf8';
    const offset = list.length === 1 ? 0 : (i / (list.length - 1) - 0.5) * stageW * 0.58;

    const holder = new THREE.Group();
    holder.position.set(offset, stageY, stageZ + 0.8);
    holder.add(this._createFallback(outfit)); // tampil dulu selagi GLB dimuat
    this.lineupGroup.add(holder);

    const entry = { mesh: holder, baseY: stageY, phase: i * 1.4, mixer: null, actions: null, current: null };
    this.artistMeshes.push(entry);

    this._loadModel(art.model_url || DEFAULT_MODEL)
      .then((gltf) => {
        if (spawnId !== this._spawnId) return; // lineup sudah diganti

        const { group, model } = this._createFromGltf(gltf, outfit);
        holder.children[0].traverse((o) => o.isMesh && o.material.dispose());
        holder.clear();
        holder.add(group);

        const clips = gltf.animations;
        if (clips.length) {
          entry.mixer = new THREE.AnimationMixer(model);
          const idle = THREE.AnimationClip.findByName(clips, 'idle') || clips[0];
          const dance = THREE.AnimationClip.findByName(clips, 'dance') || idle;
          entry.actions = { idle: entry.mixer.clipAction(idle), dance: entry.mixer.clipAction(dance) };
        }
      })
      .catch((err) => console.warn('Model artis gagal dimuat, memakai karakter cadangan:', err.message));
  });
};

CharacterBuilder.prototype._placeCrowd = function (i, d, jump, sway) {
  this._dummy.position.set(d.x, jump, d.z);
  this._dummy.rotation.set(0, d.rot, sway);
  this._dummy.scale.set(d.width, d.height, d.width);
  this._dummy.updateMatrix();
  for (const mesh of Object.values(this.crowdMeshes)) mesh.setMatrixAt(i, this._dummy.matrix);
};

CharacterBuilder.prototype.spawnCrowd = function (ticketCount, bounds) {
  const count = Math.min(this.maxCrowd, Math.max(25, Math.round(Number(ticketCount || 40) * 0.65)));
  this.activeCrowdCount = count;
  this._crowdData = [];

  const arenaW = (bounds.arenaW ?? 24) * 0.82;
  const startZ = (bounds.stageZ ?? -10) + (bounds.stageD ?? 8) * 0.5 + 2.2;
  const endZ = (bounds.arenaD ?? 30) * 0.46;
  const color = new THREE.Color();
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  for (let i = 0; i < count; i++) {
    const height = 0.9 + Math.random() * 0.16;
    const d = {
      x: (Math.random() - 0.5) * arenaW,
      z: startZ + Math.random() * Math.max(4, endZ - startZ),
      height,
      width: height * (0.9 + Math.random() * 0.2),
      rot: Math.PI + (Math.random() - 0.5) * 0.5, // menghadap panggung (-Z)
      phase: Math.random() * Math.PI * 2
    };
    this._crowdData.push(d);
    this._placeCrowd(i, d, 0, 0);

    const colors = { legs: pick(PANTS), shirt: pick(SHIRT), skin: pick(SKIN), hair: pick([0x0f0a08, 0x2b1b12, 0x5a3a22]) };
    for (const [key, mesh] of Object.entries(this.crowdMeshes)) {
      mesh.setColorAt(i, color.setHex(colors[key]));
    }
  }

  for (const mesh of Object.values(this.crowdMeshes)) {
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  }
};

CharacterBuilder.prototype.update = function (elapsed) {
  const delta = Math.min(0.1, Math.max(0, elapsed - this._lastElapsed));
  this._lastElapsed = elapsed;
  const live = this.isLiveMode;

  for (const a of this.artistMeshes) {
    if (a.mixer) {
      const next = live ? a.actions.dance : a.actions.idle;
      if (next !== a.current) {
        if (a.current) a.current.fadeOut(0.3);
        next.reset().fadeIn(0.3).play();
        a.current = next;
      }
      a.mixer.update(delta);
    } else {
      a.mesh.position.y = a.baseY + Math.abs(Math.sin(elapsed * (live ? 6 : 2) + a.phase)) * (live ? 0.12 : 0.015);
    }
  }

  const amp = live ? 0.18 : 0.01;
  const speed = live ? 7.5 : 1.8;
  for (let i = 0; i < this.activeCrowdCount; i++) {
    const d = this._crowdData[i];
    const wave = Math.sin(elapsed * speed + d.phase);
    this._placeCrowd(i, d, Math.abs(wave) * amp, wave * (live ? 0.06 : 0.015));
  }
  if (this.activeCrowdCount > 0) {
    for (const mesh of Object.values(this.crowdMeshes)) mesh.instanceMatrix.needsUpdate = true;
  }
};
