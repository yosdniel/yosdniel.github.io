import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

function SceneManager(containerId) {
  this.container = document.getElementById(containerId);
  this.scene = new THREE.Scene();
  this.scene.background = new THREE.Color(0x0b1630);
  this.scene.fog = new THREE.FogExp2(0x0d1b38, 0.0042);

  var width = this.container ? this.container.clientWidth : window.innerWidth;
  var height = this.container ? this.container.clientHeight : window.innerHeight;

  this.camera = new THREE.PerspectiveCamera(46, width / Math.max(1, height), 0.5, 650);
  this.camera.position.set(0, 19, 36);

  this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  this.renderer.setSize(width, height);
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  this.renderer.shadowMap.enabled = true;
  this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  this.renderer.toneMappingExposure = 1.35;

  if (this.container) {
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);
  }

  this.controls = new OrbitControls(this.camera, this.renderer.domElement);
  this.controls.enableDamping = true;
  this.controls.dampingFactor = 0.06;
  this.controls.maxPolarAngle = Math.PI / 2 - 0.03;
  this.controls.minDistance = 6;
  this.controls.maxDistance = 135;
  this.controls.target.set(0, 3.2, -7);

  this.targetCamPos = new THREE.Vector3(0, 19, 36);
  this.targetLookAt = new THREE.Vector3(0, 3.2, -7);
  this.isTransitioning = false;
  this.updatables = [];
  this.clouds = [];
  this.clock = new THREE.Clock();

  this._setupBaseLights();
  this._setupSkyMoonAndClouds();
  this._setupCityEnvironment();

  var self = this;
  window.addEventListener('resize', function () {
    self.onResize();
  });

  this._animate();
}

SceneManager.prototype._setupBaseLights = function () {
  var hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 1.15);
  hemiLight.position.set(0, 50, 0);
  this.scene.add(hemiLight);

  // Cahaya Bulan Purnama (Moonlight)
  var moonLight = new THREE.DirectionalLight(0xe0f2fe, 1.35);
  moonLight.position.set(35, 55, -45);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.width = 2048;
  moonLight.shadow.mapSize.height = 2048;
  moonLight.shadow.camera.near = 5;
  moonLight.shadow.camera.far = 150;
  var d = 42;
  moonLight.shadow.camera.left = -d;
  moonLight.shadow.camera.right = d;
  moonLight.shadow.camera.top = d;
  moonLight.shadow.camera.bottom = -d;
  moonLight.shadow.bias = -0.0005;
  this.scene.add(moonLight);

  // Cahaya hangat lampu kota dari depan-samping
  var cityWarmLight = new THREE.DirectionalLight(0xfde68a, 0.55);
  cityWarmLight.position.set(-28, 22, 34);
  this.scene.add(cityWarmLight);
};

SceneManager.prototype._setupSkyMoonAndClouds = function () {
  // 1. Kubah Langit Gradien Senja-Malam
  var skyCanvas = document.createElement('canvas');
  skyCanvas.width = 32;
  skyCanvas.height = 256;
  var sCtx = skyCanvas.getContext('2d');
  var sGrad = sCtx.createLinearGradient(0, 0, 0, 256);
  sGrad.addColorStop(0.0, '#050b1a');
  sGrad.addColorStop(0.45, '#0f2347');
  sGrad.addColorStop(0.78, '#1e3a6e');
  sGrad.addColorStop(1.0, '#2c4c7e');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 32, 256);

  var skyTex = new THREE.CanvasTexture(skyCanvas);
  var skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(290, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
  );
  this.scene.add(skyDome);

  // 2. Bulan Purnama + Halo Cahaya
  var moonGroup = new THREE.Group();
  moonGroup.position.set(55, 78, -135);

  var moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(8.5, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xfef9c3, fog: false })
  );
  var moonHalo = new THREE.Mesh(
    new THREE.SphereGeometry(13.5, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.16, fog: false })
  );
  moonGroup.add(moonMesh, moonHalo);
  this.scene.add(moonGroup);

  // 3. Bintang-Bintang di Langit Atas
  var starCount = 550;
  var positions = new Float32Array(starCount * 3);
  for (var i = 0; i < starCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 420;
    positions[i * 3 + 1] = 42 + Math.random() * 120;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 420;
  }
  var starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  var starMat = new THREE.PointsMaterial({ color: 0xf8fafc, size: 0.85, transparent: true, opacity: 0.85, fog: false });
  this.scene.add(new THREE.Points(starGeo, starMat));

  // 4. Awan Malam Berlapis yang Berarak Pelan
  var cloudMat = new THREE.MeshLambertMaterial({
    color: 0x3b5984,
    emissive: 0x172554,
    transparent: true,
    opacity: 0.72
  });

  for (var c = 0; c < 18; c++) {
    var cloudGroup = new THREE.Group();
    var puffs = 3 + Math.floor(Math.random() * 3);
    for (var p = 0; p < puffs; p++) {
      var puff = new THREE.Mesh(
        new THREE.DodecahedronGeometry(3.2 + Math.random() * 2.5, 1),
        cloudMat
      );
      puff.position.set(p * 3.4 - 4, (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 2.5);
      puff.scale.set(1.5, 0.55, 1.1);
      cloudGroup.add(puff);
    }
    cloudGroup.position.set(
      (Math.random() - 0.5) * 260,
      46 + Math.random() * 24,
      -40 - Math.random() * 140
    );
    this.scene.add(cloudGroup);
    this.clouds.push({
      mesh: cloudGroup,
      speed: 0.6 + Math.random() * 0.9
    });
  }
};

