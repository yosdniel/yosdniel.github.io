import * as THREE from 'https://esm.sh/three@0.160.0';

function VenueBuilder(scene) {
  this.scene = scene;
  this.rootGroup = new THREE.Group();
  this.scene.add(this.rootGroup);

  this.spotlights = [];
  this.pixelBars = [];
  this.pyroParticles = [];
  this.isLiveMode = false;

  this.ledCanvas = document.createElement('canvas');
  this.ledCanvas.width = 1024;
  this.ledCanvas.height = 512;
  this.ledCtx = this.ledCanvas.getContext('2d');
  this.ledTexture = new THREE.CanvasTexture(this.ledCanvas);
  this.ledTexture.anisotropy = 4;

  this.sideLedCanvas = document.createElement('canvas');
  this.sideLedCanvas.width = 256;
  this.sideLedCanvas.height = 512;
  this.sideLedCtx = this.sideLedCanvas.getContext('2d');
  this.sideLedTexture = new THREE.CanvasTexture(this.sideLedCanvas);

  this.ledAccentHex = '#38bdf8';
  this.venueTitle = 'STAGECRAFT 3D';
  this.texCache = {};
}

VenueBuilder.prototype.clear = function () {
  while (this.rootGroup.children.length > 0) {
    this.rootGroup.remove(this.rootGroup.children[0]);
  }
  this.spotlights = [];
  this.pixelBars = [];
  this.pyroParticles = [];
};

/* ============================================================================
   1. PROCEDURAL PBR TEXTURES
   ============================================================================ */

VenueBuilder.prototype._getWoodDeckTexture = function () {
  if (this.texCache.wood) return this.texCache.wood;
  var c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  var ctx = c.getContext('2d');

  ctx.fillStyle = '#452715';
  ctx.fillRect(0, 0, 512, 512);

  var plankH = 32;
  var tones = ['#52301b', '#3d2212', '#5c3720', '#4a2b18'];
  for (var y = 0; y < 512; y += plankH) {
    ctx.fillStyle = tones[(y / plankH) % tones.length];
    ctx.fillRect(0, y + 1, 512, plankH - 2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, y, 512, 2);
  }
  var tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 10);
  this.texCache.wood = tex;
  return tex;
};

VenueBuilder.prototype._getPavingTexture = function () {
  if (this.texCache.paving) return this.texCache.paving;
  var c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  var ctx = c.getContext('2d');

  ctx.fillStyle = '#1e2533';
  ctx.fillRect(0, 0, 512, 512);

  var rows = 16;
  var cols = 8;
  var bw = 512 / cols;
  var bh = 512 / rows;
  var shades = ['#273043', '#2e384d', '#232b3b', '#333e54'];

  for (var r = 0; r < rows; r++) {
    var offsetX = (r % 2) * (bw * 0.5);
    for (var col = -1; col <= cols; col++) {
      var x = col * bw + offsetX;
      var y = r * bh;
      ctx.fillStyle = shades[(r * 7 + col * 3 + 16) % shades.length];
      ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(x + 2, y + 2, bw - 4, 2);
    }
  }
  var tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  this.texCache.paving = tex;
  return tex;
};

VenueBuilder.prototype._getSpeakerGrillTexture = function () {
  if (this.texCache.grill) return this.texCache.grill;
  var c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  var ctx = c.getContext('2d');

  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#1e293b';
  for (var y = 4; y < 128; y += 6) {
    for (var x = 4; x < 256; x += 6) {
      ctx.beginPath();
      ctx.arc(x + ((y / 6) % 2) * 3, y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 122);

  var tex = new THREE.CanvasTexture(c);
  this.texCache.grill = tex;
  return tex;
};

VenueBuilder.prototype._createArenaFloorTexture = function (baseHex, accentHex, venueTier) {
  if (venueTier === 1) {
    return this._getWoodDeckTexture();
  }

  var canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  var ctx = canvas.getContext('2d');

  ctx.fillStyle = venueTier === 4 ? '#0f291e' : baseHex;
  ctx.fillRect(0, 0, 1024, 1024);

  if (venueTier === 4) {
    // Tekstur rumput lapangan stadion + pelindung lantai konser putih-abu di tengah
    for (var i = 0; i < 5000; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(34, 197, 94, 0.14)' : 'rgba(6, 78, 59, 0.25)';
      ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 3, 4);
    }
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(140, 80, 744, 860);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 5;
    ctx.strokeRect(140, 80, 744, 860);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2;
    for (var g = 0; g <= 1024; g += 64) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, 1024);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(1024, g);
      ctx.stroke();
    }
  }

  // Koridor FOH tengah
  ctx.fillStyle = venueTier === 2 ? 'rgba(159, 18, 57, 0.65)' : 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(468, 0, 88, 1024);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(468, 0, 88, 1024);

  var tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
};

