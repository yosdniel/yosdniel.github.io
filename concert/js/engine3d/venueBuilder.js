import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

function VenueBuilder(scene) {
  this.scene = scene;
  this.rootGroup = new THREE.Group();
  this.scene.add(this.rootGroup);

  this.spotlights = [];
  this.ledScreens = [];
  this.pyroParticles = [];
  this.isLiveMode = false;
}

VenueBuilder.prototype.clear = function () {
  while (this.rootGroup.children.length > 0) {
    var obj = this.rootGroup.children[0];
    this.rootGroup.remove(obj);
  }
  this.spotlights = [];
  this.ledScreens = [];
  this.pyroParticles = [];
};

VenueBuilder.prototype.buildArena = function (opts) {
  this.clear();

  var venue = opts.venue || {};
  var stageTier = opts.stageTier || 1;
  var soundTier = opts.soundTier || 1;
  var lightingTier = opts.lightingTier || 1;
  var lightColorHex = opts.lightColorHex || '#38bdf8';

  var arenaW = Number(venue.arena_width || 26);
  var arenaD = Number(venue.arena_depth || 34);
  var floorColor = new THREE.Color(venue.floor_color_hex || '#1e293b');
  var accentColor = new THREE.Color(venue.accent_color_hex || '#38bdf8');
  var lightColor = new THREE.Color(lightColorHex);

  // 1. Lantai Arena Konser
  var floorGeo = new THREE.BoxGeometry(arenaW + 14, 0.6, arenaD + 16);
  var floorMat = new THREE.MeshStandardMaterial({
    color: floorColor,
    roughness: 0.72,
    metalness: 0.15
  });
  var floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(0, -0.3, 4);
  floorMesh.receiveShadow = true;
  this.rootGroup.add(floorMesh);

  // 2. Pembatas Barikade Arena (FOH & Penonton)
  var barrierMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.35 });
  var sideWallGeo = new THREE.BoxGeometry(0.4, 1.4, arenaD);
  var leftWall = new THREE.Mesh(sideWallGeo, barrierMat);
  leftWall.position.set(-arenaW / 2 - 1, 0.7, 5);
  var rightWall = leftWall.clone();
  rightWall.position.x = arenaW / 2 + 1;
  this.rootGroup.add(leftWall, rightWall);

  // 3. Panggung Utama (Skala berubah sesuai Stage Tier 1 - 4)
  var stageW = Math.min(arenaW - 2, 11 + stageTier * 4.5);
  var stageD = 7 + stageTier * 1.5;
  var stageH = 1.4 + stageTier * 0.35;
  var stageZ = -arenaD / 2 + 2;

  var deckGeo = new THREE.BoxGeometry(stageW, stageH, stageD);
  var deckMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.5 });
  var deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.position.set(0, stageH / 2, stageZ);
  deckMesh.castShadow = true;
  deckMesh.receiveShadow = true;
  this.rootGroup.add(deckMesh);

  // Lis Neon Panggung
  var trimGeo = new THREE.BoxGeometry(stageW + 0.15, 0.18, stageD + 0.15);
  var trimMat = new THREE.MeshBasicMaterial({ color: accentColor });
  var trimMesh = new THREE.Mesh(trimGeo, trimMat);
  trimMesh.position.set(0, stageH - 0.08, stageZ);
  this.rootGroup.add(trimMesh);

  // 4. Pilar Truss & Atap Rigging
  var rigH = 6.5 + stageTier * 1.6;
  var pillarGeo = new THREE.BoxGeometry(0.45, rigH, 0.45);
  var trussMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.8, roughness: 0.25 });

  var corners = [
    [-stageW / 2 + 0.4, stageZ - stageD / 2 + 0.4],
    [stageW / 2 - 0.4, stageZ - stageD / 2 + 0.4],
    [-stageW / 2 + 0.4, stageZ + stageD / 2 - 0.4],
    [stageW / 2 - 0.4, stageZ + stageD / 2 - 0.4]
  ];
  for (var i = 0; i < corners.length; i++) {
    var p = new THREE.Mesh(pillarGeo, trussMat);
    p.position.set(corners[i][0], stageH + rigH / 2, corners[i][1]);
    this.rootGroup.add(p);
  }

  var roofBeamGeo = new THREE.BoxGeometry(stageW + 0.6, 0.5, stageD + 0.6);
  var roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });
  var roofMesh = new THREE.Mesh(roofBeamGeo, roofMat);
  roofMesh.position.set(0, stageH + rigH, stageZ);
  this.rootGroup.add(roofMesh);

  // 5. Layar LED Backdrop Raksasa
  var screenW = stageW * 0.72;
  var screenH = rigH * 0.62;
  var screenGeo = new THREE.PlaneGeometry(screenW, screenH);
  var screenMat = new THREE.MeshBasicMaterial({ color: lightColor, side: THREE.DoubleSide });
  var screenMesh = new THREE.Mesh(screenGeo, screenMat);
  screenMesh.position.set(0, stageH + screenH / 2 + 0.8, stageZ - stageD / 2 + 0.65);
  this.rootGroup.add(screenMesh);
  this.ledScreens.push(screenMesh);

  // 6. Menara Line-Array Sound System (Kiri & Kanan Panggung)
  var speakerCount = 2 + soundTier * 2;
  var spkGeo = new THREE.BoxGeometry(1.1 + soundTier * 0.2, 0.65, 0.9);
  var spkMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.5, metalness: 0.4 });

  for (var side = -1; side <= 1; side += 2) {
    var xPos = side * (stageW / 2 + 1.3);
    for (var s = 0; s < speakerCount; s++) {
      var spk = new THREE.Mesh(spkGeo, spkMat);
      spk.position.set(xPos, stageH + rigH - 1.2 - s * 0.72, stageZ + stageD / 4);
      this.rootGroup.add(spk);
    }
  }

  // 7. Lampu Sorot Moving Head (Jumlah & Warna sesuai Lighting Tier)
  var beamCount = 2 + lightingTier * 2;
  for (var b = 0; b < beamCount; b++) {
    var ratio = beamCount === 1 ? 0 : (b / (beamCount - 1)) * 2 - 1;
    var bx = ratio * (stageW * 0.42);

    var spot = new THREE.SpotLight(lightColor, 6 + lightingTier * 3, 55, Math.PI / 6, 0.45, 1);
    spot.position.set(bx, stageH + rigH - 0.3, stageZ + stageD / 2 - 0.5);
    spot.target.position.set(bx * 0.6, 1, stageZ + 10);
    this.rootGroup.add(spot);
    this.rootGroup.add(spot.target);

    var coneGeo = new THREE.ConeGeometry(2.4, 16, 16, 1, true);
    var coneMat = new THREE.MeshBasicMaterial({
      color: lightColor,
      transparent: true,
      opacity: 0.11,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    var coneMesh = new THREE.Mesh(coneGeo, coneMat);
    coneMesh.position.set(bx, stageH + rigH - 8, stageZ + 3.5);
    coneMesh.rotation.x = -0.35;
    this.rootGroup.add(coneMesh);

    this.spotlights.push({
      light: spot,
      cone: coneMesh,
      baseX: bx,
      phase: b * 1.15
    });
  }

  // 8. Booth FOH (Front of House Mixer) di tengah belakang arena
  var fohGeo = new THREE.BoxGeometry(3.6, 1.2, 2.2);
  var fohMesh = new THREE.Mesh(fohGeo, deckMat);
  fohMesh.position.set(0, 0.6, arenaD / 2 - 1);
  this.rootGroup.add(fohMesh);

  return {
    arenaW: arenaW,
    arenaD: arenaD,
    stageW: stageW,
    stageD: stageD,
    stageY: stageH,
    stageZ: stageZ
  };
};

VenueBuilder.prototype.triggerPyro = function () {
  var sparkGeo = new THREE.SphereGeometry(0.18, 6, 6);
  for (var i = 0; i < 36; i++) {
    var sparkMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xf59e0b : 0xf43f5e
    });
    var mesh = new THREE.Mesh(sparkGeo, sparkMat);
    mesh.position.set((Math.random() - 0.5) * 14, 2.2, -10 + (Math.random() - 0.5) * 4);
    this.rootGroup.add(mesh);

    this.pyroParticles.push({
      mesh: mesh,
      vx: (Math.random() - 0.5) * 8,
      vy: 7 + Math.random() * 9,
      vz: (Math.random() - 0.5) * 6,
      life: 1.2 + Math.random() * 0.6
    });
  }
};

VenueBuilder.prototype.update = function (elapsed, dt) {
  var speed = this.isLiveMode ? 2.6 : 0.9;

  for (var i = 0; i < this.spotlights.length; i++) {
    var item = this.spotlights[i];
    var swing = Math.sin(elapsed * speed + item.phase) * 0.38;
    item.cone.rotation.z = swing;
    item.light.target.position.x = item.baseX + swing * 12;
  }

  for (var j = 0; j < this.ledScreens.length; j++) {
    var hue = ((elapsed * (this.isLiveMode ? 0.18 : 0.04)) % 1);
    this.ledScreens[j].material.color.setHSL(hue, 0.78, this.isLiveMode ? 0.55 : 0.32);
  }

  for (var k = this.pyroParticles.length - 1; k >= 0; k--) {
    var p = this.pyroParticles[k];
    p.life -= dt;
    p.vy -= 14 * dt;
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y += p.vy * dt;
    p.mesh.position.z += p.vz * dt;
    p.mesh.scale.setScalar(Math.max(0.01, p.life));

    if (p.life <= 0) {
      this.rootGroup.remove(p.mesh);
      this.pyroParticles.splice(k, 1);
    }
  }
};

export { VenueBuilder };
