import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildPromoterOffice, animateOfficeStaff } from './officeBuilder.js?v=3';

export function SceneManager(containerId) {
  this.container = document.getElementById(containerId);
  this.updatables = [];
  this.clock = new THREE.Clock();
  this.isPaused = false;

  this.currentViewMode = 'OFFICE';
  this.officeGroup = null;
  this.venueGroup = new THREE.Group();
  this.venueGroup.name = 'VenueWorldRoot';
  this.venueGroup.visible = false;
  this.currentTimePhase = 'PAGI';
  this._savedVenueBounds = null;

  this.isLowEnd = window.matchMedia('(pointer: coarse)').matches;
  const { w, h } = this._size();

  this.scene = new THREE.Scene();
  this.scene.background = new THREE.Color(0x1e293b);
  this.scene.fog = new THREE.FogExp2(0x1e293b, 0.006);
  this.scene.add(this.venueGroup);

  this.camera = new THREE.PerspectiveCamera(48, w / h, 0.25, 1500);
  this.camera.position.set(2.4, 2.35, 2.5);

  this.renderer = new THREE.WebGLRenderer({
    antialias: this.isLowEnd,
    powerPreference: 'high-performance',
    stencil: false
  });
  this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.isLowEnd ? 1.25 : 1.5);
  this.renderer.setPixelRatio(this.pixelRatio);
  this.renderer.setSize(w, h);
  this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  this.renderer.toneMappingExposure = 1.05;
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

  const pmrem = new THREE.PMREMGenerator(this.renderer);
  const room = new RoomEnvironment();
  this.scene.environment = pmrem.fromScene(room, 0.04).texture;
  this.scene.environmentIntensity = 0.28;
  room.dispose();
  pmrem.dispose();

  this.controls = new OrbitControls(this.camera, this.renderer.domElement);
  this.controls.enableDamping = true;
  this.controls.dampingFactor = 0.07;
  this.controls.maxPolarAngle = Math.PI * 0.49;
  this.controls.minDistance = 1.2;
  this.controls.maxDistance = 6.5;
  this.controls.target.set(0, 1.35, 0);
  this.controls.addEventListener('start', () => {
    this._camTargetPos = null;
    this._ctrlTargetPos = null;
  });

  this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.85);
  this.scene.add(this.hemiLight);

  this.sunLight = new THREE.DirectionalLight(0xffe4b5, 1.35);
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

  this.composer = null;
  if (!this.isLowEnd) {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.setPixelRatio(this.pixelRatio);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 0.45, 0.4, 0.92));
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

SceneManager.prototype.syncVenueChildren = function () {
  const protectedNames = new Set(['PromoterOfficeRoot', 'VenueWorldRoot']);
  const toMove = [];
  this.scene.children.forEach((obj) => {
    if (!obj.isLight && !protectedNames.has(obj.name)) {
      toMove.push(obj);
    }
  });
  toMove.forEach((obj) => {
    this.venueGroup.add(obj);
  });
  this.venueGroup.visible = this.currentViewMode === 'VENUE';
};

SceneManager.prototype.loadOfficeScene = function (officeTier = 1, officeTheme = 'modern_dark', furnitureLayout = [], hiredStaff = []) {
  if (this.officeGroup) {
    this.scene.remove(this.officeGroup);
  }

  this.officeGroup = buildPromoterOffice(officeTier, officeTheme, furnitureLayout, hiredStaff);
  this.officeGroup.visible = this.currentViewMode === 'OFFICE';
  this.scene.add(this.officeGroup);

  if (this.currentViewMode === 'OFFICE') {
    this._applyOfficeCameraBounds();
  }

  this.updateTimeOfDayLighting(this.currentTimePhase);
  this.refreshShadows();
};

SceneManager.prototype._applyOfficeCameraBounds = function () {
  if (!this.officeGroup || !this.officeGroup.userData.roomBounds) return;
  const rb = this.officeGroup.userData.roomBounds;
  this.bounds = rb;
  this.controls.enablePan = false;
  this.controls.minDistance = 1.2;
  this.controls.maxDistance = Math.min(rb.room.halfW * 1.45, rb.room.maxZ * 1.45);
  this.controls.target.set(...rb.center);
  this.camera.position.copy(this._keepInside(new THREE.Vector3(...rb.defaultCam)));
  this.controls.update();
};

SceneManager.prototype.setViewMode = function (mode = 'OFFICE', officeData = null) {
  this.currentViewMode = mode;
  this.syncVenueChildren();

  if (mode === 'OFFICE') {
    this.venueGroup.visible = false;
    if (officeData) {
      this.loadOfficeScene(
        officeData.officeTier || 1,
        officeData.officeTheme || 'modern_dark',
        officeData.furnitureLayout || [],
        officeData.hiredStaff || []
      );
    } else if (this.officeGroup) {
      this.officeGroup.visible = true;
      this._applyOfficeCameraBounds();
    }
  } else if (mode === 'VENUE') {
    if (this.officeGroup) this.officeGroup.visible = false;
    this.venueGroup.visible = true;
    if (this._savedVenueBounds) {
      this.fitToVenue(this._savedVenueBounds);
    }
  }

  this.updateTimeOfDayLighting(this.currentTimePhase);
  this.refreshShadows();
};

