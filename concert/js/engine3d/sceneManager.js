import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function SceneManager(containerId) {
  this.container = document.getElementById(containerId);
  this.updatables = [];
  this.clock = new THREE.Clock();
  this.isPaused = false;
  this.viewMode = 'OFFICE';
  this.currentTimePhase = 'PAGI';

  // Deteksi perangkat sentuh untuk memilih kualitas ringan
  this.isLowEnd = window.matchMedia('(pointer: coarse)').matches;

  const { w, h } = this._size();

  this.scene = new THREE.Scene();
  this.scene.background = new THREE.Color(0x03050c);
  this.scene.fog = new THREE.FogExp2(0x03050c, 0.01);

  // Grup utama pemisah layer Kantor dan Venue
  this.officeGroup = new THREE.Group();
  this.officeGroup.name = 'StageCraftOfficeLayerGroup';
  this.scene.add(this.officeGroup);

  this.venueGroup = new THREE.Group();
  this.venueGroup.name = 'StageCraftVenueLayerGroup';
  this.scene.add(this.venueGroup);

  this.camera = new THREE.PerspectiveCamera(45, w / h, 0.5, 1500);
  this.camera.position.set(0, 14, 28);

  // Dengan bloom, antialias ditangani oleh render target composer
  this.renderer = new THREE.WebGLRenderer({
    antialias: this.isLowEnd, powerPreference: 'high-performance', stencil: false
  });
  this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.isLowEnd ? 1.25 : 1.5);
  this.renderer.setPixelRatio(this.pixelRatio);
  this.renderer.setSize(w, h);
  this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  this.renderer.toneMappingExposure = 1.0;
  this.renderer.shadowMap.enabled = true;
  this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  this.renderer.shadowMap.autoUpdate = false;
  this.renderer.shadowMap.needsUpdate = true;
  this._shadowTimer = 0;

  if (this.container) {
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);
  } else {
    document.body.appendChild(this.renderer.domElement);
  }

  // Pantulan lingkungan tanpa file HDRI: membuat logam dan kulit tampak nyata
  const pmrem = new THREE.PMREMGenerator(this.renderer);
  const room = new RoomEnvironment();
  this.scene.environment = pmrem.fromScene(room, 0.04).texture;
  this.scene.environmentIntensity = 0.3;
  room.dispose();
  pmrem.dispose();

  this.controls = new OrbitControls(this.camera, this.renderer.domElement);
  this.controls.enableDamping = true;
  this.controls.dampingFactor = 0.06;
  this.controls.maxPolarAngle = Math.PI * 0.485;
  this.controls.minDistance = 6;
  this.controls.maxDistance = 75;
  this.controls.target.set(0, 2.5, -6);
  // Sentuhan pengguna membatalkan transisi kamera
  this.controls.addEventListener('start', () => {
    this._camTargetPos = this._ctrlTargetPos = null;
  });

  // Bayangan dan lampu utama sudah diatur VenueBuilder; ini hanya cahaya tepi
  this.rimLight = new THREE.DirectionalLight(0x9cc4ff, 0.8);
  this.rimLight.position.set(-14, 18, -22);
  this.scene.add(this.rimLight);

  this.composer = null;
  if (!this.isLowEnd) {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.setPixelRatio(this.pixelRatio);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // kekuatan, radius, ambang
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 0.55, 0.4, 0.9));
    this.composer.addPass(new OutputPass());
    this.composer.setSize(w, h);
  }

  this._camTargetPos = null;
  this._ctrlTargetPos = null;

  window.addEventListener('resize', () => this._onResize());
  document.addEventListener('visibilitychange', () => {
    this.isPaused = document.hidden;
    if (!this.isPaused) this.clock.getDelta();
  });

  this._animate = this._animate.bind(this);
  this._animate();
}

SceneManager.prototype._size = function () {
  const w = (this.container && this.container.clientWidth) || window.innerWidth;
  const h = (this.container && this.container.clientHeight) || window.innerHeight;
  return { w, h: Math.max(1, h) };
};

SceneManager.prototype._onResize = function () {
  const { w, h } = this._size();
  this.camera.aspect = w / h;
  this.camera.updateProjectionMatrix();
  this.renderer.setSize(w, h);
  if (this.composer) this.composer.setSize(w, h);
};

SceneManager.prototype.registerUpdatable = function (fn) {
  if (typeof fn === 'function') this.updatables.push(fn);
};

SceneManager.prototype.refreshShadows = function () {
  this.renderer.shadowMap.needsUpdate = true;
};

SceneManager.prototype._clearOfficeGroup = function () {
  if (!this.officeGroup) return;
  while (this.officeGroup.children.length > 0) {
    const child = this.officeGroup.children[0];
    this.officeGroup.remove(child);
  }
};

