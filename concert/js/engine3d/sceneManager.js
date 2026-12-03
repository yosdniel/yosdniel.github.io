import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const TIME_PHASE_PALETTES = {
  PAGI: {
    sky: 0x1e293b,
    fog: 0x1e293b,
    ambientColor: 0xcbd5e1,
    ambientIntensity: 0.95,
    dirColor: 0xfff7ed,
    dirIntensity: 1.35,
    dirPos: [28, 36, 22]
  },
  SIANG: {
    sky: 0x0f172a,
    fog: 0x0f172a,
    ambientColor: 0xe2e8f0,
    ambientIntensity: 1.05,
    dirColor: 0xffffff,
    dirIntensity: 1.5,
    dirPos: [16, 44, 18]
  },
  SORE: {
    sky: 0x27192f,
    fog: 0x27192f,
    ambientColor: 0xfdba74,
    ambientIntensity: 0.85,
    dirColor: 0xfb923c,
    dirIntensity: 1.4,
    dirPos: [-32, 22, 20]
  },
  MALAM: {
    sky: 0x090d16,
    fog: 0x090d16,
    ambientColor: 0x64748b,
    ambientIntensity: 0.72,
    dirColor: 0x93c5fd,
    dirIntensity: 0.95,
    dirPos: [-18, 28, -24]
  }
};

