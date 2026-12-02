import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

function SceneManager(containerId) {
  this.container = document.getElementById(containerId);
  this.scene = new THREE.Scene();
  this.scene.background = new THREE.Color(0x04091a);
  this.scene.fog = new THREE.FogExp2(0x04091a, 0.0085);

  var width = this.container ? this.container.clientWidth : window.innerWidth;
  var height = this.container ? this.container.clientHeight : window.innerHeight;

  this.camera = new THREE.PerspectiveCamera(46, width / Math.max(1, height), 0.5, 500);
  this.camera.position.set(0, 19, 36);

  this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  this.renderer.setSize(width, height);
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  this.renderer.shadowMap.enabled = true;
  this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  this.renderer.toneMappingExposure = 1.28;

  if (this.container) {
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);
  }

  this.controls = new OrbitControls(this.camera, this.renderer.domElement);
  this.controls.enableDamping = true;
  this.controls.dampingFactor = 0.06;
  this.controls.maxPolarAngle = Math.PI / 2 - 0.03;
  this.controls.minDistance = 6;
  this.controls.maxDistance = 120;
  this.controls.target.set(0, 3.2, -7);

  this.targetCamPos = new THREE.Vector3(0, 19, 36);
  this.targetLookAt = new THREE.Vector3(0, 3.2, -7);
  this.isTransitioning = false;
  this.updatables = [];
  this.clock = new THREE.Clock();

  this._setupBaseLights();
  this._setupStarfieldBackdrop();

  var self = this;
  window.addEventListener('resize', function () {
    self.onResize();
  });

  this._animate();
}

SceneManager.prototype._setupBaseLights = function () {
  // Ambient & Hemisphere agar siluet karakter dan struktur truss terlihat jelas
  var hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x1e293b, 0.95);
  hemiLight.position.set(0, 45, 0);
  this.scene.add(hemiLight);

  // Key Light utama (cahaya bulan / stadion)
  var keyLight = new THREE.DirectionalLight(0xf8fafc, 1.25);
  keyLight.position.set(22, 38, 28);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 2048;
  keyLight.shadow.mapSize.height = 2048;
  keyLight.shadow.camera.near = 5;
  keyLight.shadow.camera.far = 110;
  var d = 32;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0005;
  this.scene.add(keyLight);

  // Rim Light hangat dari belakang panggung untuk memisahkan siluet artis
  var rimLight = new THREE.DirectionalLight(0xf59e0b, 0.75);
  rimLight.position.set(-18, 20, -28);
  this.scene.add(rimLight);
};

SceneManager.prototype._setupStarfieldBackdrop = function () {
  // Lantai kota/plaza luar arena
  var groundGeo = new THREE.PlaneGeometry(360, 360);
  var groundMat = new THREE.MeshStandardMaterial({
    color: 0x060d1f,
    roughness: 0.85,
    metalness: 0.1
  });
  var ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.62;
  ground.receiveShadow = true;
  this.scene.add(ground);

  // Grid halus di luar arena
  var gridHelper = new THREE.GridHelper(220, 44, 0x1e3a5f, 0x0b162c);
  gridHelper.position.y = -0.60;
  this.scene.add(gridHelper);

  // Partikel bintang malam di langit
  var starCount = 450;
  var positions = new Float32Array(starCount * 3);
  for (var i = 0; i < starCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 320;
    positions[i * 3 + 1] = 28 + Math.random() * 95;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 320;
  }
  var starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  var starMat = new THREE.PointsMaterial({ color: 0xe0f2fe, size: 0.65, transparent: true, opacity: 0.75 });
  var stars = new THREE.Points(starGeo, starMat);
  this.scene.add(stars);
};

SceneManager.prototype.setCameraPreset = function (preset) {
  this.isTransitioning = true;
  if (preset === 'stage') {
    this.targetCamPos.set(0, 5.2, 7.5);
    this.targetLookAt.set(0, 3.4, -12);
  } else if (preset === 'crowd') {
    this.targetCamPos.set(13, 4.8, 19);
    this.targetLookAt.set(0, 2.8, -10);
  } else {
    this.targetCamPos.set(0, 19, 36);
    this.targetLookAt.set(0, 3.2, -7);
  }
};

SceneManager.prototype.registerUpdatable = function (fn) {
  if (typeof fn === 'function') {
    this.updatables.push(fn);
  }
};

SceneManager.prototype.onResize = function () {
  if (!this.container) return;
  var w = this.container.clientWidth || window.innerWidth;
  var h = this.container.clientHeight || window.innerHeight;
  this.camera.aspect = w / Math.max(1, h);
  this.camera.updateProjectionMatrix();
  this.renderer.setSize(w, h);
};

SceneManager.prototype._animate = function () {
  var self = this;
  requestAnimationFrame(function () {
    self._animate();
  });

  var dt = this.clock.getDelta();
  var elapsed = this.clock.getElapsedTime();

  if (this.isTransitioning) {
    this.camera.position.lerp(this.targetCamPos, 0.08);
    this.controls.target.lerp(this.targetLookAt, 0.08);
    if (this.camera.position.distanceTo(this.targetCamPos) < 0.2) {
      this.isTransitioning = false;
    }
  }

  for (var i = 0; i < this.updatables.length; i++) {
    this.updatables[i](elapsed, dt);
  }

  this.controls.update();
  this.renderer.render(this.scene, this.camera);
};

export { SceneManager };