SceneManager.prototype._createBuildingTexture = function (baseColor, winColor) {
  var canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  var ctx = canvas.getContext('2d');

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 128, 256);

  for (var y = 12; y < 244; y += 16) {
    for (var x = 10; x < 118; x += 18) {
      var lit = Math.random() > 0.38;
      ctx.fillStyle = lit ? winColor : 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(x, y, 10, 9);
    }
  }
  var tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
};

SceneManager.prototype._setupCityEnvironment = function () {
  // 1. Hamparan Tanah Taman Kota & Aspal Perkotaan
  var lawnGeo = new THREE.PlaneGeometry(460, 460);
  var lawnMat = new THREE.MeshStandardMaterial({
    color: 0x132a24,
    roughness: 0.9,
    metalness: 0.05
  });
  var lawn = new THREE.Mesh(lawnGeo, lawnMat);
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.y = -0.62;
  lawn.receiveShadow = true;
  this.scene.add(lawn);

  // 2. Jalan Raya Perkotaan Mengelilingi Kompleks Venue + Marka Jalan
  var roadMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.8 });
  var dashMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

  // Jalan depan & belakang
  var roadFront = new THREE.Mesh(new THREE.PlaneGeometry(340, 11), roadMat);
  roadFront.rotation.x = -Math.PI / 2;
  roadFront.position.set(0, -0.59, 36);
  this.scene.add(roadFront);

  for (var rx = -140; rx <= 140; rx += 10) {
    var dash = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 0.35), dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(rx, -0.57, 36);
    this.scene.add(dash);
  }

  // Jalan kiri & kanan
  var roadLeft = new THREE.Mesh(new THREE.PlaneGeometry(11, 340), roadMat);
  roadLeft.rotation.x = -Math.PI / 2;
  roadLeft.position.set(-46, -0.59, 0);
  var roadRight = roadLeft.clone();
  roadRight.position.x = 46;
  this.scene.add(roadLeft, roadRight);

  // 3. Gedung-Gedung Pencakar Langit & Apartemen Perkotaan di Sekeliling
  var texWarm = this._createBuildingTexture('#162033', '#fde68a');
  var texCool = this._createBuildingTexture('#1b263b', '#7dd3fc');
  var roofMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });

  var bldConfigs = [
    // Deretan belakang (latar belakang panggung)
    { x: -75, z: -75, w: 18, h: 46, d: 18, tex: texWarm },
    { x: -48, z: -85, w: 22, h: 64, d: 20, tex: texCool },
    { x: -18, z: -92, w: 24, h: 55, d: 20, tex: texWarm },
    { x: 16, z: -95, w: 26, h: 72, d: 22, tex: texCool },
    { x: 48, z: -84, w: 20, h: 52, d: 18, tex: texWarm },
    { x: 78, z: -74, w: 22, h: 60, d: 20, tex: texCool },
    // Sisi kiri perkotaan
    { x: -72, z: -38, w: 18, h: 38, d: 18, tex: texCool },
    { x: -70, z: -6, w: 20, h: 48, d: 20, tex: texWarm },
    { x: -74, z: 26, w: 18, h: 34, d: 18, tex: texCool },
    { x: -68, z: 58, w: 22, h: 42, d: 20, tex: texWarm },
    // Sisi kanan perkotaan
    { x: 72, z: -36, w: 18, h: 44, d: 18, tex: texWarm },
    { x: 70, z: -4, w: 22, h: 54, d: 20, tex: texCool },
    { x: 74, z: 28, w: 18, h: 36, d: 18, tex: texWarm },
    { x: 68, z: 58, w: 22, h: 46, d: 20, tex: texCool },
    // Belakang kamera (selatan)
    { x: -34, z: 66, w: 24, h: 36, d: 18, tex: texCool },
    { x: 6, z: 70, w: 26, h: 44, d: 18, tex: texWarm },
    { x: 42, z: 65, w: 22, h: 38, d: 18, tex: texCool }
  ];

  for (var b = 0; b < bldConfigs.length; b++) {
    var cfg = bldConfigs[b];
    var wallMat = new THREE.MeshStandardMaterial({ map: cfg.tex, roughness: 0.55, metalness: 0.2 });
    var mats = [wallMat, wallMat, roofMat, roofMat, wallMat, wallMat];
    var mesh = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, cfg.h, cfg.d), mats);
    mesh.position.set(cfg.x, cfg.h / 2 - 0.62, cfg.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    // Lampu suar merah di puncak gedung tinggi
    if (cfg.h >= 50) {
      var beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e })
      );
      beacon.position.set(cfg.x, cfg.h - 0.2, cfg.z);
      this.scene.add(beacon);
    }
  }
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

  // Gerakkan awan perlahan melintasi langit
  for (var c = 0; c < this.clouds.length; c++) {
    var cl = this.clouds[c];
    cl.mesh.position.x += cl.speed * dt;
    if (cl.mesh.position.x > 140) {
      cl.mesh.position.x = -140;
    }
  }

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