export class SceneManager {
  constructor(containerId) {
    this.container = typeof containerId === 'string'
      ? document.getElementById(containerId)
      : containerId;

    if (!this.container) {
      throw new Error('Container canvas 3D tidak ditemukan: ' + containerId);
    }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b101b);
    this.scene.fog = new THREE.FogExp2(0x0b101b, 0.012);

    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 350);
    this.camera.position.set(0, 5.2, 11.5);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.target.set(0, 1.5, 0);
    this.controls.maxDistance = 95;
    this.controls.minDistance = 2.0;
    this.controls.maxPolarAngle = Math.PI * 0.49;

    // Grup terpisah agar mode KANTOR dan VENUE tidak pernah saling bertumpuk
    this.officeGroup = new THREE.Group();
    this.officeGroup.name = 'StageCraftOfficeGroup';
    this.officeGroup.userData.layer = 'office';
    this.scene.add(this.officeGroup);

    this.venueGroup = new THREE.Group();
    this.venueGroup.name = 'StageCraftVenueGroup';
    this.venueGroup.userData.layer = 'venue';
    this.scene.add(this.venueGroup);

    this.viewMode = 'OFFICE';
    this.activePreset = 'overview';
    this.currentTimePhase = 'PAGI';
    this.updatables = [];
    this.clock = new THREE.Clock();
    this.venueBounds = { width: 40, depth: 36, stageZ: -10 };
    this.officeBounds = { minX: -8.5, maxX: 8.5, minZ: -7.5, maxZ: 7.5, maxY: 5.5 };

    this._setupLights();
    this._bindEvents();
    this.applyLayerVisibility('OFFICE');
    this._animate();
  }

  _setupLights() {
    this.ambientLight = new THREE.AmbientLight(0xcbd5e1, 0.95);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xfff7ed, 1.35);
    this.dirLight.position.set(14, 22, 16);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.width = 2048;
    this.dirLight.shadow.mapSize.height = 2048;
    this.dirLight.shadow.camera.near = 1;
    this.dirLight.shadow.camera.far = 110;
    const d = 28;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.scene.add(this.dirLight);

    this.officeFillLight = new THREE.PointLight(0xe2e8f0, 1.1, 24);
    this.officeFillLight.position.set(0, 4.2, 0);
    this.officeGroup.add(this.officeFillLight);
  }

  _tagObjectLayer(obj, layerName) {
    if (!obj) return;
    obj.userData.layer = layerName;
    obj.traverse((child) => {
      child.userData.layer = layerName;
    });
  }

  syncVenueChildren() {
    const venueKeywords = ['venue', 'stage', 'production', 'crowd', 'truss', 'speaker', 'pyro', 'laser', 'screen'];
    const toMove = [];

    this.scene.children.forEach((child) => {
      if (child === this.officeGroup || child === this.venueGroup || child.isLight) return;
      if (child.userData && child.userData.layer === 'venue') {
        toMove.push(child);
        return;
      }
      const lowerName = String(child.name || '').toLowerCase();
      if (venueKeywords.some((kw) => lowerName.includes(kw))) {
        this._tagObjectLayer(child, 'venue');
        toMove.push(child);
      }
    });

    toMove.forEach((obj) => {
      this.venueGroup.add(obj);
    });

    this._tagObjectLayer(this.venueGroup, 'venue');
  }

  applyLayerVisibility(mode) {
    const isOffice = mode !== 'VENUE';
    this.viewMode = isOffice ? 'OFFICE' : 'VENUE';

    this.officeGroup.visible = isOffice;
    this.venueGroup.visible = !isOffice;

    this.scene.children.forEach((child) => {
      if (child === this.officeGroup || child === this.venueGroup || child.isLight) return;
      if (child.userData && child.userData.layer === 'office') {
        child.visible = isOffice;
      } else if (child.userData && child.userData.layer === 'venue') {
        child.visible = !isOffice;
      }
    });

    if (isOffice) {
      this.scene.background = new THREE.Color(0x0b101b);
      if (this.scene.fog) {
        this.scene.fog.color.setHex(0x0b101b);
        this.scene.fog.density = 0.015;
      }
      this.controls.maxDistance = 14;
      this.controls.minDistance = 2.2;
      this._applyOfficeCameraBounds();
    } else {
      this.updateTimeOfDayLighting(this.currentTimePhase);
      if (this.scene.fog) {
        this.scene.fog.density = 0.008;
      }
      this.controls.maxDistance = 95;
      this.controls.minDistance = 3.0;
    }
  }

  _buildIndoorOfficeRoom(tier = 1, themeKey = 'modern_dark') {
    while (this.officeGroup.children.length > 0) {
      const child = this.officeGroup.children[0];
      this.officeGroup.remove(child);
    }

    const paletteMap = {
      modern_dark: { floor: 0x1e293b, wall: 0x0f172a, trim: 0x38bdf8, desk: 0x334155 },
      executive_warm: { floor: 0x292524, wall: 0x1c1917, trim: 0xf59e0b, desk: 0x44403c },
      cyber_studio: { floor: 0x17192b, wall: 0x0d0f1e, trim: 0x818cf8, desk: 0x1e223d }
    };
    const pal = paletteMap[themeKey] || paletteMap.modern_dark;
    const scaleFactor = 1 + Math.max(0, Number(tier) - 1) * 0.14;
    const roomW = 14 * scaleFactor;
    const roomD = 12 * scaleFactor;
    const wallH = 4.6;

    this.officeBounds = {
      minX: -roomW * 0.44,
      maxX: roomW * 0.44,
      minZ: -roomD * 0.44,
      maxZ: roomD * 0.44,
      maxY: wallH - 0.5
    };

    const floorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(roomW, 0.25, roomD),
      new THREE.MeshStandardMaterial({ color: pal.floor, roughness: 0.65, metalness: 0.15 })
    );
    floorMesh.position.set(0, -0.125, 0);
    floorMesh.receiveShadow = true;
    floorMesh.name = 'OfficeIndoorFloor';
    this.officeGroup.add(floorMesh);

    const wallMat = new THREE.MeshStandardMaterial({ color: pal.wall, roughness: 0.8, metalness: 0.1 });
    const trimMat = new THREE.MeshStandardMaterial({ color: pal.trim, roughness: 0.35, metalness: 0.5 });

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(roomW, wallH, 0.25), wallMat);
    backWall.position.set(0, wallH / 2, -roomD / 2);
    backWall.receiveShadow = true;
    this.officeGroup.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, wallH, roomD), wallMat);
    leftWall.position.set(-roomW / 2, wallH / 2, 0);
    leftWall.receiveShadow = true;
    this.officeGroup.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, wallH, roomD), wallMat);
    rightWall.position.set(roomW / 2, wallH / 2, 0);
    rightWall.receiveShadow = true;
    this.officeGroup.add(rightWall);

    const accentStrip = new THREE.Mesh(new THREE.BoxGeometry(roomW - 0.8, 0.08, 0.06), trimMat);
    accentStrip.position.set(0, 3.3, -roomD / 2 + 0.14);
    this.officeGroup.add(accentStrip);

    const deskGroup = new THREE.Group();
    const deskTop = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.12, 1.3),
      new THREE.MeshStandardMaterial({ color: pal.desk, roughness: 0.45, metalness: 0.3 })
    );
    deskTop.position.set(0, 0.85, -roomD * 0.22);
    deskTop.castShadow = true;
    deskTop.receiveShadow = true;
    deskGroup.add(deskTop);

    [
      [-1.4, 0.42, -0.52],
      [1.4, 0.42, -0.52],
      [-1.4, 0.42, 0.52],
      [1.4, 0.42, 0.52]
    ].forEach(([lx, ly, lz]) => {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.84, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 })
      );
      leg.position.set(lx, ly, -roomD * 0.22 + lz);
      leg.castShadow = true;
      deskGroup.add(leg);
    });

    const monitor = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.62, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x020617, emissive: pal.trim, emissiveIntensity: 0.25 })
    );
    monitor.position.set(0, 1.25, -roomD * 0.22 - 0.25);
    deskGroup.add(monitor);

    this.officeGroup.add(deskGroup);

    const interiorLight = new THREE.PointLight(0xf8fafc, 1.15, 22);
    interiorLight.position.set(0, wallH - 0.6, 0);
    this.officeGroup.add(interiorLight);

    this._tagObjectLayer(this.officeGroup, 'office');
  }

  loadOfficeScene(officeTier = 1, officeTheme = 'modern_dark') {
    this._buildIndoorOfficeRoom(officeTier, officeTheme);
    this.applyLayerVisibility(this.viewMode);
  }

  setViewMode(mode, opts = {}) {
    const nextMode = mode === 'VENUE' ? 'VENUE' : 'OFFICE';
    if (opts.officeTier || opts.officeTheme) {
      this._buildIndoorOfficeRoom(opts.officeTier || 1, opts.officeTheme || 'modern_dark');
    }
    this.applyLayerVisibility(nextMode);
    this.setCameraPreset(this.activePreset || 'overview');
  }

  _applyOfficeCameraBounds() {
    const b = this.officeBounds;
    this.camera.position.x = Math.max(b.minX + 0.8, Math.min(b.maxX - 0.8, this.camera.position.x));
    this.camera.position.z = Math.max(b.minZ + 1.2, Math.min(b.maxZ - 0.6, this.camera.position.z));
    this.camera.position.y = Math.max(1.4, Math.min(b.maxY, this.camera.position.y));
    this.controls.target.x = Math.max(b.minX + 1.0, Math.min(b.maxX - 1.0, this.controls.target.x));
    this.controls.target.z = Math.max(b.minZ + 1.0, Math.min(b.maxZ - 1.0, this.controls.target.z));
    this.controls.target.y = Math.max(0.8, Math.min(2.6, this.controls.target.y));
  }

  fitToVenue(bounds) {
    if (bounds && typeof bounds === 'object') {
      this.venueBounds = {
        width: Number(bounds.width) || 40,
        depth: Number(bounds.depth) || 36,
        stageZ: Number(bounds.stageZ) || -10
      };
    }
    if (this.viewMode === 'VENUE') {
      this.setCameraPreset(this.activePreset || 'overview');
    }
  }

  setCameraPreset(preset = 'overview') {
    this.activePreset = preset;
    if (this.viewMode === 'OFFICE') {
      if (preset === 'stage') {
        this.camera.position.set(0, 2.3, 1.8);
        this.controls.target.set(0, 1.1, -2.5);
      } else if (preset === 'crowd') {
        this.camera.position.set(3.4, 2.2, 3.6);
        this.controls.target.set(-1.0, 1.0, -1.5);
      } else {
        this.camera.position.set(0, 4.4, 7.8);
        this.controls.target.set(0, 1.2, -1.2);
      }
      this._applyOfficeCameraBounds();
      this.controls.update();
      return;
    }

    const w = this.venueBounds.width;
    const d = this.venueBounds.depth;
    const sz = this.venueBounds.stageZ;

    if (preset === 'stage') {
      this.camera.position.set(0, 7.5, sz + 14);
      this.controls.target.set(0, 3.5, sz);
    } else if (preset === 'crowd') {
      this.camera.position.set(w * 0.32, 9.5, d * 0.36);
      this.controls.target.set(0, 2.0, sz * 0.35);
    } else {
      this.camera.position.set(0, Math.max(14, d * 0.55), Math.max(20, d * 0.72));
      this.controls.target.set(0, 2.5, sz * 0.25);
    }
    this.controls.update();
  }

  updateTimeOfDayLighting(phase = 'PAGI') {
    const key = TIME_PHASE_PALETTES[phase] ? phase : 'PAGI';
    this.currentTimePhase = key;
    const pal = TIME_PHASE_PALETTES[key];

    if (this.viewMode === 'VENUE') {
      this.scene.background = new THREE.Color(pal.sky);
      if (this.scene.fog) {
        this.scene.fog.color.setHex(pal.fog);
      }
    }

    if (this.ambientLight) {
      this.ambientLight.color.setHex(pal.ambientColor);
      this.ambientLight.intensity = pal.ambientIntensity;
    }
    if (this.dirLight) {
      this.dirLight.color.setHex(pal.dirColor);
      this.dirLight.intensity = pal.dirIntensity;
      this.dirLight.position.set(pal.dirPos[0], pal.dirPos[1], pal.dirPos[2]);
    }
  }

  registerUpdatable(fn) {
    if (typeof fn === 'function') {
      this.updatables.push(fn);
    }
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      if (!this.container) return;
      const w = Math.max(1, this.container.clientWidth || window.innerWidth);
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(0.1, this.clock.getDelta());
    const elapsed = this.clock.getElapsedTime();

    for (let i = 0; i < this.updatables.length; i++) {
      this.updatables[i](elapsed, dt);
    }

    if (this.viewMode === 'OFFICE') {
      this._applyOfficeCameraBounds();
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
