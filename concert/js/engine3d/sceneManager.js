import * as THREE from 'https://esm.sh/three@0.160.0';
import { OrbitControls } from 'https://esm.sh/three@0.160.0/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'https://esm.sh/three@0.160.0/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'https://esm.sh/three@0.160.0/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'https://esm.sh/three@0.160.0/examples/jsm/postprocessing/UnrealBloomPass.js';

function SceneManager(containerId) {
  this.container = document.getElementById(containerId);
  this.scene = new THREE.Scene();
  this.scene.background = new THREE.Color(0x091326);
  this.scene.fog = new THREE.FogExp2(0x0b1730, 0.0036);

  var width = this.container ? this.container.clientWidth : window.innerWidth;
  var height = this.container ? this.container.clientHeight : window.innerHeight;

  this.camera = new THREE.PerspectiveCamera(45, width / Math.max(1, height), 0.3, 750);
  this.camera.position.set(0, 17, 34);

  this.renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    stencil: false
  });
  this.renderer.setSize(width, height);
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  this.renderer.shadowMap.enabled = true;
  this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  this.renderer.toneMappingExposure = 1.25;

  if (this.container) {
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);
  }

  // Cinematic Post-Processing (UnrealBloomPass untuk efek neon & lampu panggung realistis)
  this.composer = new EffectComposer(this.renderer);
  var renderPass = new RenderPass(this.scene, this.camera);
  this.composer.addPass(renderPass);

  this.bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.55, // strength
    0.65, // radius
    0.78  // threshold
  );
  this.composer.addPass(this.bloomPass);

  this.controls = new OrbitControls(this.camera, this.renderer.domElement);
  this.controls.enableDamping = true;
  this.controls.dampingFactor = 0.055;
  this.controls.maxPolarAngle = Math.PI / 2 - 0.025;
  this.controls.minDistance = 4.5;
  this.controls.maxDistance = 140;
  this.controls.target.set(0, 3.0, -7);

  this.targetCamPos = new THREE.Vector3(0, 17, 34);
  this.targetLookAt = new THREE.Vector3(0, 3.0, -7);
  this.isTransitioning = false;
  this.updatables = [];
  this.clouds = [];
  this.cars = [];
  this.clock = new THREE.Clock();

  this._setupCinematicLighting();
  this._setupAtmosphereSkyMoonClouds();
  this._setupMetropolisEnvironment();

  var self = this;
  window.addEventListener('resize', function () {
    self.onResize();
  });

  this._animate();
}

SceneManager.prototype._setupCinematicLighting = function () {
  // Hemisphere cahaya langit biru malam & pantulan hangat kota
  var hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x292524, 1.25);
  hemiLight.position.set(0, 60, 0);
  this.scene.add(hemiLight);

  // Cahaya Bulan Purnama Utama (High-Res Shadow)
  var moonLight = new THREE.DirectionalLight(0xe0f2fe, 1.5);
  moonLight.position.set(42, 65, -50);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.width = 2048;
  moonLight.shadow.mapSize.height = 2048;
  moonLight.shadow.camera.near = 5;
  moonLight.shadow.camera.far = 180;
  var d = 48;
  moonLight.shadow.camera.left = -d;
  moonLight.shadow.camera.right = d;
  moonLight.shadow.camera.top = d;
  moonLight.shadow.camera.bottom = -d;
  moonLight.shadow.bias = -0.0004;
  this.scene.add(moonLight);

  // Fill light hangat dari lampu jalanan & stand bazar depan
  var warmCityFill = new THREE.DirectionalLight(0xfde68a, 0.72);
  warmCityFill.position.set(-32, 24, 38);
  this.scene.add(warmCityFill);
};