/* ============================================================================
   2. KOMPONEN PENDUKUNG (Truss, Pohon, F&B, Food Truck, Tribun Stadion)
   ============================================================================ */

VenueBuilder.prototype._createTrussColumn = function (height, material) {
  var group = new THREE.Group();
  var offset = 0.24;
  var chordGeo = new THREE.CylinderGeometry(0.042, 0.042, height, 8);
  var corners = [[-offset, -offset], [offset, -offset], [-offset, offset], [offset, offset]];
  for (var i = 0; i < corners.length; i++) {
    var c = new THREE.Mesh(chordGeo, material);
    c.position.set(corners[i][0], 0, corners[i][1]);
    c.castShadow = true;
    group.add(c);
  }

  var steps = Math.max(4, Math.floor(height / 0.85));
  var stepH = height / steps;
  var diagLen = Math.sqrt(Math.pow(offset * 2, 2) + Math.pow(stepH, 2));
  var angle = Math.atan2(stepH, offset * 2);
  var horizGeo = new THREE.CylinderGeometry(0.022, 0.022, offset * 2, 6);
  var diagGeo = new THREE.CylinderGeometry(0.02, 0.02, diagLen, 6);

  for (var s = 0; s < steps; s++) {
    var yMid = -height / 2 + (s + 0.5) * stepH;
    var yBot = -height / 2 + s * stepH;
    var flip = s % 2 === 0 ? 1 : -1;

    var hFront = new THREE.Mesh(horizGeo, material);
    hFront.rotation.z = Math.PI / 2;
    hFront.position.set(0, yBot, offset);
    var hBack = hFront.clone();
    hBack.position.z = -offset;

    var dFront = new THREE.Mesh(diagGeo, material);
    dFront.rotation.z = (Math.PI / 2 - angle) * flip;
    dFront.position.set(0, yMid, offset);
    var dBack = new THREE.Mesh(diagGeo, material);
    dBack.rotation.z = (Math.PI / 2 - angle) * -flip;
    dBack.position.set(0, yMid, -offset);

    group.add(hFront, hBack, dFront, dBack);
  }
  return group;
};

VenueBuilder.prototype._createHorizontalTruss = function (length, material) {
  var col = this._createTrussColumn(length, material);
  col.rotation.z = Math.PI / 2;
  return col;
};

VenueBuilder.prototype._createTree = function (x, z, scale) {
  var tree = new THREE.Group();
  var trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16 * scale, 0.30 * scale, 2.5 * scale, 10),
    new THREE.MeshStandardMaterial({ color: 0x4a2e1b, roughness: 0.92 })
  );
  trunk.position.y = 1.25 * scale - 0.6;
  trunk.castShadow = true;
  tree.add(trunk);

  var leafColors = [0x14532d, 0x166534, 0x15803d, 0x22c55e];
  var clusters = [[0, 2.75, 0, 1.45], [-0.65, 2.45, 0.45, 1.05], [0.68, 2.55, -0.35, 1.12], [0.15, 3.45, 0.15, 1.08]];
  for (var i = 0; i < clusters.length; i++) {
    var cl = clusters[i];
    var mesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(cl[3] * scale, 1),
      new THREE.MeshStandardMaterial({ color: leafColors[i], roughness: 0.78, flatShading: true })
    );
    mesh.position.set(cl[0] * scale, cl[1] * scale - 0.6, cl[2] * scale);
    mesh.castShadow = true;
    tree.add(mesh);
  }
  tree.position.set(x, 0, z);
  this.rootGroup.add(tree);
};

VenueBuilder.prototype._createFnbBooth = function (x, z, rotY, canopyHex, labelText, subText) {
  var booth = new THREE.Group();
  var woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 });
  var whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  var darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.4 });

  var counterBody = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.98, 1.25), woodMat);
  counterBody.position.set(0, 0.49 - 0.6, 0.52);
  counterBody.castShadow = true;

  var counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.52, 0.08, 1.38), whiteMat);
  counterTop.position.set(0, 1.02 - 0.6, 0.52);

  var backWall = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.35, 0.14), darkMetal);
  backWall.position.set(0, 1.18 - 0.6, -0.95);

  var canopyMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(canopyHex), roughness: 0.5 });
  var canopy = new THREE.Mesh(new THREE.ConeGeometry(2.65, 0.95, 4), canopyMat);
  canopy.position.set(0, 3.05 - 0.6, 0.12);
  canopy.rotation.y = Math.PI / 4;
  canopy.castShadow = true;

  var signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 128;
  var ctx = signCanvas.getContext('2d');
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = canopyHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 38px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(labelText, 256, 58);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(subText || 'OPEN', 256, 98);

  var signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(2.75, 0.68, 0.12),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(signCanvas) })
  );
  signBoard.position.set(0, 2.38 - 0.6, 1.24);

  var poleGeo = new THREE.CylinderGeometry(0.045, 0.045, 2.65, 8);
  var pCoords = [[-1.62, -0.9], [1.62, -0.9], [-1.62, 1.15], [1.62, 1.15]];
  for (var i = 0; i < pCoords.length; i++) {
    var p = new THREE.Mesh(poleGeo, darkMetal);
    p.position.set(pCoords[i][0], 1.32 - 0.6, pCoords[i][1]);
    booth.add(p);
  }

  booth.add(counterBody, counterTop, backWall, canopy, signBoard);
  booth.position.set(x, 0, z);
  booth.rotation.y = rotY;
  this.rootGroup.add(booth);
};

