import * as THREE from 'https://esm.sh/three@0.160.0';

function CharacterBuilder(scene) {
  this.scene = scene;
  this.group = new THREE.Group();
  this.scene.add(this.group);

  this.performers = [];
  this.crowd = [];
  this.isLiveMode = false;
  this.faceTextureCache = {};
}

CharacterBuilder.prototype.clear = function () {
  while (this.group.children.length > 0) {
    this.group.remove(this.group.children[0]);
  }
  this.performers = [];
  this.crowd = [];
};

CharacterBuilder.prototype._getFaceTexture = function (skinHex, hasGlasses, isSinging) {
  var key = skinHex + '_' + (hasGlasses ? '1' : '0') + '_' + (isSinging ? '1' : '0');
  if (this.faceTextureCache[key]) return this.faceTextureCache[key];

  var canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  var ctx = canvas.getContext('2d');

  // Warna dasar kulit + shading pipi & bayangan bawah dagu
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 256, 256);

  var blushGrad = ctx.createRadialGradient(128, 138, 10, 128, 138, 70);
  blushGrad.addColorStop(0, 'rgba(225, 29, 72, 0.14)');
  blushGrad.addColorStop(1, 'rgba(225, 29, 72, 0)');
  ctx.fillStyle = blushGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Bagian wajah menghadap depan berada di tengah UV sphere (X = 128)
  // Alis ekspresif
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(96, 106);
  ctx.quadraticCurveTo(107, 101, 117, 106);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(139, 106);
  ctx.quadraticCurveTo(149, 101, 160, 106);
  ctx.stroke();

  // Mata realistis (Sklera putih, iris cokelat/gelap, pupil, dan specular catchlight)
  var eyeCenters = [107, 149];
  for (var i = 0; i < eyeCenters.length; i++) {
    var ex = eyeCenters[i];
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, 118, 9, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#291d18';
    ctx.beginPath();
    ctx.arc(ex, 118, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(ex, 118, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Kilau cahaya di mata
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 1.5, 116.5, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Kacamata hitam panggung (opsional untuk artis/penonton)
  if (hasGlasses) {
    ctx.fillStyle = 'rgba(9, 13, 22, 0.92)';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.5;
    ctx.fillRect(92, 109, 28, 16);
    ctx.strokeRect(92, 109, 28, 16);
    ctx.fillRect(136, 109, 28, 16);
    ctx.strokeRect(136, 109, 28, 16);
    ctx.beginPath();
    ctx.moveTo(120, 115);
    ctx.lineTo(136, 115);
    ctx.stroke();
  }

  // Shading batang & ujung hidung
  ctx.strokeStyle = 'rgba(120, 53, 15, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(128, 116);
  ctx.lineTo(126, 136);
  ctx.lineTo(131, 138);
  ctx.stroke();

  // Mulut (senyum atau bernyanyi)
  if (isSinging) {
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(128, 156, 9, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#9f1239';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(116, 153);
    ctx.quadraticCurveTo(128, 161, 140, 153);
    ctx.stroke();
  }

  var tex = new THREE.CanvasTexture(canvas);
  this.faceTextureCache[key] = tex;
  return tex;
};

CharacterBuilder.prototype._createRealisticHumanoid = function (opts) {
  var s = opts.scale || 1.0;
  var skinHex = opts.skinHex || '#e5b887';
  var faceTex = this._getFaceTexture(skinHex, opts.hasGlasses, opts.role === 'vocal');

  var shirtMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(opts.outfitHex || '#38bdf8'), roughness: 0.62 });
  var jacketMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(opts.jacketHex || '#0f172a'), roughness: 0.42, metalness: 0.15 });
  var pantsMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(opts.pantsHex || '#1e293b'), roughness: 0.78 });
  var skinMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(skinHex), roughness: 0.52 });
  var headMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.5 });
  var hairMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(opts.hairHex || '#18181b'), roughness: 0.68 });
  var shoeMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.38 });
  var soleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });

  var root = new THREE.Group();

  // 1. Kaki Anatomis (Paha + Betis + Sepatu Sneakers bersol putih)
  var thighGeo = new THREE.CapsuleGeometry(0.088 * s, 0.30 * s, 6, 10);
  var calfGeo = new THREE.CapsuleGeometry(0.072 * s, 0.30 * s, 6, 10);
  var shoeUpperGeo = new THREE.BoxGeometry(0.15 * s, 0.08 * s, 0.27 * s);
  var shoeSoleGeo = new THREE.BoxGeometry(0.16 * s, 0.035 * s, 0.28 * s);

  function buildLeg(xOffset) {
    var leg = new THREE.Group();
    leg.position.set(xOffset, 0.84 * s, 0);

    var thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.position.y = -0.18 * s;
    thigh.castShadow = true;

    var calf = new THREE.Mesh(calfGeo, pantsMat);
    calf.position.y = -0.52 * s;
    calf.castShadow = true;

    var shoeUpper = new THREE.Mesh(shoeUpperGeo, shoeMat);
    shoeUpper.position.set(0, -0.76 * s, 0.05 * s);
    var shoeSole = new THREE.Mesh(shoeSoleGeo, soleMat);
    shoeSole.position.set(0, -0.815 * s, 0.05 * s);

    leg.add(thigh, calf, shoeUpper, shoeSole);
    return leg;
  }

  var leftLeg = buildLeg(-0.125 * s);
  var rightLeg = buildLeg(0.125 * s);
  root.add(leftLeg, rightLeg);

  // 2. Pinggul, Sabuk & Torso Berkontur Dada-Pinggang
  var pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.175 * s, 0.165 * s, 0.17 * s, 14), pantsMat);
  pelvis.position.y = 0.88 * s;
  pelvis.scale.set(1.06, 1, 0.74);
  root.add(pelvis);

  var belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18 * s, 0.18 * s, 0.045 * s, 14),
    new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.3 })
  );
  belt.position.y = 0.96 * s;
  belt.scale.set(1.06, 1, 0.75);
  root.add(belt);

  var torso = new THREE.Mesh(new THREE.CylinderGeometry(0.225 * s, 0.175 * s, 0.54 * s, 14), shirtMat);
  torso.position.y = 1.24 * s;
  torso.scale.set(1.12, 1, 0.72);
  torso.castShadow = true;
  root.add(torso);

  // Kerah baju & Jaket terbuka di kiri-kanan dada
  var collar = new THREE.Mesh(new THREE.TorusGeometry(0.085 * s, 0.022 * s, 8, 16), shirtMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.50 * s;
  root.add(collar);

  if (opts.hasJacket) {
    var lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.13 * s, 0.54 * s, 0.33 * s), jacketMat);
    lapelL.position.set(-0.175 * s, 1.24 * s, 0.01 * s);
    var lapelR = new THREE.Mesh(new THREE.BoxGeometry(0.13 * s, 0.54 * s, 0.33 * s), jacketMat);
    lapelR.position.set(0.175 * s, 1.24 * s, 0.01 * s);
    var backJacket = new THREE.Mesh(new THREE.BoxGeometry(0.46 * s, 0.54 * s, 0.08 * s), jacketMat);
    backJacket.position.set(0, 1.24 * s, -0.13 * s);
    root.add(lapelL, lapelR, backJacket);
  }

  // 3. Leher, Kepala Berwajah Detail, Telinga & Gaya Rambut Berlapis
  var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062 * s, 0.074 * s, 0.14 * s, 12), skinMat);
  neck.position.y = 1.55 * s;
  root.add(neck);

  var headGroup = new THREE.Group();
  headGroup.position.y = 1.74 * s;

  var headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.155 * s, 24, 24), headMat);
  // Putar Y agar pusat tekstur wajah (u=0.5) menghadap tepat ke +Z
  headMesh.rotation.y = -Math.PI / 2;
  headMesh.scale.set(0.95, 1.08, 0.90);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Telinga kiri & kanan
  var earGeo = new THREE.SphereGeometry(0.032 * s, 8, 8);
  var earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(-0.142 * s, -0.01 * s, 0);
  var earR = earL.clone();
  earR.position.x = 0.142 * s;
  headGroup.add(earL, earR);

  // Gaya rambut bervolume (Poni depan + Mahkota atas + Belakang)
  var hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.166 * s, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairCrown.position.set(0, 0.025 * s, -0.015 * s);
  hairCrown.scale.set(0.94, 1.08, 1.04);
  headGroup.add(hairCrown);

  var hairFringe = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.065 * s, 0.12 * s), hairMat);
  hairFringe.position.set(0, 0.125 * s, 0.095 * s);
  hairFringe.rotation.x = 0.25;
  headGroup.add(hairFringe);

  if (opts.longHair) {
    var hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.29 * s, 0.36 * s, 0.16 * s), hairMat);
    hairBack.position.set(0, -0.09 * s, -0.10 * s);
    headGroup.add(hairBack);
  }

  root.add(headGroup);

  // 4. Lengan Berartikulasi (Bahu + Lengan Atas + Lengan Bawah + Telapak Tangan)
  var upperArmGeo = new THREE.CapsuleGeometry(0.058 * s, 0.22 * s, 6, 8);
  var foreArmGeo = new THREE.CapsuleGeometry(0.048 * s, 0.22 * s, 6, 8);
  var handGeo = new THREE.SphereGeometry(0.055 * s, 10, 10);
  var sleeveMat = opts.hasJacket ? jacketMat : shirtMat;

  function buildArm(xOffset) {
    var shoulder = new THREE.Group();
    shoulder.position.set(xOffset, 1.46 * s, 0);

    var upper = new THREE.Mesh(upperArmGeo, sleeveMat);
    upper.position.y = -0.14 * s;
    upper.castShadow = true;

    var elbow = new THREE.Group();
    elbow.position.y = -0.28 * s;

    var fore = new THREE.Mesh(foreArmGeo, opts.shortSleeve ? skinMat : sleeveMat);
    fore.position.y = -0.13 * s;
    fore.castShadow = true;

    var hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.y = -0.27 * s;

    elbow.add(fore, hand);
    shoulder.add(upper, elbow);
    return { shoulder: shoulder, elbow: elbow };
  }

  var leftArmObj = buildArm(-0.285 * s);
  var rightArmObj = buildArm(0.285 * s);
  root.add(leftArmObj.shoulder, rightArmObj.shoulder);

  // Properti Lightstick / Smartphone menyala untuk penonton
  if (opts.withGlowStick) {
    var stickColors = [0x38bdf8, 0xf43f5e, 0xa855f7, 0x10b981, 0xfbbf24];
    var pick = stickColors[Math.floor(Math.random() * stickColors.length)];
    var stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022 * s, 0.022 * s, 0.34 * s, 8),
      new THREE.MeshBasicMaterial({ color: pick })
    );
    stick.position.set(0, -0.36 * s, 0.12 * s);
    stick.rotation.x = Math.PI / 3;
    rightArmObj.elbow.add(stick);
    rightArmObj.shoulder.rotation.x = -2.1;
    rightArmObj.elbow.rotation.x = -0.4;
  }

  // 5. Properti Instrumen Musik Detail untuk Artis di Panggung
  if (opts.role === 'guitar') {
    var guitarGroup = new THREE.Group();
    var gBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.36 * s, 0.48 * s, 0.065 * s),
      new THREE.MeshStandardMaterial({ color: 0xe11d48, metalness: 0.45, roughness: 0.22 })
    );
    var pickGuard = new THREE.Mesh(
      new THREE.BoxGeometry(0.22 * s, 0.26 * s, 0.072 * s),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
    );
    pickGuard.position.set(0.04 * s, -0.04 * s, 0);

    var gNeck = new THREE.Mesh(
      new THREE.BoxGeometry(0.058 * s, 0.72 * s, 0.038 * s),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.45 })
    );
    gNeck.position.set(0, 0.52 * s, 0);

    var gHead = new THREE.Mesh(
      new THREE.BoxGeometry(0.11 * s, 0.16 * s, 0.04 * s),
      new THREE.MeshStandardMaterial({ color: 0x09090b })
    );
    gHead.position.set(0.02 * s, 0.90 * s, 0);

    guitarGroup.add(gBody, pickGuard, gNeck, gHead);
    guitarGroup.position.set(0.04 * s, 1.02 * s, 0.22 * s);
    guitarGroup.rotation.z = -1.12;
    root.add(guitarGroup);

    leftArmObj.shoulder.rotation.x = -0.85;
    leftArmObj.shoulder.rotation.z = -0.35;
    leftArmObj.elbow.rotation.x = -0.65;

    rightArmObj.shoulder.rotation.x = -0.65;
    rightArmObj.shoulder.rotation.z = 0.25;
    rightArmObj.elbow.rotation.x = -0.55;
  } else if (opts.role === 'vocal') {
    var micStand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016 * s, 0.024 * s, 1.52 * s, 8),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85 })
    );
    micStand.position.set(0, 0.76 * s, 0.44 * s);
    var micBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * s, 0.20 * s, 0.04 * s, 12),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8 })
    );
    micBase.position.set(0, 0.02 * s, 0.44 * s);
    var micHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.046 * s, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.9 })
    );
    micHead.position.set(0, 1.52 * s, 0.36 * s);
    root.add(micStand, micBase, micHead);

    rightArmObj.shoulder.rotation.x = -1.05;
    rightArmObj.elbow.rotation.x = -0.75;
  }

  return {
    mesh: root,
    leftArm: leftArmObj.shoulder,
    leftElbow: leftArmObj.elbow,
    rightArm: rightArmObj.shoulder,
    rightElbow: rightArmObj.elbow,
    headGroup: headGroup
  };
};

