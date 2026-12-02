import * as THREE from 'three';

function VenueBuilder(scene) {
  this.scene = scene;
  this.group = new THREE.Group();
  this.scene.add(this.group);

  this.beams = [];
  this.pyroParticles = [];
  this.ledScreenMesh = null;
  this.isLiveMode = false;
  this.lightColor = new THREE.Color(0x38bdf8);

  this.buildDefaultShowcase();
}

VenueBuilder.prototype.clear = function () {
  while (this.group.children.length > 0) {
    this.group.remove(this.group.children[0]);
  }
  this.beams = [];
  this.pyroParticles = [];
  this.ledScreenMesh = null;
};

VenueBuilder.prototype.buildDefaultShowcase = function () {
  this.buildArena({
    venue: { venue_type: 'outdoor', width_m: 26, depth_m: 34 },
    stageTier: 2,
    soundTier: 2,
    lightingTier: 2,
    lightColorHex: '#38bdf8'
  });
};

VenueBuilder.prototype.buildArena = function (opts) {
  this.clear();

  var venue = (opts && opts.venue) || { venue_type: 'outdoor', width_m: 26, depth_m: 34 };
  var stageTier = (opts && opts.stageTier) || 1;
  var soundTier = (opts && opts.soundTier) || 1;
  var lightingTier = (opts && opts.lightingTier) || 1;
  var hex = (opts && opts.lightColorHex) || '#38bdf8';
  this.lightColor = new THREE.Color(hex);

  var w = Math.min(86, Math.max(18, venue.width_m || 26));
  var d = Math.min(110, Math.max(24, venue.depth_m || 34));

  // 1. Lantai Arena
  var floorGeo = new THREE.PlaneGeometry(w, d);
  var floorMat = new THREE.MeshStandardMaterial({
    color: venue.venue_type === 'stadium' ? 0x064e3b : 0x0f172a,
    roughness: 0.75,
    metalness: 0.2
  });
  var floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  this.group.add(floor);

  // 2. Dinding Pembatas / Tribun Stadion
  if (venue.venue_type === 'indoor' || venue.venue_type === 'stadium') {
    var wallHeight = venue.venue_type === 'stadium' ? 9 : 7;
    var wallMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.6,
      transparent: true,
      opacity: 0.55
    });

    var leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.8, wallHeight, d), wallMat);
    leftWall.position.set(-w / 2, wallHeight / 2, 0);
    this.group.add(leftWall);

    var rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.8, wallHeight, d), wallMat);
    rightWall.position.set(w / 2, wallHeight / 2, 0);
    this.group.add(rightWall);

    var backWall = new THREE.Mesh(new THREE.BoxGeometry(w, wallHeight, 0.8), wallMat);
    backWall.position.set(0, wallHeight / 2, d / 2);
    this.group.add(backWall);
  }

  // 3. Panggung Utama (Skala berubah sesuai stageTier 1 - 4)
  var stageW = Math.min(w * 0.72, 10 + stageTier * 3.2);
  var stageD = 6 + stageTier * 1.4;
  var stageH = 1.2 + stageTier * 0.25;
  var stageZ = -d / 2 + stageD / 2 + 2;

  var deckGeo = new THREE.BoxGeometry(stageW, stageH, stageD);
  var deckMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 });
  var deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.set(0, stageH / 2, stageZ);
  deck.castShadow = true;
  deck.receiveShadow = true;
  this.group.add(deck);

  // Strip Neon di Bibir Panggung
  var trimGeo = new THREE.BoxGeometry(stageW + 0.1, 0.16, 0.18);
  var trimMat = new THREE.MeshBasicMaterial({ color: this.lightColor });
  var trim = new THREE.Mesh(trimGeo, trimMat);
  trim.position.set(0, stageH, stageZ + stageD / 2);
  this.group.add(trim);

  // Catwalk (Jika stageTier >= 2)
  if (stageTier >= 2) {
    var catwalkLen = 4 + stageTier * 1.5;
    var cwMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, stageH * 0.92, catwalkLen),
      deckMat
    );
    cwMesh.position.set(0, (stageH * 0.92) / 2, stageZ + stageD / 2 + catwalkLen / 2);
    this.group.add(cwMesh);
  }

  // Tiang Rigging & Atap Truss
  var trussHeight = 6.5 + stageTier * 1.4;
  var trussMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.25 });
  var corners = [
    [-stageW / 2 + 0.4, stageZ - stageD / 2 + 0.4],
    [stageW / 2 - 0.4, stageZ - stageD / 2 + 0.4],
    [-stageW / 2 + 0.4, stageZ + stageD / 2 - 0.4],
    [stageW / 2 - 0.4, stageZ + stageD / 2 - 0.4]
  ];

  for (var i = 0; i < corners.length; i++) {
    var pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, trussHeight, 0.45), trussMat);
    pillar.position.set(corners[i][0], stageH + trussHeight / 2, corners[i][1]);
    this.group.add(pillar);
  }

  var topBeam = new THREE.Mesh(new THREE.BoxGeometry(stageW, 0.5, stageD), trussMat);
  topBeam.position.set(0, stageH + trussHeight, stageZ);
  this.group.add(topBeam);

  // LED Videotron Backdrop (Jika stageTier >= 2)
  if (stageTier >= 2) {
    var ledW = stageW * (stageTier >= 3 ? 0.88 : 0.65);
    var ledH = trussHeight * 0.68;
    var ledGeo = new THREE.PlaneGeometry(ledW, ledH);
    var ledMat = new THREE.MeshBasicMaterial({
      color: this.lightColor,
      transparent: true,
      opacity: 0.78
    });
    this.ledScreenMesh = new THREE.Mesh(ledGeo, ledMat);
    this.ledScreenMesh.position.set(0, stageH + ledH / 2 + 0.6, stageZ - stageD / 2 + 0.6);
    this.group.add(this.ledScreenMesh);
  }

  // 4. Sound System Line Array (Kiri & Kanan Panggung)
  var arrayCount = 2 + soundTier * 2;
  var speakerMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.3, metalness: 0.7 });
  var sides = [-1, 1];
  for (var s = 0; s < sides.length; s++) {
    var sideX = sides[s] * (stageW / 2 + 1.3);
    for (var b = 0; b < arrayCount; b++) {
      var box = new THREE.Mesh(new THREE.BoxGeometry(1.1 + soundTier * 0.15, 0.52, 0.85), speakerMat);
      box.position.set(sideX, stageH + trussHeight - 1.2 - b * 0.58, stageZ + stageD / 2 - 0.5);
      box.rotation.x = b * 0.04;
      this.group.add(box);
    }
  }

  // 5. Moving Head Light Beams (Jumlah meningkat sesuai lightingTier)
  var beamCount = 2 + lightingTier * 2;
  var beamGeo = new THREE.ConeGeometry(1.8, 16, 16, 1, true);
  beamGeo.translate(0, -8, 0);
  var beamMat = new THREE.MeshBasicMaterial({
    color: this.lightColor,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  for (var l = 0; l < beamCount; l++) {
    var ratio = beamCount > 1 ? l / (beamCount - 1) - 0.5 : 0;
    var beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.position.set(ratio * (stageW * 0.85), stageH + trussHeight - 0.3, stageZ + stageD / 2 - 0.4);
    this.group.add(beamMesh);
    this.beams.push({
      mesh: beamMesh,
      phase: l * 0.9
    });
  }

  return {
    stageY: stageH,
    stageZ: stageZ,
    stageW: stageW,
    stageD: stageD,
    arenaW: w,
    arenaD: d
  };
};

VenueBuilder.prototype.triggerPyro = function () {
  var colors = [0xf43f5e, 0xf59e0b, 0x38bdf8, 0xa855f7, 0x10b981];
  for (var i = 0; i < 36; i++) {
    var pGeo = new THREE.SphereGeometry(0.18, 6, 6);
    var pMat = new THREE.MeshBasicMaterial({
      color: colors[i % colors.length]
    });
    var particle = new THREE.Mesh(pGeo, pMat);
    particle.position.set((Math.random() - 0.5) * 14, 9 + Math.random() * 5, -12 + (Math.random() - 0.5) * 6);
    this.group.add(particle);
    this.pyroParticles.push({
      mesh: particle,
      vx: (Math.random() - 0.5) * 10,
      vy: 4 + Math.random() * 7,
      vz: (Math.random() - 0.5) * 10,
      life: 1.4
    });
  }
};

VenueBuilder.prototype.update = function (elapsed, dt) {
  var speed = this.isLiveMode ? 2.8 : 1.1;
  for (var i = 0; i < this.beams.length; i++) {
    var b = this.beams[i];
    b.mesh.rotation.z = Math.sin(elapsed * speed + b.phase) * 0.55;
    b.mesh.rotation.x = 0.35 + Math.cos(elapsed * (speed * 0.8) + b.phase) * 0.3;
  }

  if (this.ledScreenMesh && this.isLiveMode) {
    var pulse = 0.65 + Math.sin(elapsed * 6) * 0.25;
    this.ledScreenMesh.material.opacity = pulse;
  }

  for (var j = this.pyroParticles.length - 1; j >= 0; j--) {
    var p = this.pyroParticles[j];
    p.life -= dt;
    p.vy -= 9.8 * dt;
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y += p.vy * dt;
    p.mesh.position.z += p.vz * dt;
    p.mesh.scale.setScalar(Math.max(0.01, p.life));
    if (p.life <= 0) {
      this.group.remove(p.mesh);
      this.pyroParticles.splice(j, 1);
    }
  }
};

export { VenueBuilder };
