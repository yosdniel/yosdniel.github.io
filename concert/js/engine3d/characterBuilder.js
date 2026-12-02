import * as THREE from 'three';

function CharacterBuilder(scene) {
  this.scene = scene;
  this.group = new THREE.Group();
  this.scene.add(this.group);

  this.performers = [];
  this.crowd = [];
  this.isLiveMode = false;
}

CharacterBuilder.prototype.clear = function () {
  while (this.group.children.length > 0) {
    this.group.remove(this.group.children[0]);
  }
  this.performers = [];
  this.crowd = [];
};

CharacterBuilder.prototype._createHumanoid = function (opts) {
  var s = opts.scale || 1.0;
  var shirtMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(opts.outfitHex || '#38bdf8'), roughness: 0.55 });
  var jacketMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(opts.jacketHex || '#0f172a'), roughness: 0.45 });
  var pantsMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(opts.pantsHex || '#1e293b'), roughness: 0.7 });
  var skinMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(opts.skinHex || '#e5b887'), roughness: 0.52 });
  var hairMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(opts.hairHex || '#18181b'), roughness: 0.65 });
  var shoeMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.4 });

  var root = new THREE.Group();

  // 1. Kaki Kiri & Kanan + Sepatu
  var legGeo = new THREE.CapsuleGeometry(0.085 * s, 0.58 * s, 6, 10);
  var shoeGeo = new THREE.BoxGeometry(0.16 * s, 0.1 * s, 0.28 * s);

  var leftLeg = new THREE.Group();
  leftLeg.position.set(-0.13 * s, 0.78 * s, 0);
  var leftLegMesh = new THREE.Mesh(legGeo, pantsMat);
  leftLegMesh.position.y = -0.34 * s;
  leftLegMesh.castShadow = true;
  var leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
  leftShoe.position.set(0, -0.72 * s, 0.05 * s);
  leftLeg.add(leftLegMesh, leftShoe);

  var rightLeg = new THREE.Group();
  rightLeg.position.set(0.13 * s, 0.78 * s, 0);
  var rightLegMesh = new THREE.Mesh(legGeo, pantsMat);
  rightLegMesh.position.y = -0.34 * s;
  rightLegMesh.castShadow = true;
  var rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rightShoe.position.set(0, -0.72 * s, 0.05 * s);
  rightLeg.add(rightLegMesh, rightShoe);

  root.add(leftLeg, rightLeg);

  // 2. Pinggul & Torso (Dada + Jaket/Outer)
  var pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.19 * s, 0.18 * s, 0.18 * s, 12), pantsMat);
  pelvis.position.y = 0.84 * s;
  root.add(pelvis);

  var torso = new THREE.Mesh(new THREE.CylinderGeometry(0.23 * s, 0.19 * s, 0.56 * s, 12), shirtMat);
  torso.position.y = 1.20 * s;
  torso.scale.set(1.08, 1, 0.72);
  torso.castShadow = true;
  root.add(torso);

  if (opts.hasJacket) {
    var jacketLeft = new THREE.Mesh(new THREE.BoxGeometry(0.15 * s, 0.56 * s, 0.34 * s), jacketMat);
    jacketLeft.position.set(-0.17 * s, 1.20 * s, 0);
    var jacketRight = new THREE.Mesh(new THREE.BoxGeometry(0.15 * s, 0.56 * s, 0.34 * s), jacketMat);
    jacketRight.position.set(0.17 * s, 1.20 * s, 0);
    root.add(jacketLeft, jacketRight);
  }

  // 3. Leher & Kepala + Rambut Proporsional
  var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065 * s, 0.075 * s, 0.14 * s, 10), skinMat);
  neck.position.y = 1.52 * s;
  root.add(neck);

  var headGroup = new THREE.Group();
  headGroup.position.y = 1.71 * s;

  var headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.155 * s, 16, 16), skinMat);
  headMesh.scale.set(0.92, 1.08, 0.96);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Rambut (Top + Back)
  var hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.165 * s, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
  hairTop.position.set(0, 0.02 * s, -0.01 * s);
  hairTop.scale.set(0.95, 1.08, 1.02);
  headGroup.add(hairTop);

  if (opts.longHair) {
    var hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.28 * s, 0.32 * s, 0.14 * s), hairMat);
    hairBack.position.set(0, -0.08 * s, -0.11 * s);
    headGroup.add(hairBack);
  }

  root.add(headGroup);

  // 4. Lengan Kiri & Kanan Berartikulasi
  var armGeo = new THREE.CapsuleGeometry(0.062 * s, 0.48 * s, 6, 8);
  var handGeo = new THREE.SphereGeometry(0.065 * s, 8, 8);

  var leftArm = new THREE.Group();
  leftArm.position.set(-0.29 * s, 1.43 * s, 0);
  var leftArmMesh = new THREE.Mesh(armGeo, opts.hasJacket ? jacketMat : shirtMat);
  leftArmMesh.position.y = -0.25 * s;
  leftArmMesh.castShadow = true;
  var leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.position.y = -0.53 * s;
  leftArm.add(leftArmMesh, leftHand);

  var rightArm = new THREE.Group();
  rightArm.position.set(0.29 * s, 1.43 * s, 0);
  var rightArmMesh = new THREE.Mesh(armGeo, opts.hasJacket ? jacketMat : shirtMat);
  rightArmMesh.position.y = -0.25 * s;
  rightArmMesh.castShadow = true;
  var rightHand = new THREE.Mesh(handGeo, skinMat);
  rightHand.position.y = -0.53 * s;
  rightArm.add(rightArmMesh, rightHand);

  // Properti Glowstick untuk penonton
  if (opts.withGlowStick) {
    var stickColors = [0x38bdf8, 0xf43f5e, 0xa855f7, 0x10b981, 0xfbbf24];
    var pick = stickColors[Math.floor(Math.random() * stickColors.length)];
    var stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022 * s, 0.022 * s, 0.36 * s, 6),
      new THREE.MeshBasicMaterial({ color: pick })
    );
    stick.position.set(0, -0.62 * s, 0.14 * s);
    stick.rotation.x = Math.PI / 3;
    rightArm.add(stick);
    rightArm.rotation.x = -2.2;
  }

  root.add(leftArm, rightArm);

  // 5. Properti Instrumen Musik untuk Artis di Panggung
  if (opts.role === 'guitar') {
    var guitarGroup = new THREE.Group();
    var gBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.36 * s, 0.46 * s, 0.07 * s),
      new THREE.MeshStandardMaterial({ color: 0xe11d48, metalness: 0.4, roughness: 0.25 })
    );
    var gNeck = new THREE.Mesh(
      new THREE.BoxGeometry(0.065 * s, 0.68 * s, 0.04 * s),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.5 })
    );
    gNeck.position.set(0, 0.48 * s, 0);
    guitarGroup.add(gBody, gNeck);
    guitarGroup.position.set(0.05 * s, 0.98 * s, 0.22 * s);
    guitarGroup.rotation.z = -1.15;
    root.add(guitarGroup);

    leftArm.rotation.x = -0.95;
    leftArm.rotation.z = -0.35;
    rightArm.rotation.x = -0.75;
    rightArm.rotation.z = 0.25;
  } else if (opts.role === 'vocal') {
    var micStand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018 * s, 0.025 * s, 1.48 * s, 6),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8 })
    );
    micStand.position.set(0, 0.74 * s, 0.42 * s);
    var micHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.048 * s, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.9 })
    );
    micHead.position.set(0, 1.48 * s, 0.36 * s);
    root.add(micStand, micHead);

    rightArm.rotation.x = -1.25;
    rightArm.rotation.z = 0.2;
  }

  return {
    mesh: root,
    leftArm: leftArm,
    rightArm: rightArm,
    leftLeg: leftLeg,
    rightLeg: rightLeg,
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
    var pz = stageZ + 1.4 + (idx % 2) * 0.65;

    var rig = this._createHumanoid({
      outfitHex: artist.outfit_color_hex || '#38bdf8',
      jacketHex: '#0f172a',
      pantsHex: '#18181b',
      skinHex: skins[idx % skins.length],
      hairHex: hairs[idx % hairs.length],
      scale: 1.18,
      hasJacket: true,
      longHair: idx % 2 === 1,
      role: roles[idx % roles.length]
    });

    rig.mesh.position.set(px, stageY, pz);
    this.group.add(rig.mesh);

    this.performers.push({
      mesh: rig.mesh,
      leftArm: rig.leftArm,
      rightArm: rig.rightArm,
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

  var visualCount = Math.min(220, Math.max(18, Math.floor(ticketCount / 4)));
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
    var hasStick = Math.random() > 0.42;

    var rig = this._createHumanoid({
      outfitHex: outfits[c % outfits.length],
      jacketHex: outfits[(c + 2) % outfits.length],
      pantsHex: pants[c % pants.length],
      skinHex: skins[c % skins.length],
      hairHex: hairs[c % hairs.length],
      scale: 0.92 + Math.random() * 0.1,
      hasJacket: c % 3 === 0,
      longHair: c % 4 === 0,
      withGlowStick: hasStick
    });

    rig.mesh.position.set(x, 0, z);
    rig.mesh.rotation.y = Math.PI + (Math.random() - 0.5) * 0.45;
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
      p.rightArm.rotation.x = -0.75 + Math.sin(elapsed * (this.isLiveMode ? 14 : 5) + p.phase) * 0.25;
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