VenueBuilder.prototype._createFoodTruck = function (x, z, rotY, bodyHex, brandText) {
  var truck = new THREE.Group();
  var bodyMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(bodyHex), roughness: 0.28, metalness: 0.35 });
  var chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.15 });
  var tireMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.85 });

  var rearBox = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.35, 2.15), bodyMat);
  rearBox.position.set(-0.55, 1.52 - 0.6, 0);
  var frontCab = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.85, 2.08), bodyMat);
  frontCab.position.set(1.95, 1.28 - 0.6, 0);
  var serviceWindow = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 1.02), new THREE.MeshBasicMaterial({ color: 0xfef9c3 }));
  serviceWindow.position.set(-0.55, 1.62 - 0.6, 1.09);

  var signCanvas = document.createElement('canvas');
  signCanvas.width = 256;
  signCanvas.height = 64;
  var ctx = signCanvas.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(brandText || 'STREET BITES', 128, 42);

  var roofSign = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 0.16), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(signCanvas) }));
  roofSign.position.set(-0.55, 2.95 - 0.6, 0.6);

  var tireGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.34, 16);
  var wCoords = [[-1.55, 0.98], [1.65, 0.98], [-1.55, -0.98], [1.65, -0.98]];
  for (var i = 0; i < wCoords.length; i++) {
    var tire = new THREE.Mesh(tireGeo, tireMat);
    tire.rotation.x = Math.PI / 2;
    tire.position.set(wCoords[i][0], 0.44 - 0.6, wCoords[i][1]);
    truck.add(tire);
  }

  truck.add(rearBox, frontCab, serviceWindow, roofSign);
  truck.position.set(x, 0, z);
  truck.rotation.y = rotY;
  this.rootGroup.add(truck);
};

VenueBuilder.prototype._createFestoonString = function (x1, y1, z1, x2, y2, z2, bulbCount) {
  var points = [];
  var segments = bulbCount * 2;
  for (var i = 0; i <= segments; i++) {
    var t = i / segments;
    var sag = Math.sin(t * Math.PI) * 0.75;
    points.push(new THREE.Vector3(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t - sag, z1 + (z2 - z1) * t));
  }
  var curve = new THREE.CatmullRomCurve3(points);
  this.rootGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.02, 5, false), new THREE.MeshBasicMaterial({ color: 0x1e293b })));

  var bulbGeo = new THREE.SphereGeometry(0.085, 8, 8);
  for (var b = 1; b < bulbCount; b++) {
    var pt = curve.getPoint(b / bulbCount);
    var bulb = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: b % 2 === 0 ? 0xfef08a : 0xfed7aa }));
    bulb.position.set(pt.x, pt.y - 0.07, pt.z);
    this.rootGroup.add(bulb);
  }
};

/* ============================================================================
   3. ARSITEKTUR KHUSUS TIAP TIER VENUE
   ============================================================================ */

VenueBuilder.prototype._buildTier1CafeRooftop = function (arenaW, arenaD, accentColor) {
  // Pagar kaca balkon kafe + tanaman pot + meja-kursi santai di area belakang
  var railMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.25 });
  var glassMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.28, roughness: 0.1 });

  var wallL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.15, arenaD + 8), glassMat);
  wallL.position.set(-arenaW / 2 - 1.5, 0.55, 4);
  var wallR = wallL.clone();
  wallR.position.x = arenaW / 2 + 1.5;

  var topRailL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, arenaD + 8), railMat);
  topRailL.position.set(-arenaW / 2 - 1.5, 1.15, 4);
  var topRailR = topRailL.clone();
  topRailR.position.x = arenaW / 2 + 1.5;
  this.rootGroup.add(wallL, wallR, topRailL, topRailR);

  // Bar Kopi Kayu di sisi belakang kiri & kanan rooftop
  this._createFnbBooth(-arenaW / 2 + 3.2, arenaD / 2 - 1.5, Math.PI, '#d97706', 'LOTENG COFFEE', 'MANUAL BREW & MOCKTAIL');
  this._createFnbBooth(arenaW / 2 - 3.2, arenaD / 2 - 1.5, Math.PI, '#059669', 'ROOFTOP KITCHEN', 'PASTRY & SNACK');

  // Untaian lampu kafe gantung melintang di atas penonton
  for (var z = -6; z <= 12; z += 6) {
    this._createFestoonString(-arenaW / 2 - 1.2, 4.6, z, arenaW / 2 + 1.2, 4.6, z, 11);
  }
};

