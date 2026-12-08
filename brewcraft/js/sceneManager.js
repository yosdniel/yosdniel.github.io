// Renderer, cahaya, langit, siklus hari, cuaca, kamera, dan pembersihan resource Three.js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const C = (h) => new THREE.Color(h);
// jam: [langitAtas, langitBawah, matahari, intensitasMatahari, hemiLangit, hemiTanah, hemi, bloom, lampu, kabut]
const KEYS = [
  [4, 0x050814, 0x141b34, 0x6a82c8, 0.45, 0x1c2548, 0x0a0a12, 0.4, 0.55, 1, 0x0b1020],
  [6, 0x2a3a6b, 0xf2a37a, 0xffb078, 0.9, 0x6b7fb5, 0x3b2f2a, 0.5, 0.45, 0.8, 0xc9a28a],
  [8, 0x4d8fd6, 0xcfe6f5, 0xfff1d6, 2.2, 0xbcd8f4, 0x6b5d4c, 0.7, 0.3, 0.35, 0xcfe0ea],
  [12, 0x2f7fd8, 0xd7ecfa, 0xffffff, 2.8, 0xd0e6fb, 0x7a6b58, 0.8, 0.22, 0.2, 0xdbe9f2],
  [16, 0x4a86c8, 0xf1dcc0, 0xffe6bf, 2.3, 0xcfe0f2, 0x6b5a48, 0.75, 0.3, 0.3, 0xe8d9c4],
  [17.8, 0x5b6aa8, 0xff9e5e, 0xff9a52, 1.8, 0xa5b0d8, 0x5a3b2a, 0.6, 0.5, 0.65, 0xe8a878],
  [19, 0x1d2550, 0xc45a6a, 0xff6f5a, 0.7, 0x35407a, 0x1c1a22, 0.45, 0.6, 0.9, 0x5b3b4f],
  [20.5, 0x050814, 0x141b34, 0x6a82c8, 0.45, 0x1c2548, 0x0a0a12, 0.4, 0.55, 1, 0x0b1020],
  [28, 0x050814, 0x141b34, 0x6a82c8, 0.45, 0x1c2548, 0x0a0a12, 0.4, 0.55, 1, 0x0b1020]
];

export class SceneManager {
  constructor(container) {
    this.container = container;
    this.updatables = [];
    this.disposables = [];
    this.practical = [];
    this.glows = [];
    this.timeScale = 1;
    this.tween = null;
    this.tour = { on: false, t: 0, i: 0 };
    this.presets = {};
    this.dim = { W: 12, D: 9 };
    this.hour = 8;
    this.weather = 'CERAH';
    this.cur = { top: C(0x4d8fd6), bottom: C(0xcfe6f5), sun: C(0xfff1d6), sunI: 2, hemiS: C(0xbcd8f4), hemiG: C(0x6b5d4c), hemiI: 0.7, bloom: 0.3, lamps: 0.35, fog: C(0xcfe0ea), fogD: 0.006, dark: 0 };
    this.rainOn = false;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(46, 1, 0.1, 400);
    this.camera.position.set(10, 9, 14);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = 1.5;
    this.controls.minDistance = 2.5;
    this.controls.maxDistance = 32;
    this.controls.target.set(0, 0.8, 0);
    this.controls.addEventListener('start', () => { this.tween = null; this.tour.on = false; this.onTourChange && this.onTourChange(false); });

    const pm = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.envTex = pm.fromScene(room, 0.04).texture;
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.35;
    pm.dispose();
    room.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.7);
    this.sun = new THREE.DirectionalLight(0xffffff, 2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1536, 1536);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.scene.fog = new THREE.FogExp2(0xcfe0ea, 0.006);