// Membangun tampilan kantor 3D di dalam officeGroup
SceneManager.prototype.loadOfficeScene = function (officeTier = 1, officeTheme = 'modern_dark', furnitureLayout = [], hiredStaff = []) {
  this._clearOfficeGroup();

  const tier = Math.max(1, Number(officeTier) || 1);
  const w = 14 + tier * 3.5;
  const d = 12 + tier * 3;
  const wallH = 4.2 + tier * 0.4;

  const themePalettes = {
    modern_dark: { floor: 0x1e293b, wall: 0x0f172a, accent: 0x38bdf8 },
    warm_wood:   { floor: 0x3b281d, wall: 0x261912, accent: 0xf59e0b },
    cyber_neon:  { floor: 0x131126, wall: 0x090814, accent: 0xa855f7 }
  };
  const pal = themePalettes[officeTheme] || themePalettes.modern_dark;

  const floorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.3, d),
    new THREE.MeshStandardMaterial({ color: pal.floor, roughness: 0.75, metalness: 0.15 })
  );
  floorMesh.position.set(0, -0.15, 0);
  floorMesh.receiveShadow = true;
  floorMesh.userData.layer = 'office';
  this.officeGroup.add(floorMesh);

  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(w, wallH, 0.35),
    new THREE.MeshStandardMaterial({ color: pal.wall, roughness: 0.8, metalness: 0.1 })
  );
  backWall.position.set(0, wallH / 2, -d / 2);
  backWall.receiveShadow = true;
  backWall.userData.layer = 'office';
  this.officeGroup.add(backWall);

  const sideMat = new THREE.MeshStandardMaterial({ color: pal.wall, roughness: 0.8, metalness: 0.1 });
  [-w / 2, w / 2].forEach((sx) => {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, wallH, d), sideMat);
    sideWall.position.set(sx, wallH / 2, 0);
    sideWall.receiveShadow = true;
    sideWall.userData.layer = 'office';
    this.officeGroup.add(sideWall);
  });

  // Meja utama & aksen kantor
  const desk = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.8, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.3 })
  );
  desk.position.set(0, 0.4, -d * 0.22);
  desk.castShadow = true;
  desk.receiveShadow = true;
  desk.userData.layer = 'office';
  this.officeGroup.add(desk);

  const accentBar = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.08, 0.1),
    new THREE.MeshStandardMaterial({ color: pal.accent, emissive: pal.accent, emissiveIntensity: 1.4 })
  );
  accentBar.position.set(0, 0.82, -d * 0.22 + 0.68);
  accentBar.userData.layer = 'office';
  this.officeGroup.add(accentBar);

  // Furnitur & kru kantor
  (furnitureLayout || []).forEach((item, idx) => {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.9, 1.0),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 })
    );
    box.position.set(-w * 0.32 + (idx % 4) * 1.8, 0.45, -d * 0.1 + Math.floor(idx / 4) * 1.8);
    box.castShadow = true;
    box.userData.layer = 'office';
    this.officeGroup.add(box);
  });

  (hiredStaff || []).forEach((st, idx) => {
    const staffMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.25, 1.45, 10),
      new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.65 })
    );
    staffMesh.position.set(w * 0.25 - (idx % 3) * 1.4, 0.725, d * 0.15);
    staffMesh.castShadow = true;
    staffMesh.userData.layer = 'office';
    this.officeGroup.add(staffMesh);
  });

  this.officeGroup.traverse((child) => {
    child.userData.layer = 'office';
  });
};

// Memastikan seluruh objek ber-layer 'venue' berada di dalam venueGroup
SceneManager.prototype.syncVenueChildren = function () {
  if (!this.venueGroup) return;
  const toMove = [];
  this.scene.traverse((obj) => {
    if (obj === this.venueGroup || obj === this.officeGroup || obj === this.scene) return;
    if (obj.userData && obj.userData.layer === 'venue' && obj.parent !== this.venueGroup) {
      // Lewati objek yang sudah berada di dalam sub-hierarchy venueGroup
      let p = obj.parent;
      let insideVenue = false;
      while (p) {
        if (p === this.venueGroup) {
          insideVenue = true;
          break;
        }
        p = p.parent;
      }
      if (!insideVenue) toMove.push(obj);
    }
  });
  toMove.forEach((obj) => this.venueGroup.add(obj));
  this.venueGroup.traverse((child) => {
    child.userData.layer = 'venue';
  });
};

SceneManager.prototype.applyLayerVisibility = function (mode) {
  const target = mode === 'VENUE' ? 'VENUE' : 'OFFICE';
  this.viewMode = target;
  if (this.venueGroup) {
    this.venueGroup.visible = target === 'VENUE';
  }
  if (this.officeGroup) {
    this.officeGroup.visible = target === 'OFFICE';
  }
  this.refreshShadows();
};