VenueBuilder.prototype._buildTier2IndoorHall = function (arenaW, arenaD, accentColor) {
  // Dinding Gedung Teater / Hall Indoor + Balkon VIP Lantai 2 Kiri & Kanan
  var wallMat = new THREE.MeshStandardMaterial({ color: 0x1e1b2e, roughness: 0.75 });
  var acousticPanelMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 });
  var neonMat = new THREE.MeshBasicMaterial({ color: accentColor });

  var hallH = 9.5;
  var leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.8, hallH, arenaD + 12), wallMat);
  leftWall.position.set(-arenaW / 2 - 2.2, hallH / 2 - 0.6, 4);
  var rightWall = leftWall.clone();
  rightWall.position.x = arenaW / 2 + 2.2;
  this.rootGroup.add(leftWall, rightWall);

  // Panel akustik kayu + Balkon VIP bertingkat di sisi kiri & kanan
  for (var side = -1; side <= 1; side += 2) {
    var balcony = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, arenaD + 2), wallMat);
    balcony.position.set(side * (arenaW / 2 - 0.6), 4.2, 4);
    var balcNeon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, arenaD + 2), neonMat);
    balcNeon.position.set(side * (arenaW / 2 - 1.9), 4.45, 4);
    this.rootGroup.add(balcony, balcNeon);

    for (var z = -8; z <= 16; z += 6) {
      var panel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.2, 3.6), acousticPanelMat);
      panel.position.set(side * (arenaW / 2 + 1.75), 2.1, z);
      this.rootGroup.add(panel);
    }
  }
};

VenueBuilder.prototype._buildTier3FestivalGround = function (arenaW, arenaD, accentColor) {
  // Plaza Paving + Bazar F&B + Food Truck + Pepohonan + Gerbang Festival
  var plazaMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(arenaW + 40, arenaD + 40),
    new THREE.MeshStandardMaterial({ map: this._getPavingTexture(), roughness: 0.82 })
  );
  plazaMesh.rotation.x = -Math.PI / 2;
  plazaMesh.position.set(0, -0.60, 4);
  plazaMesh.receiveShadow = true;
  this.rootGroup.add(plazaMesh);

  var leftBoothX = -arenaW / 2 - 8.5;
  var rightBoothX = arenaW / 2 + 8.5;
  this._createFnbBooth(leftBoothX, -9, Math.PI / 2, '#f97316', 'KOPI NUSANTARA', 'ESPRESSO • AREN LATTE');
  this._createFnbBooth(leftBoothX, -1, Math.PI / 2, '#ef4444', 'AYAM GEPREK JUARA', 'PEDAS LEVEL 1-5');
  this._createFnbBooth(leftBoothX, 7, Math.PI / 2, '#eab308', 'SMASH BURGER', 'DOUBLE CHEESE • FRIES');
  this._createFoodTruck(leftBoothX - 0.5, 16, Math.PI / 2, '#0284c7', 'GELATO & WAFFLE');

  this._createFnbBooth(rightBoothX, -9, -Math.PI / 2, '#10b981', 'OFFICIAL MERCH', 'TOUR TEE • LIGHTSTICK');
  this._createFnbBooth(rightBoothX, -1, -Math.PI / 2, '#8b5cf6', 'BOBA & THAI TEA', 'BROWN SUGAR • MATCHA');
  this._createFnbBooth(rightBoothX, 7, -Math.PI / 2, '#ec4899', 'DIMSUM & RAMEN', 'STEAMED & GRILLED');
  this._createFoodTruck(rightBoothX + 0.5, 16, -Math.PI / 2, '#e11d48', 'TACO & NACHOS');

  this._createFestoonString(-arenaW / 2 - 1.5, 5.2, -9, leftBoothX + 1.5, 3.2, -9, 7);
  this._createFestoonString(arenaW / 2 + 1.5, 5.2, -9, rightBoothX - 1.5, 3.2, -9, 7);

  var treePositions = [
    [-arenaW / 2 - 14.5, -16, 1.25], [-arenaW / 2 - 15.5, 4, 1.2], [arenaW / 2 + 14.5, -16, 1.15], [arenaW / 2 + 15.5, 4, 1.3],
    [-14, arenaD / 2 + 12, 1.2], [14, arenaD / 2 + 12, 1.25]
  ];
  for (var t = 0; t < treePositions.length; t++) {
    this._createTree(treePositions[t][0], treePositions[t][1], treePositions[t][2]);
  }
};