CharacterBuilder.prototype.spawnLineup = function (artists, stageBounds) {
  for (var i = 0; i < this.performers.length; i++) {
    this.group.remove(this.performers[i].mesh);
  }
  this.performers = [];

  if (!artists || artists.length === 0) return;

  var stageY = stageBounds.stageY || 1.75;
  var stageZ = stageBounds.stageZ || -12;
  var stageW = stageBounds.stageW || 14;

  var roles = ['vocal', 'guitar', 'guitar', 'vocal', 'guitar'];
  var skins = ['#e5b887', '#d4a373', '#f1c27d', '#c68642'];
  var hairs = ['#09090b', '#27272a', '#451a03', '#713f12'];

  var count = artists.length;
  for (var idx = 0; idx < count; idx++) {
    var artist = artists[idx];
    var ratio = count === 1 ? 0 : (idx / (count - 1)) * 2 - 1;
    var px = ratio * (stageW * 0.34);
    var pz = stageZ + 1.45 + (idx % 2) * 0.65;

    var rig = this._createRealisticHumanoid({
      outfitHex: artist.outfit_color_hex || '#38bdf8',
      jacketHex: '#0f172a',
      pantsHex: '#18181b',
      skinHex: skins[idx % skins.length],
      hairHex: hairs[idx % hairs.length],
      scale: 1.22,
      hasJacket: true,
      hasGlasses: idx % 2 === 0,
      longHair: idx % 2 === 1,
      role: roles[idx % roles.length]
    });

    rig.mesh.position.set(px, stageY, pz);
    this.group.add(rig.mesh);

    this.performers.push({
      mesh: rig.mesh,
      leftArm: rig.leftArm,
      rightArm: rig.rightArm,
      rightElbow: rig.rightElbow,
      headGroup: rig.headGroup,
      role: roles[idx % roles.length],
      baseY: stageY,
      baseX: px,
      phase: idx * 1.4
    });
  }
};