SceneManager.prototype._createMoonTexture = function () {
  var c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  var ctx = c.getContext('2d');

  var grad = ctx.createRadialGradient(110, 110, 15, 128, 128, 128);
  grad.addColorStop(0, '#fffbeb');
  grad.addColorStop(0.7, '#fef08a');
  grad.addColorStop(1, '#eab308');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Kawah-kawah bulan realistis
  var craters = [
    [90, 85, 22], [150, 110, 28], [115, 165, 18],
    [175, 155, 14], [75, 140, 15], [135, 65, 12]
  ];
  for (var i = 0; i < craters.length; i++) {
    ctx.beginPath();
    ctx.arc(craters[i][0], craters[i][1], craters[i][2], 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(161, 98, 7, 0.16)';
    ctx.fill();
  }
  return new THREE.CanvasTexture(c);
};

SceneManager.prototype._setupAtmosphereSkyMoonClouds = function () {
  // 1. Sky Dome Gradien Senja-Malam Realistis
  var skyCanvas = document.createElement('canvas');
  skyCanvas.width = 32;
  skyCanvas.height = 256;
  var sCtx = skyCanvas.getContext('2d');
  var sGrad = sCtx.createLinearGradient(0, 0, 0, 256);
  sGrad.addColorStop(0.0, '#040918');
  sGrad.addColorStop(0.38, '#0c1e42');
  sGrad.addColorStop(0.72, '#1b3668');
  sGrad.addColorStop(0.92, '#2d4b7c');
  sGrad.addColorStop(1.0, '#475569');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 32, 256);

  var skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(340, 32, 20),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(skyCanvas), side: THREE.BackSide, fog: false })
  );
  this.scene.add(skyDome);

  // 2. Bulan Purnama Berkawah + Atmospheric Corona Glow
  var moonGroup = new THREE.Group();
  moonGroup.position.set(62, 86, -155);

  var moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(9.5, 32, 32),
    new THREE.MeshBasicMaterial({ map: this._createMoonTexture(), fog: false })
  );
  var corona1 = new THREE.Mesh(
    new THREE.SphereGeometry(14.5, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.14, fog: false })
  );
  var corona2 = new THREE.Mesh(
    new THREE.SphereGeometry(22.0, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.06, fog: false })
  );
  moonGroup.add(moonMesh, corona1, corona2);
  this.scene.add(moonGroup);

  // 3. Bintang Berlapis (Besar & Kecil)
  var starCount = 700;
  var positions = new Float32Array(starCount * 3);
  for (var i = 0; i < starCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 480;
    positions[i * 3 + 1] = 45 + Math.random() * 140;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 480;
  }
  var starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  var starMat = new THREE.PointsMaterial({ color: 0xf8fafc, size: 0.9, transparent: true, opacity: 0.85, fog: false });
  this.scene.add(new THREE.Points(starGeo, starMat));

  // 4. Awan Malam Volumetrik Berlapis yang Berarak Halus
  var cloudMat = new THREE.MeshLambertMaterial({
    color: 0x476996,
    emissive: 0x1e3a6e,
    transparent: true,
    opacity: 0.68
  });

  for (var c = 0; c < 22; c++) {
    var cloudGroup = new THREE.Group();
    var puffs = 4 + Math.floor(Math.random() * 3);
    for (var p = 0; p < puffs; p++) {
      var puff = new THREE.Mesh(
        new THREE.IcosahedronGeometry(3.4 + Math.random() * 2.4, 2),
        cloudMat
      );
      puff.position.set(p * 3.2 - 5, (Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 2.8);
      puff.scale.set(1.65, 0.48, 1.15);
      cloudGroup.add(puff);
    }
    cloudGroup.position.set(
      (Math.random() - 0.5) * 300,
      48 + Math.random() * 28,
      -30 - Math.random() * 165
    );
    this.scene.add(cloudGroup);
    this.clouds.push({
      mesh: cloudGroup,
      speed: 0.7 + Math.random() * 1.0
    });
  }
};

SceneManager.prototype._createSkyscraperMaterial = function (wallHex, litWarmHex, litCoolHex) {
  var canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  var ctx = canvas.getContext('2d');

  // Fasad beton & kaca gelap
  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, 256, 512);

  // Garis struktur vertikal gedung
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (var gx = 0; gx < 256; gx += 32) {
    ctx.fillRect(gx, 0, 3, 512);
  }

  // Jendela-jendela kantor & apartemen dengan gradasi interior
  for (var y = 14; y < 496; y += 18) {
    var floorLitRatio = Math.random();
    for (var x = 10; x < 242; x += 20) {
      var r = Math.random();
      if (r < 0.42 * floorLitRatio + 0.18) {
        ctx.fillStyle = Math.random() > 0.35 ? litWarmHex : litCoolHex;
      } else {
        ctx.fillStyle = 'rgba(10, 18, 34, 0.92)';
      }
      ctx.fillRect(x, y, 13, 11);
    }
  }

  var mapTex = new THREE.CanvasTexture(canvas);
  return new THREE.MeshStandardMaterial({
    map: mapTex,
    roughness: 0.32,
    metalness: 0.65
  });
};