VenueBuilder.prototype._buildTier4MegaStadium = function (arenaW, arenaD, accentColor) {
  // Tribun Stadion Bertingkat 3 Sisi (Kiri, Kanan, Selatan) + Menara Lampu Stadion Raksasa
  var concreteMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 });
  var seatMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.5 });
  var neonMat = new THREE.MeshBasicMaterial({ color: accentColor });

  // 5 Tingkat Undakan Tribun Kiri & Kanan
  for (var tier = 0; tier < 5; tier++) {
    var stepH = 1.15;
    var stepD = 1.65;
    var y = tier * stepH;
    var xOffset = arenaW / 2 + 3.5 + tier * stepD;

    var standL = new THREE.Mesh(new THREE.BoxGeometry(stepD, stepH * (tier + 1), arenaD + 16), concreteMat);
    standL.position.set(-xOffset, (stepH * (tier + 1)) / 2 - 0.6, 4);
    var standR = standL.clone();
    standR.position.x = xOffset;

    var seatRowL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.35, arenaD + 15), seatMat);
    seatRowL.position.set(-xOffset + 0.25, y + stepH + 0.15 - 0.6, 4);
    var seatRowR = seatRowL.clone();
    seatRowR.position.x = xOffset - 0.25;

    this.rootGroup.add(standL, standR, seatRowL, seatRowR);
  }

  // Tribun Belakang (Selatan) + Lis Neon Stadion
  for (var sTier = 0; sTier < 4; sTier++) {
    var zOff = arenaD / 2 + 5.5 + sTier * 1.75;
    var backStand = new THREE.Mesh(new THREE.BoxGeometry(arenaW + 18, 1.2 * (sTier + 1), 1.75), concreteMat);
    backStand.position.set(0, (1.2 * (sTier + 1)) / 2 - 0.6, zOff);
    this.rootGroup.add(backStand);
  }

  var stadiumRing = new THREE.Mesh(new THREE.BoxGeometry(arenaW + 22, 0.35, 0.35), neonMat);
  stadiumRing.position.set(0, 5.2, arenaD / 2 + 12.2);
  this.rootGroup.add(stadiumRing);

  // 4 Menara Lampu Stadion (Stadium Floodlight Towers) di 4 Sudut
  var towerCorners = [
    [-arenaW / 2 - 12, -arenaD / 2 - 4],
    [arenaW / 2 + 12, -arenaD / 2 - 4],
    [-arenaW / 2 - 12, arenaD / 2 + 12],
    [arenaW / 2 + 12, arenaD / 2 + 12]
  ];
  var panelMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  for (var tc = 0; tc < towerCorners.length; tc++) {
    var mast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.65, 19, 10), concreteMat);
    mast.position.set(towerCorners[tc][0], 9.0, towerCorners[tc][1]);
    var floodBank = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.2, 0.8), panelMat);
    floodBank.position.set(towerCorners[tc][0], 18.5, towerCorners[tc][1]);
    floodBank.lookAt(0, 2, 0);
    this.rootGroup.add(mast, floodBank);
  }
};

/* ============================================================================
   4. LAYAR LED DINAMIS
   ============================================================================ */

VenueBuilder.prototype._updateLedCanvas = function (elapsed) {
  var ctx = this.ledCtx;
  var w = this.ledCanvas.width;
  var h = this.ledCanvas.height;

  var grad = ctx.createRadialGradient(w / 2, h / 2, 30, w / 2, h / 2, w * 0.65);
  grad.addColorStop(0, '#1e1b4b');
  grad.addColorStop(0.55, '#0f172a');
  grad.addColorStop(1, '#040711');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  var bars = 48;
  var barW = (w - 80) / bars;
  var speed = this.isLiveMode ? 8.2 : 2.4;
  for (var i = 0; i < bars; i++) {
    var centerDist = 1 - Math.abs(i - bars / 2) / (bars / 2);
    var wave = Math.abs(Math.sin(elapsed * speed + i * 0.38) * Math.cos(elapsed * 2.3 - i * 0.21));
    var bh = 24 + wave * (h * (this.isLiveMode ? 0.65 : 0.34)) * (0.55 + centerDist * 0.6);
    var bx = 40 + i * barW;
    var by = h - 28 - bh;

    var barGrad = ctx.createLinearGradient(0, by, 0, h - 28);
    barGrad.addColorStop(0, '#ffffff');
    barGrad.addColorStop(0.25, '#f43f5e');
    barGrad.addColorStop(0.65, this.ledAccentHex);
    barGrad.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = barGrad;
    ctx.fillRect(bx + 2, by, barW - 5, bh);
  }

  ctx.shadowColor = this.ledAccentHex;
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(this.venueTitle.toUpperCase(), w / 2, 74);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(this.isLiveMode ? '★ LIVE IN CONCERT ★' : 'SOUNDCHECK & STAGE READY', w / 2, 106);

  this.ledTexture.needsUpdate = true;

  var sCtx = this.sideLedCtx;
  sCtx.fillStyle = '#070b19';
  sCtx.fillRect(0, 0, 256, 512);
  for (var row = 0; row < 16; row++) {
    var active = Math.sin(elapsed * speed + row * 0.6) > 0;
    sCtx.fillStyle = active ? this.ledAccentHex : '#1e293b';
    sCtx.fillRect(24, 24 + row * 29, 208, 18);
  }
  this.sideLedTexture.needsUpdate = true;
};