SceneManager.prototype.setViewMode = function (mode, officeOpts) {
  const target = mode === 'VENUE' ? 'VENUE' : 'OFFICE';
  this.viewMode = target;
  if (target === 'OFFICE' && officeOpts && (!this.officeGroup || this.officeGroup.children.length === 0)) {
    this.loadOfficeScene(
      officeOpts.officeTier,
      officeOpts.officeTheme,
      officeOpts.furnitureLayout,
      officeOpts.hiredStaff
    );
  }
  this.applyLayerVisibility(target);
  this.setCameraPreset('overview');
};

SceneManager.prototype.updateTimeOfDayLighting = function (phase) {
  this.currentTimePhase = phase || 'PAGI';
  if (!this.rimLight) return;

  const configs = {
    PAGI:  { color: 0xfde68a, intensity: 1.0 },
    SIANG: { color: 0xe0f2fe, intensity: 1.25 },
    SORE:  { color: 0xfdba74, intensity: 0.95 },
    MALAM: { color: 0x818cf8, intensity: 0.65 }
  };
  const cfg = configs[this.currentTimePhase] || configs.PAGI;
  this.rimLight.color.setHex(cfg.color);
  this.rimLight.intensity = cfg.intensity;
};

// Panggil setelah buildArena agar kamera menyesuaikan ukuran venue
SceneManager.prototype.fitToVenue = function (bounds) {
  this.bounds = bounds;
  const room = bounds.room;
  this.controls.maxDistance = room
    ? Math.max(room.halfW * 2, room.maxZ - room.minZ) * 0.85
    : Math.min(220, Math.max(bounds.arenaW, bounds.arenaD) * 1.8);
  this.controls.enablePan = !room;
  this.camera.far = 1500;
  this.camera.updateProjectionMatrix();
  this.setCameraPreset('overview');
};

SceneManager.prototype.setCameraPreset = function (preset) {
  const b = this.bounds || { arenaW: 24, arenaD: 30, stageZ: -8.4, stageD: 8, stageY: 1.55, stageW: 16 };
  const front = b.stageZ + b.stageD / 2;
  const look = [0, b.stageY + 1.5, b.stageZ];
  const presets = {
    stage: [[0, b.stageY + 3, front + b.stageW * 0.55], look],
    crowd: [[b.arenaW * 0.35, 7, b.arenaD * 0.38], look],
    overview: [[0, b.arenaD * 0.42, b.arenaD * 0.75], [0, 2.5, b.stageZ * 0.5]]
  };
  const [pos, target] = presets[preset] || presets.overview;
  this._camTargetPos = this._keepInside(new THREE.Vector3(...pos));
  this._ctrlTargetPos = new THREE.Vector3(...target);
};

// Menahan kamera tetap di dalam ruangan pada venue indoor
SceneManager.prototype._keepInside = function (v) {
  const room = this.bounds && this.bounds.room;
  if (!room) return v;
  const pad = 1;
  v.x = THREE.MathUtils.clamp(v.x, -room.halfW + pad, room.halfW - pad);
  v.y = THREE.MathUtils.clamp(v.y, 1, room.height - pad);
  v.z = THREE.MathUtils.clamp(v.z, room.minZ + pad, room.maxZ - pad);
  return v;
};

SceneManager.prototype._animate = function () {
  requestAnimationFrame(this._animate);
  if (this.isPaused) return;

  const dt = Math.min(this.clock.getDelta(), 0.05);
  const elapsed = this.clock.elapsedTime;

  if (this._camTargetPos) {
    const k = 1 - Math.exp(-5 * dt); // sama cepat di 30 maupun 120 FPS
    this.camera.position.lerp(this._camTargetPos, k);
    this.controls.target.lerp(this._ctrlTargetPos, k);
    if (this.camera.position.distanceTo(this._camTargetPos) < 0.15) {
      this._camTargetPos = this._ctrlTargetPos = null;
    }
  }

  this.controls.update();
  if (this.bounds && this.bounds.room) {
    this._keepInside(this.camera.position);
    this.camera.lookAt(this.controls.target);
  }
  for (const update of this.updatables) update(elapsed, dt);

  // Bayangan diperbarui berkala agar karakter yang bergerak atau baru dimuat ikut
  this._shadowTimer += dt;
  if (this._shadowTimer >= (this.isLowEnd ? 0.2 : 0.066)) {
    this._shadowTimer = 0;
    this.renderer.shadowMap.needsUpdate = true;
  }

  if (this.composer) this.composer.render();
  else this.renderer.render(this.scene, this.camera);
};