CharacterBuilder.prototype.spawnCrowd = function (ticketCount, stageBounds) {
  for (var i = 0; i < this.crowd.length; i++) {
    this.group.remove(this.crowd[i].mesh);
  }
  this.crowd = [];

  var visualCount = Math.min(220, Math.max(24, Math.floor(ticketCount / 4)));
  var arenaW = stageBounds.arenaW || 26;
  var arenaD = stageBounds.arenaD || 34;
  var stageZ = stageBounds.stageZ || -12;
  var stageD = stageBounds.stageD || 8;

  var minZ = stageZ + stageD / 2 + 2.6;
  var maxZ = arenaD / 2 - 3.6;

  var outfits = ['#1e293b', '#334155', '#0f172a', '#1d4ed8', '#6d28d9', '#be123c', '#047857', '#b45309', '#e2e8f0'];
  var pants = ['#0f172a', '#1e293b', '#27272a', '#1e3a8a'];
  var skins = ['#e5b887', '#d4a373', '#f1c27d', '#c68642', '#8d5524'];
  var hairs = ['#09090b', '#18181b', '#3f2305', '#5c4033'];

  for (var c = 0; c < visualCount; c++) {
    var x = (Math.random() - 0.5) * (arenaW - 2.6);
    var z = minZ + Math.random() * Math.max(4, maxZ - minZ);
    var hasStick = Math.random() > 0.4;

    var rig = this._createRealisticHumanoid({
      outfitHex: outfits[c % outfits.length],
      jacketHex: outfits[(c + 2) % outfits.length],
      pantsHex: pants[c % pants.length],
      skinHex: skins[c % skins.length],
      hairHex: hairs[c % hairs.length],
      scale: 0.94 + Math.random() * 0.1,
      hasJacket: c % 3 === 0,
      shortSleeve: c % 3 !== 0,
      hasGlasses: c % 5 === 0,
      longHair: c % 4 === 0,
      withGlowStick: hasStick
    });

    rig.mesh.position.set(x, 0, z);
    rig.mesh.rotation.y = Math.PI + (Math.random() - 0.5) * 0.42;
    this.group.add(rig.mesh);

    this.crowd.push({
      mesh: rig.mesh,
      rightArm: rig.rightArm,
      hasStick: hasStick,
      phase: Math.random() * Math.PI * 2,
      jumpAmp: 0.06 + Math.random() * 0.12
    });
  }
};