/* ============================================================================
   5. PEMBANGUNAN ARENA UTAMA (Otomatis Beradaptasi Sesuai Tier/Rating Venue)
   ============================================================================ */

VenueBuilder.prototype.buildArena = function (opts) {
  this.clear();

  var venue = opts.venue || {};
  var stageTier = opts.stageTier || 1;
  var soundTier = opts.soundTier || 1;
  var lightingTier = opts.lightingTier || 1;
  var lightColorHex = opts.lightColorHex || '#38bdf8';

  // Tentukan Tier Arsitektur Venue berdasarkan kapasitas atau sort_order
  var cap = Number(venue.capacity || 220);
  var venueTier = Number(venue.tier || 0);
  if (!venueTier) {
    if (cap <= 350) venueTier = 1;
    else if (cap <= 1200) venueTier = 2;
    else if (cap <= 5000) venueTier = 3;
    else venueTier = 4;
  }

  this.ledAccentHex = lightColorHex;
  this.venueTitle = venue.name || 'STAGECRAFT LIVE';

  var arenaW = Number(venue.arena_width || (18 + venueTier * 6));
  var arenaD = Number(venue.arena_depth || (24 + venueTier * 6));
  var floorColorHex = venue.floor_color_hex || '#131c31';
  var accentColorHex = venue.accent_color_hex || '#38bdf8';
  var accentColor = new THREE.Color(accentColorHex);
  var lightColor = new THREE.Color(lightColorHex);

  var darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x161e2e, metalness: 0.72, roughness: 0.32 });
  var trussMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.18 });
  var neonTrimMat = new THREE.MeshBasicMaterial({ color: accentColor });

  // 1. Lantai Utama Sesuai Jenis Venue (Kayu Rooftop / Hall / Festival / Stadion)
  var floorTex = this._createArenaFloorTexture(floorColorHex, accentColorHex, venueTier);
  var floorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(arenaW + 10, 0.6, arenaD + 12),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: venueTier === 1 ? 0.68 : 0.48, metalness: 0.2 })
  );
  floorMesh.position.set(0, -0.3, 4);
  floorMesh.receiveShadow = true;
  this.rootGroup.add(floorMesh);

  // 2. Bangun Arsitektur Sekitar yang Unik Sesuai Tier Venue
  if (venueTier === 1) {
    this._buildTier1CafeRooftop(arenaW, arenaD, accentColor);
  } else if (venueTier === 2) {
    this._buildTier2IndoorHall(arenaW, arenaD, accentColor);
  } else if (venueTier === 3) {
    this._buildTier3FestivalGround(arenaW, arenaD, accentColor);
  } else {
    this._buildTier4MegaStadium(arenaW, arenaD, accentColor);
  }

  // 3. Panggung Utama + Catwalk Runway (Khusus Venue Tier 3 & 4)
  var stageW = Math.min(arenaW - 2.4, 10.5 + stageTier * 4.0);
  var stageD = 6.8 + stageTier * 1.4;
  var stageH = 1.15 + stageTier * 0.32;
  var stageZ = -arenaD / 2 + 2.8;

  var deckMesh = new THREE.Mesh(new THREE.BoxGeometry(stageW, stageH, stageD), darkSteelMat);
  deckMesh.position.set(0, stageH / 2, stageZ);
  deckMesh.castShadow = true;
  deckMesh.receiveShadow = true;
  this.rootGroup.add(deckMesh);

  var trimTop = new THREE.Mesh(new THREE.BoxGeometry(stageW + 0.18, 0.12, stageD + 0.18), neonTrimMat);
  trimTop.position.set(0, stageH - 0.04, stageZ);
  this.rootGroup.add(trimTop);

  // Catwalk / T-Stage Runway menjorok ke penonton untuk Venue Besar (Tier 3 & 4)
  if (venueTier >= 3) {
    var catwalkLen = 4.5 + venueTier * 1.5;
    var catwalk = new THREE.Mesh(new THREE.BoxGeometry(2.8, stageH * 0.92, catwalkLen), darkSteelMat);
    catwalk.position.set(0, (stageH * 0.92) / 2, stageZ + stageD / 2 + catwalkLen / 2);
    var catwalkNeon = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.1, catwalkLen + 0.1), neonTrimMat);
    catwalkNeon.position.set(0, stageH * 0.92 - 0.04, stageZ + stageD / 2 + catwalkLen / 2);
    this.rootGroup.add(catwalk, catwalkNeon);
  }

  // Monitor Wedge & Barikade Mojo
  var wedgeGeo = new THREE.BoxGeometry(0.85, 0.36, 0.52);
  var wedgeMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.55 });
  for (var wIdx = -2; wIdx <= 2; wIdx++) {
    var wedge = new THREE.Mesh(wedgeGeo, wedgeMat);
    wedge.position.set(wIdx * (stageW * 0.18), stageH + 0.18, stageZ + stageD / 2 - 0.45);
    wedge.rotation.x = 0.35;
    this.rootGroup.add(wedge);
  }

  // 4. Rigging Truss & Atap Panggung (Tier 1 Tanpa Atap Kanopi Tertutup / Open-Air Rigging)
  var rigH = 5.4 + stageTier * 1.4;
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

  var frontTruss = this._createHorizontalTruss(stageW, trussMat);
  frontTruss.position.set(0, stageH + rigH, stageZ + stageD / 2 - 0.4);
  var backTruss = this._createHorizontalTruss(stageW, trussMat);
  backTruss.position.set(0, stageH + rigH, stageZ - stageD / 2 + 0.4);
  this.rootGroup.add(frontTruss, backTruss);

  if (venueTier >= 2) {
    var roofGeo = new THREE.CylinderGeometry(stageW * 0.54, stageW * 0.54, stageD + 1.0, 24, 1, true, -Math.PI * 0.35, Math.PI * 0.7);
    var curvedRoof = new THREE.Mesh(roofGeo, new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.6, side: THREE.DoubleSide }));
    curvedRoof.rotation.z = Math.PI / 2;
    curvedRoof.rotation.y = Math.PI / 2;
    curvedRoof.scale.set(0.28, 1, 1);
    curvedRoof.position.set(0, stageH + rigH - 0.65, stageZ);
    this.rootGroup.add(curvedRoof);
  }

  // 5. Layar LED Utama + Side IMAG Wings (Khusus Venue Tier 2 ke atas)
  this._updateLedCanvas(0);
  var screenW = stageW * 0.72;
  var screenH = rigH * 0.64;
  var screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(screenW, screenH),
    new THREE.MeshBasicMaterial({ map: this.ledTexture, side: THREE.DoubleSide })
  );
  screenMesh.position.set(0, stageH + screenH / 2 + 0.7, stageZ - stageD / 2 + 0.6);
  this.rootGroup.add(screenMesh);

  var sideScreenW = 0;
  if (venueTier >= 2) {
    sideScreenW = 1.9 + stageTier * 0.35;
    var sideScreenH = rigH * 0.60;
    var sideScreenMat = new THREE.MeshBasicMaterial({ map: this.sideLedTexture, side: THREE.DoubleSide });
    for (var wSide = -1; wSide <= 1; wSide += 2) {
      var wingFrame = new THREE.Mesh(new THREE.BoxGeometry(sideScreenW + 0.22, sideScreenH + 0.22, 0.22), darkSteelMat);
      wingFrame.position.set(wSide * (stageW / 2 + sideScreenW * 0.55), stageH + sideScreenH / 2 + 0.85, stageZ + 0.35);
      wingFrame.rotation.y = -wSide * 0.22;
      var wingLed = new THREE.Mesh(new THREE.PlaneGeometry(sideScreenW, sideScreenH), sideScreenMat);
      wingLed.position.set(0, 0, 0.13);
      wingFrame.add(wingLed);
      this.rootGroup.add(wingFrame);
    }
  }

  // 6. Line-Array Sound System & Subwoofer
  var speakerCount = 3 + soundTier * 2;
  var spkW = 1.15 + soundTier * 0.16;
  var spkH = 0.54;
  var spkD = 0.84;
  var grillMat = new THREE.MeshStandardMaterial({ map: this._getSpeakerGrillTexture(), roughness: 0.35, metalness: 0.75 });
  var boxMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.5, metalness: 0.5 });
  var spkMats = [boxMat, boxMat, boxMat, boxMat, grillMat, boxMat];

  for (var sSide = -1; sSide <= 1; sSide += 2) {
    var xPos = sSide * (stageW / 2 + sideScreenW + 1.15);
    for (var s = 0; s < speakerCount; s++) {
      var spk = new THREE.Mesh(new THREE.BoxGeometry(spkW, spkH, spkD), spkMats);
      spk.position.set(xPos, stageH + rigH - 0.9 - s * (spkH + 0.05), stageZ + stageD / 4 + Math.pow(s * 0.11, 1.3));
      spk.rotation.x = s * 0.05;
      this.rootGroup.add(spk);
    }
    var subBot = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.3, 1.3), spkMats);
    subBot.position.set(xPos, 0.65, stageZ + stageD / 2 - 0.2);
    this.rootGroup.add(subBot);
  }

  // 7. Moving Head Spotlights + Volumetric Cones
  var beamCount = 3 + lightingTier * 2;
  for (var b = 0; b < beamCount; b++) {
    var ratio = beamCount === 1 ? 0 : (b / (beamCount - 1)) * 2 - 1;
    var bx = ratio * (stageW * 0.42);
    var by = stageH + rigH - 0.3;
    var bz = stageZ + stageD / 2 - 0.42;

    var headMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.4, 12), darkSteelMat);
    headMesh.position.set(bx, by, bz);
    headMesh.rotation.x = -0.35;
    this.rootGroup.add(headMesh);

    var spot = new THREE.SpotLight(lightColor, 8.5 + lightingTier * 3.5, 65, Math.PI / 5.2, 0.55, 1);
    spot.position.set(bx, by, bz);
    spot.target.position.set(bx * 0.65, 1, stageZ + 9);
    this.rootGroup.add(spot);
    this.rootGroup.add(spot.target);

    var outerCone = new THREE.Mesh(
      new THREE.ConeGeometry(2.3, 16, 18, 1, true),
      new THREE.MeshBasicMaterial({
        color: lightColor,
        transparent: true,
        opacity: 0.065,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    outerCone.position.set(bx, by - 7.8, bz + 3.4);
    outerCone.rotation.x = -0.38;
    this.rootGroup.add(outerCone);

    this.spotlights.push({
      head: headMesh,
      light: spot,
      outerCone: outerCone,
      baseX: bx,
      phase: b * 1.1
    });
  }

  // 8. Meja Konsol FOH
  var fohZ = arenaD / 2 - 1.2;
  var fohConsole = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.05, 1.4), darkSteelMat);
  fohConsole.position.set(0, 0.52, fohZ);
  this.rootGroup.add(fohConsole);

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
  var sparkGeo = new THREE.SphereGeometry(0.15, 6, 6);
  var nozzles = [-5.5, -3.2, -1.0, 1.0, 3.2, 5.5];
  for (var n = 0; n < nozzles.length; n++) {
    for (var i = 0; i < 12; i++) {
      var sparkMat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xffffff : (i % 2 === 0 ? 0xfbbf24 : 0xf43f5e)
      });
      var mesh = new THREE.Mesh(sparkGeo, sparkMat);
      mesh.position.set(nozzles[n] + (Math.random() - 0.5) * 0.4, 2.0, -9.2);
      this.rootGroup.add(mesh);

      this.pyroParticles.push({
        mesh: mesh,
        vx: (Math.random() - 0.5) * 2.2,
        vy: 8.5 + Math.random() * 8.5,
        vz: (Math.random() - 0.5) * 2.2,
        life: 1.0 + Math.random() * 0.55
      });
    }
  }
};

VenueBuilder.prototype.update = function (elapsed, dt) {
  var speed = this.isLiveMode ? 2.8 : 0.95;
  this._updateLedCanvas(elapsed);

  for (var i = 0; i < this.spotlights.length; i++) {
    var item = this.spotlights[i];
    var swing = Math.sin(elapsed * speed + item.phase) * 0.42;
    item.head.rotation.z = swing;
    item.outerCone.rotation.z = swing;
    item.light.target.position.x = item.baseX + swing * 13;
  }

  for (var k = this.pyroParticles.length - 1; k >= 0; k--) {
    var pt = this.pyroParticles[k];
    pt.life -= dt;
    pt.vy -= 14.5 * dt;
    pt.mesh.position.x += pt.vx * dt;
    pt.mesh.position.y += pt.vy * dt;
    pt.mesh.position.z += pt.vz * dt;
    pt.mesh.scale.setScalar(Math.max(0.01, pt.life));

    if (pt.life <= 0) {
      this.rootGroup.remove(pt.mesh);
      this.pyroParticles.splice(k, 1);
    }
  }
};

export { VenueBuilder };
