import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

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

CharacterBuilder.prototype._createStylizedPerson = function (outfitHex, skinHex, scale, withGlowStick) {
  var person = new THREE.Group();

  var bodyGeo = new THREE.CylinderGeometry(0.24 * scale, 0.28 * scale, 0.85 * scale, 10);
  var bodyMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(outfitHex), roughness: 0.5 });
  var body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 0.65 * scale;
  body.castShadow = true;
  person.add(body);

  var headGeo = new THREE.SphereGeometry(0.21 * scale, 12, 12);
  var headMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(skinHex || '#f1c27d'), roughness: 0.6 });
  var head = new THREE.Mesh(headGeo, headMat);
  head.position.y = 1.28 * scale;
  head.castShadow = true;
  person.add(head);

  if (withGlowStick) {
    var stickGeo = new THREE.CylinderGeometry(0.03 * scale, 0.03 * scale, 0.42 * scale, 6);
    var stickColors = [0x38bdf8, 0xf43f5e, 0xa855f7, 0x10b981, 0xfbbf24];
    var pick = stickColors[Math.floor(Math.random() * stickColors.length)];
    var stickMat = new THREE.MeshBasicMaterial({ color: pick });
    var stick = new THREE.Mesh(stickGeo, stickMat);
    stick.position.set(0.32 * scale, 1.15 * scale, 0.1 * scale);
    stick.rotation.z = -0.3;
    person.add(stick);
  }

  return person;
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

  var count = artists.length;
  for (var idx = 0; idx < count; idx++) {
    var artist = artists[idx];
    var ratio = count === 1 ? 0 : (idx / (count - 1)) * 2 - 1;
    var px = ratio * (stageW * 0.34);
    var pz = stageZ + 1.2 + (idx % 2) * 0.8;

    var mesh = this._createStylizedPerson(artist.outfit_color_hex || '#38bdf8', '#f1c27d', 1.25, false);
    mesh.position.set(px, stageY, pz);
    this.group.add(mesh);

    this.performers.push({
      mesh: mesh,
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

  var visualCount = Math.min(240, Math.max(12, Math.floor(ticketCount / 4)));
  var arenaW = stageBounds.arenaW || 26;
  var arenaD = stageBounds.arenaD || 34;
  var stageZ = stageBounds.stageZ || -12;
  var stageD = stageBounds.stageD || 8;

  var minZ = stageZ + stageD / 2 + 2.5;
  var maxZ = arenaD / 2 - 3.5;

  var outfits = ['#1e293b', '#334155', '#0f172a', '#1d4ed8', '#7e22ce', '#be123c', '#047857'];

  for (var c = 0; c < visualCount; c++) {
    var x = (Math.random() - 0.5) * (arenaW - 2.5);
    var z = minZ + Math.random() * Math.max(4, maxZ - minZ);
    var outfit = outfits[c % outfits.length];
    var hasStick = Math.random() > 0.35;

    var mesh = this._createStylizedPerson(outfit, '#e0ac69', 0.92, hasStick);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = Math.PI + (Math.random() - 0.5) * 0.5;
    this.group.add(mesh);

    this.crowd.push({
      mesh: mesh,
      phase: Math.random() * Math.PI * 2,
      jumpAmp: 0.08 + Math.random() * 0.14
    });
  }
};

CharacterBuilder.prototype.update = function (elapsed) {
  var pSpeed = this.isLiveMode ? 6.5 : 2.2;
  for (var i = 0; i < this.performers.length; i++) {
    var p = this.performers[i];
    p.mesh.position.y = p.baseY + Math.abs(Math.sin(elapsed * pSpeed + p.phase)) * (this.isLiveMode ? 0.32 : 0.08);
    p.mesh.position.x = p.baseX + Math.sin(elapsed * 1.4 + p.phase) * (this.isLiveMode ? 0.65 : 0.15);
  }

  var cSpeed = this.isLiveMode ? 7.5 : 2.5;
  for (var j = 0; j < this.crowd.length; j++) {
    var c = this.crowd[j];
    var amp = this.isLiveMode ? c.jumpAmp * 2.1 : c.jumpAmp * 0.35;
    c.mesh.position.y = Math.abs(Math.sin(elapsed * cSpeed + c.phase)) * amp;
  }
};

export { CharacterBuilder };