CharacterBuilder.prototype.update = function (elapsed) {
  var pSpeed = this.isLiveMode ? 6.0 : 2.2;
  for (var i = 0; i < this.performers.length; i++) {
    var p = this.performers[i];
    p.mesh.position.y = p.baseY + Math.abs(Math.sin(elapsed * pSpeed + p.phase)) * (this.isLiveMode ? 0.22 : 0.04);
    p.mesh.position.x = p.baseX + Math.sin(elapsed * 1.2 + p.phase) * (this.isLiveMode ? 0.55 : 0.12);
    p.headGroup.rotation.x = Math.sin(elapsed * pSpeed * 0.5 + p.phase) * 0.18;

    if (p.role === 'guitar') {
      p.rightElbow.rotation.x = -0.55 + Math.sin(elapsed * (this.isLiveMode ? 15 : 5) + p.phase) * 0.32;
    } else {
      p.leftArm.rotation.x = -0.3 + Math.sin(elapsed * pSpeed + p.phase) * 0.45;
    }
  }

  var cSpeed = this.isLiveMode ? 7.2 : 2.4;
  for (var j = 0; j < this.crowd.length; j++) {
    var c = this.crowd[j];
    var amp = this.isLiveMode ? c.jumpAmp * 1.9 : c.jumpAmp * 0.3;
    c.mesh.position.y = Math.abs(Math.sin(elapsed * cSpeed + c.phase)) * amp;
    if (c.hasStick) {
      c.rightArm.rotation.z = Math.sin(elapsed * cSpeed + c.phase) * 0.35;
    }
  }
};

export { CharacterBuilder };