SceneManager.prototype._createTrafficCar = function (colorHex, x, z, dirX) {
  var car = new THREE.Group();
  var bodyMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(colorHex), roughness: 0.25, metalness: 0.7 });
  var glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.9 });

  var chassis = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.75, 1.55), bodyMat);
  chassis.position.y = 0.55;
  var cabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.62, 1.38), glassMat);
  cabin.position.set(-0.15, 1.15, 0);

  // Lampu depan putih terang & lampu rem merah
  var headLightMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  var tailLightMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  var hl1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.32), headLightMat);
  hl1.position.set(1.72, 0.58, 0.48);
  var hl2 = hl1.clone();
  hl2.position.z = -0.48;

  var tl1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.34), tailLightMat);
  tl1.position.set(-1.72, 0.58, 0.48);
  var tl2 = tl1.clone();
  tl2.position.z = -0.48;

  car.add(chassis, cabin, hl1, hl2, tl1, tl2);
  car.position.set(x, -0.58, z);
  if (dirX < 0) car.rotation.y = Math.PI;
  this.scene.add(car);

  this.cars.push({
    mesh: car,
    dirX: dirX,
    speed: (12 + Math.random() * 8) * dirX
  });
};

SceneManager.prototype._setupMetropolisEnvironment = function () {
  // 1. Hamparan Taman Kota Bertekstur Rumput Alami
  var grassCanvas = document.createElement('canvas');
  grassCanvas.width = 256;
  grassCanvas.height = 256;
  var gCtx = grassCanvas.getContext('2d');
  gCtx.fillStyle = '#143326';
  gCtx.fillRect(0, 0, 256, 256);
  for (var i = 0; i < 3500; i++) {
    gCtx.fillStyle = Math.random() > 0.5 ? '#1b4332' : '#0f291e';
    gCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 3);
  }
  var grassTex = new THREE.CanvasTexture(grassCanvas);
  grassTex.wrapS = THREE.RepeatWrapping;
  grassTex.wrapT = THREE.RepeatWrapping;
  grassTex.repeat.set(36, 36);

  var lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(520, 520),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92 })
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.y = -0.62;
  lawn.receiveShadow = true;
  this.scene.add(lawn);

  // 2. Jalan Raya Aspal Perkotaan 2 Lajur + Trotoar + Lampu PJU
  var roadMat = new THREE.MeshStandardMaterial({ color: 0x1c222d, roughness: 0.65, metalness: 0.15 });
  var sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 });
  var dashMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

  // Jalan Utama Depan (Z = 38)
  var roadFront = new THREE.Mesh(new THREE.PlaneGeometry(380, 12), roadMat);
  roadFront.rotation.x = -Math.PI / 2;
  roadFront.position.set(0, -0.59, 38);
  var sidewalkFront = new THREE.Mesh(new THREE.BoxGeometry(380, 0.16, 15.2), sidewalkMat);
  sidewalkFront.position.set(0, -0.60, 38);
  this.scene.add(sidewalkFront, roadFront);

  for (var rx = -170; rx <= 170; rx += 9) {
    var dash = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.28), dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(rx, -0.57, 38);
    this.scene.add(dash);
  }

  // Lampu Penerangan Jalan Umum (PJU) di sepanjang trotoar depan
  var pjuPoleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8 });
  var pjuBulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (var lx = -90; lx <= 90; lx += 22) {
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 6.8, 8), pjuPoleMat);
    pole.position.set(lx, 2.8, 31.2);
    var arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 2.2), pjuPoleMat);
    arm.position.set(lx, 6.1, 32.1);
    var bulb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.85), pjuBulbMat);
    bulb.position.set(lx, 6.0, 32.9);
    this.scene.add(pole, arm, bulb);
  }

  // Mobil-mobil berlalu lalang di jalan kota
  var carColors = ['#e11d48', '#0284c7', '#f8fafc', '#f59e0b', '#10b981', '#6366f1'];
  for (var mc = 0; mc < 8; mc++) {
    var dir = mc % 2 === 0 ? 1 : -1;
    var laneZ = dir > 0 ? 40.6 : 35.4;
    this._createTrafficCar(carColors[mc % carColors.length], -120 + mc * 34, laneZ, dir);
  }

  // Jalan Samping Kiri & Kanan
  var roadLeft = new THREE.Mesh(new THREE.PlaneGeometry(11, 380), roadMat);
  roadLeft.rotation.x = -Math.PI / 2;
  roadLeft.position.set(-48, -0.59, 0);
  var roadRight = roadLeft.clone();
  roadRight.position.x = 48;
  this.scene.add(roadLeft, roadRight);

  // 3. Gedung Pencakar Langit & Menara Perkotaan Berjendela Kaca
  var matGold = this._createSkyscraperMaterial('#172033', '#fde68a', '#bae6fd');
  var matCyan = this._createSkyscraperMaterial('#1a2639', '#7dd3fc', '#fef08a');
  var matSlate = this._createSkyscraperMaterial('#1e293b', '#fed7aa', '#e0f2fe');
  var roofMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.6 });

  var buildings = [
    // Skyline Utara (Belakang Panggung)
    { x: -86, z: -78, w: 22, h: 56, d: 22, mat: matGold },
    { x: -56, z: -88, w: 24, h: 78, d: 22, mat: matCyan },
    { x: -24, z: -96, w: 26, h: 68, d: 24, mat: matSlate },
    { x: 12, z: -102, w: 28, h: 92, d: 24, mat: matCyan },
    { x: 46, z: -90, w: 24, h: 74, d: 22, mat: matGold },
    { x: 80, z: -78, w: 24, h: 64, d: 22, mat: matSlate },
    // Distrik Bisnis Barat (Kiri)
    { x: -74, z: -42, w: 20, h: 48, d: 20, mat: matCyan },
    { x: -72, z: -10, w: 22, h: 62, d: 22, mat: matGold },
    { x: -76, z: 20, w: 20, h: 42, d: 20, mat: matSlate },
    { x: -72, z: 62, w: 24, h: 52, d: 22, mat: matGold },
    // Distrik Bisnis Timur (Kanan)
    { x: 74, z: -40, w: 20, h: 54, d: 20, mat: matGold },
    { x: 72, z: -8, w: 24, h: 68, d: 22, mat: matCyan },
    { x: 76, z: 22, w: 20, h: 46, d: 20, mat: matGold },
    { x: 72, z: 62, w: 24, h: 58, d: 22, mat: matCyan },
    // Blok Selatan (Belakang Kamera)
    { x: -38, z: 68, w: 26, h: 44, d: 20, mat: matSlate },
    { x: 4, z: 72, w: 28, h: 56, d: 22, mat: matGold },
    { x: 44, z: 68, w: 24, h: 48, d: 20, mat: matCyan }
  ];

  for (var b = 0; b < buildings.length; b++) {
    var cfg = buildings[b];
    var mesh = new THREE.Mesh(
      new THREE.BoxGeometry(cfg.w, cfg.h, cfg.d),
      [cfg.mat, cfg.mat, roofMat, roofMat, cfg.mat, cfg.mat]
    );
    mesh.position.set(cfg.x, cfg.h / 2 - 0.62, cfg.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    // Mahkota atap & antena suar penerbangan pada gedung tinggi
    if (cfg.h >= 60) {
      var crown = new THREE.Mesh(new THREE.BoxGeometry(cfg.w * 0.65, 3.2, cfg.d * 0.65), roofMat);
      crown.position.set(cfg.x, cfg.h + 1.0, cfg.z);
      var spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.25, 9, 6), pjuPoleMat);
      spire.position.set(cfg.x, cfg.h + 6.5, cfg.z);
      var beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e })
      );
      beacon.position.set(cfg.x, cfg.h + 11.2, cfg.z);
      this.scene.add(crown, spire, beacon);
    }
  }
};

