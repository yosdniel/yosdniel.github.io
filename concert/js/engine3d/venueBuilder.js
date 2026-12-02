import * as THREE from 'https://esm.sh/three@0.160.0';

function VenueBuilder(scene) {
  this.scene = scene;
  this.rootGroup = new THREE.Group();
  this.scene.add(this.rootGroup);

  this.spotlights = [];
  this.pyroParticles = [];
  this.isLiveMode = false;

  this.ledCanvas = document.createElement('canvas');
  this.ledCanvas.width = 512;
  this.ledCanvas.height = 256;
  this.ledCtx = this.ledCanvas.getContext('2d');
  this.ledTexture = new THREE.CanvasTexture(this.ledCanvas);
  this.ledAccentHex = '#38bdf8';
  this.venueTitle = 'STAGECRAFT 3D';
}

VenueBuilder.prototype.clear = function () {
  while (this.rootGroup.children.length > 0) {
    var obj = this.rootGroup.children[0];
    this.rootGroup.remove(obj);
  }
  this.spotlights = [];
  this.pyroParticles = [];
};

VenueBuilder.prototype._createTrussColumn = function (height, material) {
  var group = new THREE.Group();
  var offset = 0.22;
  var chordGeo = new THREE.CylinderGeometry(0.045, 0.045, height, 6);

  var corners = [
    [-offset, -offset],
    [offset, -offset],
    [-offset, offset],
    [offset, offset]
  ];
  for (var i = 0; i < corners.length; i++) {
    var c = new THREE.Mesh(chordGeo, material);
    c.position.set(corners[i][0], 0, corners[i][1]);
    c.castShadow = true;
    group.add(c);
  }

  var steps = Math.max(3, Math.floor(height / 1.1));
  var stepH = height / steps;
  var braceGeo = new THREE.BoxGeometry(offset * 2.1, 0.04, 0.04);
  for (var s = 0; s <= steps; s++) {
    var y = -height / 2 + s * stepH;
    var b1 = new THREE.Mesh(braceGeo, material);
    b1.position.set(0, y, offset);
    var b2 = new THREE.Mesh(braceGeo, material);
    b2.position.set(0, y, -offset);
    var b3 = new THREE.Mesh(braceGeo, material);
    b3.rotation.y = Math.PI / 2;
    b3.position.set(offset, y, 0);
    var b4 = new THREE.Mesh(braceGeo, material);
    b4.rotation.y = Math.PI / 2;
    b4.position.set(-offset, y, 0);
    group.add(b1, b2, b3, b4);
  }
  return group;
};

VenueBuilder.prototype._createTree = function (x, z, scale) {
  var tree = new THREE.Group();
  var trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18 * scale, 0.28 * scale, 2.2 * scale, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 })
  );
  trunk.position.y = 1.1 * scale - 0.6;
  trunk.castShadow = true;
  tree.add(trunk);

  var foliageMat1 = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75 });
  var foliageMat2 = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.7 });

  var crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45 * scale, 1), foliageMat1);
  crown1.position.set(0, 2.6 * scale - 0.6, 0);
  crown1.castShadow = true;

  var crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05 * scale, 1), foliageMat2);
  crown2.position.set(0.45 * scale, 3.3 * scale - 0.6, 0.25 * scale);
  crown2.castShadow = true;

  tree.add(crown1, crown2);
  tree.position.set(x, 0, z);
  this.rootGroup.add(tree);
};

VenueBuilder.prototype._createFnbBooth = function (x, z, rotY, canopyHex, labelText) {
  var booth = new THREE.Group();

  // Meja konter & dinding belakang tenda
  var counterMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  var counter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.05, 1.4), counterMat);
  counter.position.set(0, 0.52 - 0.6, 0.45);
  counter.castShadow = true;
  booth.add(counter);

  var backWall = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 2.3, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
  );
  backWall.position.set(0, 1.15 - 0.6, -0.85);
  booth.add(backWall);

  // 4 Tiang tenda besi
  var poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7 });
  var poleGeo = new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6);
  var pCoords = [[-1.5, -0.8], [1.5, -0.8], [-1.5, 1.05], [1.5, 1.05]];
  for (var i = 0; i < pCoords.length; i++) {
    var p = new THREE.Mesh(poleGeo, poleMat);
    p.position.set(pCoords[i][0], 1.3 - 0.6, pCoords[i][1]);
    booth.add(p);
  }

  // Atap kanopi piramida warna-warni
  var canopyMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(canopyHex), roughness: 0.45 });
  var canopy = new THREE.Mesh(new THREE.ConeGeometry(2.45, 0.95, 4), canopyMat);
  canopy.position.set(0, 2.95 - 0.6, 0.12);
  canopy.rotation.y = Math.PI / 4;
  canopy.castShadow = true;
  booth.add(canopy);

  // Papan nama menu / F&B bercahaya
  var signCanvas = document.createElement('canvas');
  signCanvas.width = 256;
  signCanvas.height = 64;
  var ctx = signCanvas.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = canopyHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 58);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(labelText, 128, 41);

  var signTex = new THREE.CanvasTexture(signCanvas);
  var signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.55, 0.12),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  signBoard.position.set(0, 2.35 - 0.6, 1.1);
  booth.add(signBoard);

  // Lampu hangat di dalam booth
  var warmBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  warmBulb.position.set(0, 2.25 - 0.6, 0.2);
  booth.add(warmBulb);

  booth.position.set(x, 0, z);
  booth.rotation.y = rotY;
  this.rootGroup.add(booth);
};

