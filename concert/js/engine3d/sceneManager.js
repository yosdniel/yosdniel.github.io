import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildPromoterOffice, animateOfficeStaff } from './officeBuilder.js';

export function SceneManager(containerId) {
  this.container = document.getElementById(containerId);
  this.updatables = [];
  this.clock = new THREE.Clock();
  this.isPaused = false;

  // Mode tampilan aktif: 'OFFICE' (Kantor Promotor) | 'VENUE' (Arena Konser)
  this.currentViewMode = 'OFFICE';
  this.officeGroup = null;
  this.venueGroup = null;
  this.currentTimePhase = 'PAGI';

  // Deteksi perangkat sentuh untuk memilih kualitas ringan
  this.isLowEnd = window.matchMedia('(pointer: coarse)').matches;

  const { w, h } = this._size();

  this.scene = new THREE.Scene();
  this.scene.background = new THREE.Color(0x03050c);
  this.scene.fog = new THREE.FogExp2(0x03050c, 0.01);

  this.camera = new THREE.PerspectiveCamera(45, w / h, 0.5, 1500);
  this.camera.position.set(8, 7.5, 9);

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
  this.controls.minDistance = 4;
  this.controls.maxDistance = 75;
  this.controls.target.set(0, 1.4, 0);
  // Sentuhan pengguna membatalkan transisi kamera
  this.controls.addEventListener('start', () => {
    this._camTargetPos = this._ctrlTargetPos = null;
  });

  // Pencahayaan Dinamis Siklus Waktu (Pagi - Siang - Sore - Malam)
  this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.75);
  this.scene.add(this.hemiLight);

  this.sunLight = new THREE.DirectionalLight(0xfff3d6, 1.35);
  this.sunLight.position.set(-14, 16, 10);
  this.sunLight.castShadow = true;
  this.sunLight.shadow.mapSize.set(this.isLowEnd ? 1024 : 2048, this.isLowEnd ? 1024 : 2048);
  this.sunLight.shadow.camera.near = 1;
  this.sunLight.shadow.camera.far = 60;
  this.sunLight.shadow.camera.left = -16;
  this.sunLight.shadow.camera.right = 16;
  this.sunLight.shadow.camera.top = 16;
  this.sunLight.shadow.camera.bottom = -16;
  this.sunLight.shadow.bias = -0.0005;
  this.scene.add(this.sunLight);

  // Cahaya tepi (rim light) untuk kedalaman objek
  const rim = new THREE.DirectionalLight(0x9cc4ff, 0.7);
  rim.position.set(14, 14, -18);
  this.scene.add(rim);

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

// ============================================================================
// MANAJEMEN SCENE KANTOR PROMOTOR & SWITCH VIEW (OFFICE <-> VENUE)
// ============================================================================

SceneManager.prototype.loadOfficeScene = function (officeTier = 1, officeTheme = 'modern_dark', furnitureLayout = [], hiredStaff = []) {
  if (this.officeGroup) {
    this.scene.remove(this.officeGroup);
  }

  this.officeGroup = buildPromoterOffice(officeTier, officeTheme, furnitureLayout, hiredStaff);
  this.officeGroup.visible = (this.currentViewMode === 'OFFICE');
  this.scene.add(this.officeGroup);

  if (this.currentViewMode === 'OFFICE') {
    this.bounds = null; // Kantor menggunakan cutaway view, bebas orbit dari luar
    this.controls.enablePan = true;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 26 + (officeTier * 4);
    this.setOfficeCameraPreset('office_overview', officeTier);
  }

  this.updateTimeOfDayLighting(this.currentTimePhase);
  this.refreshShadows();
};

SceneManager.prototype.setVenueGroup = function (group) {
  this.venueGroup = group;
  if (this.venueGroup) {
    this.venueGroup.visible = (this.currentViewMode === 'VENUE');
  }
};

SceneManager.prototype.setViewMode = function (mode = 'OFFICE', officeData = null) {
  this.currentViewMode = mode;

  if (mode === 'OFFICE') {
    if (this.venueGroup) this.venueGroup.visible = false;
    if (officeData) {
      this.loadOfficeScene(
        officeData.officeTier || 1,
        officeData.officeTheme || 'modern_dark',
        officeData.furnitureLayout || [],
        officeData.hiredStaff || []
      );
    } else if (this.officeGroup) {
      this.officeGroup.visible = true;
      this.bounds = null;
      this.controls.enablePan = true;
      this.controls.minDistance = 4;
      this.controls.maxDistance = 32;
      this.setOfficeCameraPreset('office_overview', 1);
    }
    this.updateTimeOfDayLighting(this.currentTimePhase);
  } else if (mode === 'VENUE') {
    if (this.officeGroup) this.officeGroup.visible = false;
    if (this.venueGroup) this.venueGroup.visible = true;
    if (this._savedVenueBounds) {
      this.fitToVenue(this._savedVenueBounds);
    }
    this.updateTimeOfDayLighting(this.currentTimePhase);
  }

  this.refreshShadows();
};