SceneManager.prototype.setCameraPreset = function (preset) {
  this.isTransitioning = true;
  if (preset === 'stage') {
    this.targetCamPos.set(0, 4.6, 5.8);
    this.targetLookAt.set(0, 3.2, -12);
  } else if (preset === 'crowd') {
    this.targetCamPos.set(12, 4.4, 17);
    this.targetLookAt.set(0, 2.5, -10);
  } else {
    this.targetCamPos.set(0, 17, 34);
    this.targetLookAt.set(0, 3.0, -7);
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
  this.composer.setSize(w, h);
};

SceneManager.prototype._animate = function () {
  var self = this;
  requestAnimationFrame(function () {
    self._animate();
  });

  var dt = this.clock.getDelta();
  var elapsed = this.clock.getElapsedTime();

  // Animasi awan malam
  for (var c = 0; c < this.clouds.length; c++) {
    var cl = this.clouds[c];
    cl.mesh.position.x += cl.speed * dt;
    if (cl.mesh.position.x > 160) cl.mesh.position.x = -160;
  }

  // Animasi lalu lintas mobil di jalan raya kota
  for (var m = 0; m < this.cars.length; m++) {
    var car = this.cars[m];
    car.mesh.position.x += car.speed * dt;
    if (car.dirX > 0 && car.mesh.position.x > 165) car.mesh.position.x = -165;
    if (car.dirX < 0 && car.mesh.position.x < -165) car.mesh.position.x = 165;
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
  this.composer.render();
};

export { SceneManager };