VenueBuilder.prototype._createFoodTruck = function (x, z, rotY, bodyHex) {
  var truck = new THREE.Group();
  var bodyMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(bodyHex), roughness: 0.35, metalness: 0.3 });
  var darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });

  var cabin = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.3, 2.1), bodyMat);
  cabin.position.set(0, 1.45 - 0.6, 0);
  cabin.castShadow = true;
  truck.add(cabin);

  var windowPane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.95),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  windowPane.position.set(-0.3, 1.55 - 0.6, 1.07);
  truck.add(windowPane);

  var wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 12);
  var wCoords = [[-1.5, 1.0], [1.5, 1.0], [-1.5, -1.0], [1.5, -1.0]];
  for (var i = 0; i < wCoords.length; i++) {
    var w = new THREE.Mesh(wheelGeo, darkMat);
    w.rotation.x = Math.PI / 2;
    w.position.set(wCoords[i][0], 0.42 - 0.6, wCoords[i][1]);
    truck.add(w);
  }

  truck.position.set(x, 0, z);
  truck.rotation.y = rotY;
  this.rootGroup.add(truck);
};

VenueBuilder.prototype._createArenaFloorTexture = function (baseHex, accentHex) {
  var canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  var ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 2;
  for (var i = 0; i <= 512; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.fillRect(226, 0, 60, 512);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(226, 0, 60, 512);

  var tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
};

VenueBuilder.prototype._updateLedCanvas = function (elapsed) {
  var ctx = this.ledCtx;
  var w = this.ledCanvas.width;
  var h = this.ledCanvas.height;

  var grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#070b19');
  grad.addColorStop(0.5, '#172554');
  grad.addColorStop(1, '#070b19');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  var bars = 32;
  var barW = (w - 40) / bars;
  var speed = this.isLiveMode ? 7.5 : 2.2;
  for (var i = 0; i < bars; i++) {
    var wave = Math.abs(Math.sin(elapsed * speed + i * 0.45) * Math.cos(elapsed * 2.1 - i * 0.25));
    var bh = 18 + wave * (h * (this.isLiveMode ? 0.68 : 0.36));
    var bx = 20 + i * barW;
    var by = h - 18 - bh;

    var barGrad = ctx.createLinearGradient(0, by, 0, h - 18);
    barGrad.addColorStop(0, '#f43f5e');
    barGrad.addColorStop(0.5, this.ledAccentHex);
    barGrad.addColorStop(1, '#38bdf8');
    ctx.fillStyle = barGrad;
    ctx.fillRect(bx + 2, by, barW - 5, bh);
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(this.venueTitle.toUpperCase(), w / 2, 42);

  this.ledTexture.needsUpdate = true;
};

VenueBuilder.prototype.buildArena = function (opts) {
  this.clear();

  var venue = opts.venue || {};
  var stageTier = opts.stageTier || 1;
  var soundTier = opts.soundTier || 1;
  var lightingTier = opts.lightingTier || 1;
  var lightColorHex = opts.lightColorHex || '#38bdf8';

  this.ledAccentHex = lightColorHex;
  this.venueTitle = venue.name || 'STAGECRAFT LIVE';

  var arenaW = Number(venue.arena_width || 26);
  var arenaD = Number(venue.arena_depth || 34);
  var floorColorHex = venue.floor_color_hex || '#131c31';
  var accentColorHex = venue.accent_color_hex || '#38bdf8';
  var accentColor = new THREE.Color(accentColorHex);
  var lightColor = new THREE.Color(lightColorHex);

  // 1. Lantai Arena Konser
  var floorTex = this._createArenaFloorTexture(floorColorHex, accentColorHex);
  var floorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(arenaW + 10, 0.6, arenaD + 12),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.58, metalness: 0.22 })
  );
  floorMesh.position.set(0, -0.3, 4);
  floorMesh.receiveShadow = true;
  this.rootGroup.add(floorMesh);

  // 2. Plaza Paving Kawasan Festival di Luar Arena (Tempat Stand F&B)
  var plazaMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(arenaW + 38, arenaD + 38),
    new THREE.MeshStandardMaterial({ color: 0x262e3d, roughness: 0.85 })
  );
  plazaMesh.rotation.x = -Math.PI / 2;
  plazaMesh.position.set(0, -0.60, 4);
  plazaMesh.receiveShadow = true;
  this.rootGroup.add(plazaMesh);

  // 3. Zona Bazar & Stand F&B di Kiri, Kanan, dan Belakang Plaza
  var leftBoothX = -arenaW / 2 - 8.5;
  var rightBoothX = arenaW / 2 + 8.5;
  this._createFnbBooth(leftBoothX, -8, Math.PI / 2, '#f97316', 'KOPI & ES TEH');
  this._createFnbBooth(leftBoothX, 0, Math.PI / 2, '#ef4444', 'AYAM GEPREK');
  this._createFnbBooth(leftBoothX, 8, Math.PI / 2, '#eab308', 'BURGER & FRIES');
  this._createFoodTruck(leftBoothX - 0.5, 16, Math.PI / 2, '#0ea5e9');

  this._createFnbBooth(rightBoothX, -8, -Math.PI / 2, '#10b981', 'MERCH & KAOS');
  this._createFnbBooth(rightBoothX, 0, -Math.PI / 2, '#8b5cf6', 'BOBA & SNACK');
  this._createFnbBooth(rightBoothX, 8, -Math.PI / 2, '#ec4899', 'DIMSUM & MIE');
  this._createFoodTruck(rightBoothX + 0.5, 16, -Math.PI / 2, '#f43f5e');

  // 4. Pepohonan Rindang Mengelilingi Kompleks Festival
  var treePositions = [
    [-arenaW / 2 - 14, -16, 1.2], [-arenaW / 2 - 15, -4, 1.0], [-arenaW / 2 - 14, 10, 1.3], [-arenaW / 2 - 15, 22, 1.1],
    [arenaW / 2 + 14, -16, 1.1], [arenaW / 2 + 15, -4, 1.3], [arenaW / 2 + 14, 10, 1.0], [arenaW / 2 + 15, 22, 1.2],
    [-16, arenaD / 2 + 12, 1.2], [-8, arenaD / 2 + 12, 1.0], [8, arenaD / 2 + 12, 1.1], [16, arenaD / 2 + 12, 1.25],
    [-18, -arenaD / 2 - 10, 1.3], [0, -arenaD / 2 - 11, 1.2], [18, -arenaD / 2 - 10, 1.3]
  ];
  for (var t = 0; t < treePositions.length; t++) {
    this._createTree(treePositions[t][0], treePositions[t][1], treePositions[t][2]);
  }

  // 5. Gerbang Masuk Festival (Welcome Gate) di Sisi Selatan Arena
  var gateZ = arenaD / 2 + 6.5;
  var barrierMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 });
  var neonTrimMat = new THREE.MeshBasicMaterial({ color: accentColor });

  var gatePillarL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.2, 0.9), barrierMat);
  gatePillarL.position.set(-4.5, 2.0, gateZ);
  var gatePillarR = gatePillarL.clone();
  gatePillarR.position.x = 4.5;
  var gateArch = new THREE.Mesh(new THREE.BoxGeometry(10.2, 1.1, 1.0), barrierMat);
  gateArch.position.set(0, 4.8, gateZ);
  var gateNeon = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.22, 1.06), neonTrimMat);
  gateNeon.position.set(0, 4.3, gateZ);
  this.rootGroup.add(gatePillarL, gatePillarR, gateArch, gateNeon);

  // 6. Dinding Pembatas & Tiang Lampu Sorot Arena
  var sideWallGeo = new THREE.BoxGeometry(0.45, 1.35, arenaD + 6);
  var leftWall = new THREE.Mesh(sideWallGeo, barrierMat);
  leftWall.position.set(-arenaW / 2 - 1.2, 0.65, 4);
  var rightWall = leftWall.clone();
  rightWall.position.x = arenaW / 2 + 1.2;
  this.rootGroup.add(leftWall, rightWall);

  var poleGeo = new THREE.CylinderGeometry(0.1, 0.14, 7.5, 8);
  var lampHeadGeo = new THREE.BoxGeometry(0.7, 0.35, 0.5);
  var lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  for (var side = -1; side <= 1; side += 2) {
    for (var zStep = -6; zStep <= 16; zStep += 11) {
      var px = side * (arenaW / 2 + 0.8);
      var pole = new THREE.Mesh(poleGeo, barrierMat);
      pole.position.set(px, 3.75, zStep);
      var lamp = new THREE.Mesh(lampHeadGeo, lampGlowMat);
      lamp.position.set(px - side * 0.3, 7.4, zStep);
      lamp.rotation.z = side * 0.45;
      this.rootGroup.add(pole, lamp);
    }
  }

  // 7. Panggung Utama + Tangga + Monitor Wedge + Barikade Mojo
  var stageW = Math.min(arenaW - 2, 12 + stageTier * 4.2);
  var stageD = 7.5 + stageTier * 1.4;
  var stageH = 1.45 + stageTier * 0.32;
  var stageZ = -arenaD / 2 + 2.5;

  var deckMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.55 });
  var deckMesh = new THREE.Mesh(new THREE.BoxGeometry(stageW, stageH, stageD), deckMat);
  deckMesh.position.set(0, stageH / 2, stageZ);
  deckMesh.castShadow = true;
  deckMesh.receiveShadow = true;
  this.rootGroup.add(deckMesh);

  var riserMesh = new THREE.Mesh(new THREE.BoxGeometry(stageW * 0.36, 0.45, stageD * 0.38), barrierMat);
  riserMesh.position.set(0, stageH + 0.22, stageZ - stageD * 0.16);
  this.rootGroup.add(riserMesh);

  var trimMesh = new THREE.Mesh(new THREE.BoxGeometry(stageW + 0.14, 0.16, stageD + 0.14), neonTrimMat);
  trimMesh.position.set(0, stageH - 0.06, stageZ);
  this.rootGroup.add(trimMesh);

  for (var st = 0; st < 4; st++) {
    var stepMesh = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.28, 0.55), barrierMat);
    stepMesh.position.set(stageW / 2 + 0.85, (st + 1) * (stageH / 4) - 0.14, stageZ + st * 0.45 - 0.5);
    this.rootGroup.add(stepMesh);
  }

  var wedgeGeo = new THREE.BoxGeometry(0.85, 0.36, 0.55);
  var wedgeMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.6 });
  for (var wIdx = -2; wIdx <= 2; wIdx++) {
    var wedge = new THREE.Mesh(wedgeGeo, wedgeMat);
    wedge.position.set(wIdx * (stageW * 0.18), stageH + 0.18, stageZ + stageD / 2 - 0.45);
    wedge.rotation.x = 0.35;
    this.rootGroup.add(wedge);
  }

  var mojoZ = stageZ + stageD / 2 + 1.8;
  var mojoMesh = new THREE.Mesh(new THREE.BoxGeometry(stageW + 2, 1.05, 0.18), barrierMat);
  mojoMesh.position.set(0, 0.52, mojoZ);
  this.rootGroup.add(mojoMesh);

  // 8. Pilar Truss Metalik Berongga & Atap Rigging
  var rigH = 6.6 + stageTier * 1.5;
  var trussMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.22 });

  var corners = [
    [-stageW / 2 + 0.4, stageZ - stageD / 2 + 0.4],
    [stageW / 2 - 0.4, stageZ - stageD / 2 + 0.4],
    [-stageW / 2 + 0.4, stageZ + stageD / 2 - 0.4],
    [stageW / 2 - 0.4, stageZ + stageD / 2 - 0.4]
  ];
  for (var i = 0; i < corners.length; i++) {
    var trussCol = this._createTrussColumn(rigH, trussMat);
    trussCol.position.set(corners[i][0], stageH + rigH / 2, corners[i][1]);
    this.rootGroup.add(trussCol);
  }

  var roofFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.28 });
  var roofMesh = new THREE.Mesh(new THREE.BoxGeometry(stageW + 0.8, 0.48, stageD + 0.8), roofFrameMat);
  roofMesh.position.set(0, stageH + rigH, stageZ);
  this.rootGroup.add(roofMesh);

  var fasciaMesh = new THREE.Mesh(
    new THREE.BoxGeometry(stageW + 0.9, 0.65, 0.2),
    new THREE.MeshStandardMaterial({ color: accentColor, emissive: accentColor, emissiveIntensity: 0.35 })
  );
  fasciaMesh.position.set(0, stageH + rigH + 0.1, stageZ + stageD / 2 + 0.35);
  this.rootGroup.add(fasciaMesh);

  // 9. Layar LED Backdrop Equalizer Dinamis
  this._updateLedCanvas(0);
  var screenW = stageW * 0.76;
  var screenH = rigH * 0.64;
  var screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(screenW, screenH),
    new THREE.MeshBasicMaterial({ map: this.ledTexture, side: THREE.DoubleSide })
  );
  screenMesh.position.set(0, stageH + screenH / 2 + 0.75, stageZ - stageD / 2 + 0.65);
  this.rootGroup.add(screenMesh);

  // 10. Menara Line-Array + Subwoofer Ground Stack
  var speakerCount = 3 + soundTier * 2;
  var spkGeo = new THREE.BoxGeometry(1.15 + soundTier * 0.18, 0.58, 0.85);
  var spkMat = new THREE.MeshStandardMaterial({ color: 0x0b0f19, roughness: 0.45, metalness: 0.5 });
  var subGeo = new THREE.BoxGeometry(1.6, 1.3, 1.3);

  for (var sSide = -1; sSide <= 1; sSide += 2) {
    var xPos = sSide * (stageW / 2 + 1.35);
    for (var s = 0; s < speakerCount; s++) {
      var spk = new THREE.Mesh(spkGeo, spkMat);
      spk.position.set(xPos, stageH + rigH - 1.1 - s * 0.64, stageZ + stageD / 4);
      spk.rotation.x = s * 0.04;
      this.rootGroup.add(spk);
    }
    var sub = new THREE.Mesh(subGeo, spkMat);
    sub.position.set(xPos, 0.65, stageZ + stageD / 2 - 0.3);
    this.rootGroup.add(sub);
  }

  // 11. Lampu Sorot Moving Head + Volumetric Beam
  var beamCount = 3 + lightingTier * 2;
  for (var b = 0; b < beamCount; b++) {
    var ratio = beamCount === 1 ? 0 : (b / (beamCount - 1)) * 2 - 1;
    var bx = ratio * (stageW * 0.42);

    var spot = new THREE.SpotLight(lightColor, 8 + lightingTier * 3.5, 60, Math.PI / 5.5, 0.5, 1);
    spot.position.set(bx, stageH + rigH - 0.3, stageZ + stageD / 2 - 0.4);
    spot.target.position.set(bx * 0.65, 1, stageZ + 9);
    this.rootGroup.add(spot);
    this.rootGroup.add(spot.target);

    var coneGeo = new THREE.ConeGeometry(2.2, 16, 16, 1, true);
    var coneMat = new THREE.MeshBasicMaterial({
      color: lightColor,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    var coneMesh = new THREE.Mesh(coneGeo, coneMat);
    coneMesh.position.set(bx, stageH + rigH - 8, stageZ + 3.4);
    coneMesh.rotation.x = -0.35;
    this.rootGroup.add(coneMesh);

    this.spotlights.push({
      light: spot,
      cone: coneMesh,
      baseX: bx,
      phase: b * 1.15
    });
  }

  // 12. Tenda & Meja Konsol FOH
  var fohZ = arenaD / 2 - 1.2;
  var fohDesk = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.15, 2.0), deckMat);
  fohDesk.position.set(0, 0.58, fohZ);
  this.rootGroup.add(fohDesk);

  var fohRoof = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.25, 2.8), roofFrameMat);
  fohRoof.position.set(0, 3.4, fohZ);
  this.rootGroup.add(fohRoof);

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
  var sparkGeo = new THREE.SphereGeometry(0.16, 6, 6);
  for (var i = 0; i < 42; i++) {
    var sparkMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xf59e0b : 0xf43f5e
    });
    var mesh = new THREE.Mesh(sparkGeo, sparkMat);
    mesh.position.set((Math.random() - 0.5) * 14, 2.2, -10 + (Math.random() - 0.5) * 4);
    this.rootGroup.add(mesh);

    this.pyroParticles.push({
      mesh: mesh,
      vx: (Math.random() - 0.5) * 8.5,
      vy: 7.5 + Math.random() * 9.5,
      vz: (Math.random() - 0.5) * 6,
      life: 1.2 + Math.random() * 0.6
    });
  }
};

VenueBuilder.prototype.update = function (elapsed, dt) {
  var speed = this.isLiveMode ? 2.6 : 0.9;
  this._updateLedCanvas(elapsed);

  for (var i = 0; i < this.spotlights.length; i++) {
    var item = this.spotlights[i];
    var swing = Math.sin(elapsed * speed + item.phase) * 0.38;
    item.cone.rotation.z = swing;
    item.light.target.position.x = item.baseX + swing * 12;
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