SceneManager.prototype.setOfficeCameraPreset = function (preset = 'office_overview', tier = 1) {
  const scale = 1 + (tier - 1) * 0.22;
  const presets = {
    office_overview: [[7.5 * scale, 6.8 * scale, 8.5 * scale], [0, 1.3, 0]],
    office_desk: [[-1.5 * scale, 3.2 * scale, 2.8 * scale], [-2.0 * scale, 1.1, -1.8 * scale]],
    office_staff: [[5.5 * scale, 4.2 * scale, 4.5 * scale], [1.2 * scale, 1.1, 0.5 * scale]]
  };
  const [pos, target] = presets[preset] || presets.office_overview;
  this._camTargetPos = new THREE.Vector3(...pos);
  this._ctrlTargetPos = new THREE.Vector3(...target);
};

// ============================================================================
// SIKLUS PENCAHAYAAN PAGI - SIANG - SORE - MALAM
// ============================================================================

SceneManager.prototype.updateTimeOfDayLighting = function (phase = 'PAGI') {
  this.currentTimePhase = phase;
  const isOffice = this.currentViewMode === 'OFFICE';

  const configs = {
    PAGI: {
      bg: isOffice ? 0x1e293b : 0x0f172a,
      sunColor: 0xffe4b5,
      sunIntensity: isOffice ? 1.45 : 1.1,
      sunPos: [-16, 12, 10],
      hemiIntensity: 0.85,
      interiorIntensity: 0.45
    },
    SIANG: {
      bg: isOffice ? 0x334155 : 0x111827,
      sunColor: 0xffffff,
      sunIntensity: isOffice ? 1.9 : 1.35,
      sunPos: [-10, 22, 8],
      hemiIntensity: 1.0,
      interiorIntensity: 0.25
    },
    SORE: {
      bg: isOffice ? 0x27192c : 0x160f1d,
      sunColor: 0xfb923c,
      sunIntensity: isOffice ? 1.35 : 0.95,
      sunPos: [-18, 7, 12],
      hemiIntensity: 0.65,
      interiorIntensity: 1.1
    },
    MALAM: {
      bg: 0x03050c,
      sunColor: 0x60a5fa,
      sunIntensity: isOffice ? 0.35 : 0.45,
      sunPos: [-12, 15, -10],
      hemiIntensity: 0.35,
      interiorIntensity: 1.85
    }
  };

  const cfg = configs[phase] || configs.PAGI;
  this.scene.background.setHex(cfg.bg);
  if (this.scene.fog) this.scene.fog.color.setHex(cfg.bg);

  this.sunLight.color.setHex(cfg.sunColor);
  this.sunLight.intensity = cfg.sunIntensity;
  this.sunLight.position.set(...cfg.sunPos);
  this.hemiLight.intensity = cfg.hemiIntensity;

  // Sesuaikan lampu interior ruangan kantor agar menyala hangat di sore/malam hari
  if (this.officeGroup) {
    const interiorLight = this.officeGroup.getObjectByName('OfficeInteriorLight');
    if (interiorLight) {
      interiorLight.intensity = cfg.interiorIntensity;
    }
  }

  this.refreshShadows();
};

// ============================================================================
// KAMERA & BOUNDING VENUE
// ============================================================================

// Panggil setelah buildArena agar kamera menyesuaikan ukuran venue
SceneManager.prototype.fitToVenue = function (bounds) {
  this._savedVenueBounds = bounds;
  if (this.currentViewMode !== 'VENUE') return;

  this.bounds = bounds;
  const room = bounds.room;
  this.controls.minDistance = 6;
  this.controls.maxDistance = room
    ? Math.max(room.halfW * 2, room.maxZ - room.minZ) * 0.85
    : Math.min(220, Math.max(bounds.arenaW, bounds.arenaD) * 1.8);
  this.controls.enablePan = !room;
  this.camera.far = 1500;
  this.camera.updateProjectionMatrix();
  this.setCameraPreset('overview');
};

SceneManager.prototype.setCameraPreset = function (preset) {
  if (this.currentViewMode === 'OFFICE') {
    this.setOfficeCameraPreset(preset, 1);
    return;
  }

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
  if (this.currentViewMode === 'VENUE' && this.bounds && this.bounds.room) {
    this._keepInside(this.camera.position);
    this.camera.lookAt(this.controls.target);
  }

  // Animasi karakter kru aktif di dalam Kantor Promotor
  if (this.currentViewMode === 'OFFICE' && this.officeGroup) {
    animateOfficeStaff(this.officeGroup, elapsed);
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