SceneManager.prototype.setOfficeCameraPreset = function (preset = 'overview') {
  if (!this.officeGroup || !this.officeGroup.userData.roomBounds) return;
  const rb = this.officeGroup.userData.roomBounds;
  const w = rb.room.halfW;
  const d = rb.room.maxZ;
  const presets = {
    overview: [[w * 0.65, 2.35, d * 0.72], [0, 1.35, 0]],
    stage: [[-w * 0.15, 1.75, -d * 0.1], [-w * 0.45, 1.15, -d * 0.55]],
    crowd: [[w * 0.65, 1.9, d * 0.55], [w * 0.25, 1.15, 0]]
  };
  const [pos, target] = presets[preset] || presets.overview;
  this._camTargetPos = this._keepInside(new THREE.Vector3(...pos));
  this._ctrlTargetPos = new THREE.Vector3(...target);
};

SceneManager.prototype.updateTimeOfDayLighting = function (phase = 'PAGI') {
  this.currentTimePhase = phase;
  const isOffice = this.currentViewMode === 'OFFICE';

  const configs = {
    PAGI: {
      bg: isOffice ? 0x1e293b : 0x0f172a,
      windowSky: 0xbae6fd,
      sunColor: 0xffe4b5,
      sunIntensity: isOffice ? 1.25 : 1.15,
      sunPos: [-16, 12, 10],
      hemiIntensity: 0.85,
      interiorIntensity: 0.75
    },
    SIANG: {
      bg: isOffice ? 0x334155 : 0x1e293b,
      windowSky: 0x38bdf8,
      sunColor: 0xffffff,
      sunIntensity: isOffice ? 1.65 : 1.45,
      sunPos: [-10, 22, 8],
      hemiIntensity: 1.0,
      interiorIntensity: 0.45
    },
    SORE: {
      bg: isOffice ? 0x2a1829 : 0x1c1224,
      windowSky: 0xfb923c,
      sunColor: 0xf97316,
      sunIntensity: isOffice ? 1.35 : 1.05,
      sunPos: [-18, 6, 12],
      hemiIntensity: 0.65,
      interiorIntensity: 1.35
    },
    MALAM: {
      bg: 0x03050c,
      windowSky: 0x090d16,
      sunColor: 0x60a5fa,
      sunIntensity: isOffice ? 0.2 : 0.45,
      sunPos: [-12, 15, -10],
      hemiIntensity: 0.3,
      interiorIntensity: 2.1
    }
  };

  const cfg = configs[phase] || configs.PAGI;
  this.scene.background.setHex(cfg.bg);
  if (this.scene.fog) this.scene.fog.color.setHex(cfg.bg);

  this.sunLight.color.setHex(cfg.sunColor);
  this.sunLight.intensity = cfg.sunIntensity;
  this.sunLight.position.set(...cfg.sunPos);
  this.hemiLight.intensity = cfg.hemiIntensity;

  if (this.officeGroup) {
    const interiorLight = this.officeGroup.getObjectByName('OfficeInteriorLight');
    if (interiorLight) interiorLight.intensity = cfg.interiorIntensity;

    const windowSky = this.officeGroup.getObjectByName('OfficeWindowSky');
    if (windowSky && windowSky.material) windowSky.material.color.setHex(cfg.windowSky);
  }

  this.refreshShadows();
};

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
    this.setOfficeCameraPreset(preset);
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

SceneManager.prototype._keepInside = function (v) {
  const room = this.bounds && this.bounds.room;
  if (!room) return v;
  const pad = this.currentViewMode === 'OFFICE' ? 0.35 : 1.0;
  v.x = THREE.MathUtils.clamp(v.x, -room.halfW + pad, room.halfW - pad);
  v.y = THREE.MathUtils.clamp(v.y, 0.75, room.height - pad);
  v.z = THREE.MathUtils.clamp(v.z, room.minZ + pad, room.maxZ - pad);
  return v;
};

SceneManager.prototype._animate = function () {
  requestAnimationFrame(this._animate);
  if (this.isPaused) return;

  const dt = Math.min(this.clock.getDelta(), 0.05);
  const elapsed = this.clock.elapsedTime;

  if (this._camTargetPos) {
    const k = 1 - Math.exp(-5 * dt);
    this.camera.position.lerp(this._camTargetPos, k);
    this.controls.target.lerp(this._ctrlTargetPos, k);
    if (this.camera.position.distanceTo(this._camTargetPos) < 0.08) {
      this._camTargetPos = null;
      this._ctrlTargetPos = null;
    }
  }

  this.controls.update();
  if (this.bounds && this.bounds.room) {
    this._keepInside(this.camera.position);
    this._keepInside(this.controls.target);
    this.camera.lookAt(this.controls.target);
  }

  if (this.currentViewMode === 'OFFICE' && this.officeGroup) {
    animateOfficeStaff(this.officeGroup, elapsed);
  }

  for (const update of this.updatables) update(elapsed, dt);

  this._shadowTimer += dt;
  if (this._shadowTimer >= (this.isLowEnd ? 0.2 : 0.066)) {
    this._shadowTimer = 0;
    this.renderer.shadowMap.needsUpdate = true;
  }

  if (this.composer) this.composer.render();
  else this.renderer.render(this.scene, this.camera);
};
