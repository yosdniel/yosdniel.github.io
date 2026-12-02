import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js?deps=three@0.160.0';

function SceneManager(containerId) {
  this.container = document.getElementById(containerId);
  this.scene = new THREE.Scene();
  this.scene.background = new THREE.Color(0x020617);
  this.scene.fog = new THREE.FogExp2(0x020617, 0.011);

  var width = this.container ? this.container.clientWidth : window.innerWidth;
  var height = this.container ? this.container.clientHeight : window.innerHeight;

  this.camera = new THREE.PerspectiveCamera(48, width / Math.max(1, height), 0.5, 450);
  this.camera.position.set(0, 22, 38);

  this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  this.renderer.setSize(width, height);
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  this.renderer.shadowMap.enabled = true;
  this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  this.renderer.toneMappingExposure = 1.15;

  if (this.container) {
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);
  }

  this.controls = new OrbitControls(this.camera, this.renderer.domElement);
  this.controls.enableDamping = true;
  this.controls.dampingFactor = 0.06;
  this.controls.maxPolarAngle = Math.PI / 2 - 0.04;
  this.controls.minDistance = 8;
  this.controls.maxDistance = 125;
  this.controls.target.set(0, 3, -6);

  this.targetCamPos = new THREE.Vector3(0, 22, 38);
  this.targetLookAt = new THREE.Vector3(0, 3, -6);
  this.isTransitioning = false;
  this.updatables = [];
  this.clock = new THREE.Clock();

  this._setupBaseLights();
  this._setupDefaultBackdrop();

  var self = this;
  window.addEventListener('resize', function () {
    self.onResize();
  });

  this._animate();
}

SceneManager.prototype._setupBaseLights = function () {
  var hemiLight = new THREE.HemisphereLight(0x38bdf8, 0x0f172a, 0.65);
  hemiLight.position.set(0, 40, 0);
  this.scene.add(hemiLight);

  var dirLight = new THREE.DirectionalLight(0xe0f2fe, 0.9);
  dirLight.position.set(18, 35, 22);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 1024;
  dirLight.shadow.mapSize.height = 1024;
  this.scene.add(dirLight);
};

SceneManager.prototype._setupDefaultBackdrop = function () {
  var gridHelper = new THREE.GridHelper(160, 40, 0x1e293b, 0x0f172a);
  gridHelper.position.y = -0.05;
  this.scene.add(gridHelper);
};

SceneManager.prototype.setCameraPreset = function (preset) {
  this.isTransitioning = true;
  if (preset === 'stage') {
    this.targetCamPos.set(0, 6.5, 9.5);
    this.targetLookAt.set(0, 3.8, -12);
  } else if (preset === 'crowd') {
    this.targetCamPos.set(14, 5.2, 22);
    this.targetLookAt.set(0, 3.2, -10);
  } else {
    this.targetCamPos.set(0, 22, 38);
    this.targetLookAt.set(0, 3, -6);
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
    if (this.camera.position.distanceTo(this.targetCamPos) < 0.25) {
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