    this._buildSky();
    this._buildRain();

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.6, 0.85);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.clock = new THREE.Clock();
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    this.resize();
  }

  _track(...items) { this.disposables.push(...items); return items[0]; }

  _buildSky() {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: C(0x4d8fd6) }, bottom: { value: C(0xcfe6f5) } },
      vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);}',
      fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying float h; void main(){ float k = smoothstep(-0.05, 0.75, h); gl_FragColor = vec4(mix(bottom, top, k), 1.0);}'
    });
    const geo = new THREE.SphereGeometry(180, 24, 16);
    this.sky = new THREE.Mesh(geo, this.skyMat);
    this.sky.renderOrder = -10;
    this.scene.add(this.sky);
    this._track(geo, this.skyMat);

    const sg = new THREE.BufferGeometry();
    const pts = [];
    for (let i = 0; i < 420; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(0.15 + Math.random() * 0.85);
      pts.push(Math.sin(ph) * Math.cos(th) * 170, Math.cos(ph) * 170, Math.sin(ph) * Math.sin(th) * 170);
    }
    sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
    this.stars = new THREE.Points(sg, this.starMat);
    this.scene.add(this.stars);
    this._track(sg, this.starMat);

    const disc = (color, r) => {
      const g = new THREE.SphereGeometry(r, 16, 12);
      const m = new THREE.MeshBasicMaterial({ color, fog: false, transparent: true });
      const mesh = new THREE.Mesh(g, m);
      this.scene.add(mesh);
      this._track(g, m);
      return mesh;
    };
    this.sunDisc = disc(0xfff0c8, 5);
    this.moonDisc = disc(0xdfe8ff, 3.2);

    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grd.addColorStop(0, 'rgba(255,255,255,0.95)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this._track(tex);
    this.clouds = [];
    this.cloudMat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.5, depthWrite: false, fog: false });
    this._track(this.cloudMat);
    for (let i = 0; i < 14; i++) {
      const s = new THREE.Sprite(this.cloudMat);
      const a = Math.random() * Math.PI * 2;
      const r = 70 + Math.random() * 60;
      s.position.set(Math.cos(a) * r, 28 + Math.random() * 30, Math.sin(a) * r);
      s.scale.set(50 + Math.random() * 40, 16 + Math.random() * 10, 1);
      s.userData.speed = 0.4 + Math.random() * 0.6;
      this.scene.add(s);
      this.clouds.push(s);
    }
  }

  _buildRain() {
    const n = 1400;
    const pos = new Float32Array(n * 6);
    this.rainSeed = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      this.rainSeed[i * 3] = (Math.random() - 0.5) * 70;
      this.rainSeed[i * 3 + 1] = Math.random() * 14;
      this.rainSeed[i * 3 + 2] = Math.random() * 34;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rainMat = new THREE.LineBasicMaterial({ color: 0xbcd0e6, transparent: true, opacity: 0.4, fog: false, depthWrite: false });
    this.rain = new THREE.LineSegments(geo, this.rainMat);
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.scene.add(this.rain);
    this._track(geo, this.rainMat);
  }

  setDims(W, D) {
    this.dim = { W, D };
    const d = this.sun.shadow.camera;
    const r = Math.max(W, D) * 0.9;
    d.left = -r; d.right = r; d.top = r; d.bottom = -r; d.near = 1; d.far = 160;
    d.updateProjectionMatrix();
    this.presets = {
      overview: { pos: [W * 0.55, W * 0.66, D * 1.3], look: [0, 0.6, -D * 0.02] },
      bar: { pos: [-W * 0.12, 3.4, -D / 2 + 7.2], look: [-W / 2 + 4.6, 1.1, -D / 2 + 1.4] },
      dining: { pos: [W * 0.1, 5.2, D * 0.62], look: [-W * 0.08, 0.7, D * 0.16] },
      roastery: { pos: [W * 0.1, 3.8, -D / 2 + 7.2], look: [W / 2 - 2.4, 1, -D / 2 + 1.8] },
      street: { pos: [-W * 0.18, 1.7, -D * 0.12], look: [W * 0.06, 1.7, D / 2 + 8] }
    };
    this.controls.maxDistance = Math.max(W, D) * 2.3;
  }

  goTo(name, instant = false) {
    const p = this.presets[name];
    if (!p) return;
    const pos = new THREE.Vector3(...p.pos);
    const look = new THREE.Vector3(...p.look);
    if (instant) { this.camera.position.copy(pos); this.controls.target.copy(look); this.tween = null; }
    else this.tween = { pos, look };
    this.currentPreset = name;
  }

  setTour(on) {
    this.tour.on = on;
    this.tour.t = 0;
    if (on) this.goTo('overview');
  }

  registerUpdatable(fn) { this.updatables.push(fn); }

  addPractical(light, base) { this.practical.push({ light, base }); }
  addGlow(mat, base) { this.glows.push({ mat, base }); }
  resetLights() { this.practical = []; this.glows = []; }

  setTime(hour, weather) {
    this.hour = hour;
    this.weather = weather;
  }

  _targets() {
    let h = this.hour;
    if (h < 4) h += 24;
    let i = 0;
    while (i < KEYS.length - 2 && h >= KEYS[i + 1][0]) i++;
    const a = KEYS[i];
    const b = KEYS[i + 1];
    const k = THREE.MathUtils.clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
    const mix = (x, y) => C(x).lerp(C(y), k);
    const num = (x, y) => x + (y - x) * k;
    const t = {
      top: mix(a[1], b[1]), bottom: mix(a[2], b[2]), sun: mix(a[3], b[3]), sunI: num(a[4], b[4]), hemiS: mix(a[5], b[5]), hemiG: mix(a[6], b[6]),
      hemiI: num(a[7], b[7]), bloom: num(a[8], b[8]), lamps: num(a[9], b[9]), fog: mix(a[10], b[10]), fogD: 0.006
    };
    t.dark = THREE.MathUtils.clamp((0.6 - t.sunI / 3) * 1.4, 0, 1);
    const w = this.weather;
    if (w === 'MENDUNG') {
      const g = C(0x8e99a6);
      for (const key of ['top', 'bottom', 'fog']) t[key].lerp(g, 0.5);
      t.sunI *= 0.5; t.lamps = Math.min(1.1, t.lamps + 0.15); t.fogD = 0.009;
    } else if (w === 'HUJAN') {
      const g = C(0x586270);
      for (const key of ['top', 'bottom', 'fog']) t[key].lerp(g, 0.72);
      t.sunI *= 0.25; t.hemiI *= 0.85; t.lamps = Math.min(1.25, t.lamps + 0.4); t.fogD = 0.016; t.bloom += 0.1;
    }
    return t;
  }

  _applyAtmosphere(dt, snap) {
    const t = this._targets();
    const k = snap ? 1 : 1 - Math.exp(-dt * 1.6);
    const c = this.cur;
    for (const key of ['top', 'bottom', 'sun', 'hemiS', 'hemiG', 'fog']) c[key].lerp(t[key], k);
    for (const key of ['sunI', 'hemiI', 'bloom', 'lamps', 'fogD', 'dark']) c[key] += (t[key] - c[key]) * k;

    this.skyMat.uniforms.top.value.copy(c.top);
    this.skyMat.uniforms.bottom.value.copy(c.bottom);
    this.scene.fog.color.copy(c.fog);
    this.scene.fog.density = c.fogD;
    this.hemi.color.copy(c.hemiS);
    this.hemi.groundColor.copy(c.hemiG);
    this.hemi.intensity = c.hemiI;
    this.sun.color.copy(c.sun);
    this.sun.intensity = c.sunI;
    this.bloom.strength = c.bloom * 0.9;
    this.renderer.toneMappingExposure = 0.95 + c.dark * 0.15;
    this.scene.environmentIntensity = 0.15 + (1 - c.dark) * 0.28;

    let h = this.hour;
    const day = h >= 6 && h <= 19;
    const a = THREE.MathUtils.clamp((h - 6) / 13, 0, 1) * Math.PI;
    const na = ((h >= 19 ? h - 19 : h + 5) / 11) * Math.PI;
    const ang = day ? a : na;
    const pos = new THREE.Vector3(Math.cos(ang) * 60, Math.sin(ang) * 55 + 6, 24);
    this.sun.position.copy(pos);
    this.sunDisc.position.copy(pos).multiplyScalar(2.6);
    this.moonDisc.position.set(-pos.x * 2.4, Math.abs(pos.y) * 2.2 + 20, -40);
    this.sunDisc.material.opacity = day ? 1 - c.dark : 0;
    this.moonDisc.material.opacity = c.dark;
    this.starMat.opacity = c.dark * (this.weather === 'CERAH' ? 1 : this.weather === 'MENDUNG' ? 0.3 : 0);
    this.cloudMat.opacity = this.weather === 'CERAH' ? 0.35 : this.weather === 'MENDUNG' ? 0.75 : 0.95;
    this.cloudMat.color.copy(c.bottom).lerp(C(this.weather === 'CERAH' ? 0xffffff : 0x9aa4b0), 0.6);
    for (const p of this.practical) p.light.intensity = p.base * (0.25 + c.lamps * 1.3);
    for (const g of this.glows) g.mat.emissiveIntensity = g.base * (0.15 + c.dark * 1.6 + (this.weather === 'HUJAN' ? 0.4 : 0));
    this.rain.visible = this.weather === 'HUJAN';
  }

  _updateRain(dt) {
    if (!this.rain.visible) return;
    const p = this.rain.geometry.attributes.position.array;
    const n = this.rainSeed.length / 3;
    const z0 = this.dim.D / 2 + 0.3;
    for (let i = 0; i < n; i++) {
      let y = this.rainSeed[i * 3 + 1] - dt * 16;
      if (y < 0) y += 14;
      this.rainSeed[i * 3 + 1] = y;
      const x = this.rainSeed[i * 3];
      const z = z0 + this.rainSeed[i * 3 + 2];
      p.set([x, y, z, x - 0.04, y + 0.55, z - 0.05], i * 6);
    }
    this.rain.geometry.attributes.position.needsUpdate = true;
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  frame() {
    const dt = Math.min(this.clock.getDelta(), 0.1);
    const el = this.clock.elapsedTime;
    if (this.tween) {
      const k = 1 - Math.exp(-dt * 3.2);
      this.camera.position.lerp(this.tween.pos, k);
      this.controls.target.lerp(this.tween.look, k);
      if (this.camera.position.distanceTo(this.tween.pos) < 0.05) this.tween = null;
    }
    if (this.tour.on) {
      this.tour.t += dt;
      if (this.tour.t > 7) {
        this.tour.t = 0;
        const order = ['overview', 'bar', 'dining', 'roastery', 'street'];
        this.tour.i = (this.tour.i + 1) % order.length;
        this.goTo(order[this.tour.i]);
      }
    }
    this.controls.update();
    const { W, D } = this.dim;
    const p = this.camera.position;
    p.x = THREE.MathUtils.clamp(p.x, -W * 1.3, W * 1.3);
    p.y = THREE.MathUtils.clamp(p.y, 1.0, 26);
    p.z = THREE.MathUtils.clamp(p.z, -D / 2 + 0.6, D + 24);
    for (const c of this.clouds) { c.position.x += c.userData.speed * dt * 0.8; if (c.position.x > 150) c.position.x = -150; }
    this._applyAtmosphere(dt, false);
    this._updateRain(dt);
    for (const fn of this.updatables) fn(el, dt);
    this.composer.render();
  }

  snap() { this._applyAtmosphere(0, true); }

  start() { this.renderer.setAnimationLoop(() => this.frame()); }
  stop() { this.renderer.setAnimationLoop(null); }

  // Membersihkan semua resource GPU
  dispose() {
    this.stop();
    window.removeEventListener('resize', this._onResize);
    this.controls.dispose();
    for (const d of this.disposables) d.dispose();
    this.composer.passes.forEach((p) => p.dispose && p.dispose());
    if (this.composer.renderTarget1) this.composer.renderTarget1.dispose();
    if (this.composer.renderTarget2) this.composer.renderTarget2.dispose();
    this.envTex.dispose();
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
