import * as THREE from 'three';

function CharacterBuilder(scene) {
  this.scene = scene;
  this.performerGroup = new THREE.Group();
  this.crowdGroup = new THREE.Group();
  this.scene.add(this.performerGroup);
  this.scene.add(this.crowdGroup);

  this.performers = [];
  this.crowdInstanced = null;
  this.glowInstanced = null;
  this.crowdCount = 0;
  this.crowdBasePositions = [];
  this.isLiveMode = false;
  this.dummy = new THREE.Object3D();
}

CharacterBuilder.prototype.clearPerformers = function () {
  while (this.performerGroup.children.length > 0) {
    this.performerGroup.remove(this.performerGroup.children[0]);
  }
  this.performers = [];
};

CharacterBuilder.prototype.clearCrowd = function () {
  while (this.crowdGroup.children.length > 0) {
    this.crowdGroup.remove(this.crowdGroup.children[0]);
  }
  this.crowdInstanced = null;
  this.glowInstanced = null;
  this.crowdCount = 0;
  this.crowdBasePositions = [];
};

CharacterBuilder.prototype.spawnLineup = function (lineup, stageBounds) {
  this.clearPerformers();
  var list = Array.isArray(lineup) && lineup.length > 0 ? lineup : [
    { name: 'Soundcheck Crew', outfit_color_hex: '#38bdf8' }
  ];

  var stageY = (stageBounds && stageBounds.stageY) || 1.5;
  var stageZ = (stageBounds && stageBounds.stageZ) || -10;
  var stageW = (stageBounds && stageBounds.stageW) || 12;

  var count = Math.min(list.length, 6);
  for (var i = 0; i < count; i++) {
    var artist = list[i];
    var colorHex = artist.outfit_color_hex || '#38bdf8';
    var charHolder = new THREE.Group();

    // Badan Artis
    var bodyMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.32, 0.75, 4, 8),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(colorHex), roughness: 0.4 })
    );
    bodyMesh.position.y = 0.75;
    bodyMesh.castShadow = true;
    charHolder.add(bodyMesh);

    // Kepala
    var headMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.5 })
    );
    headMesh.position.y = 1.48;
    charHolder.add(headMesh);

    // Stand Mic
    var micStand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 1.35, 6),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8 })
    );
    micStand.position.set(0, 0.68, 0.45);
    charHolder.add(micStand);

    var spread = count > 1 ? (i / (count - 1) - 0.5) * (stageW * 0.65) : 0;
    charHolder.position.set(spread, stageY, stageZ + 0.6);
    this.performerGroup.add(charHolder);

    this.performers.push({
      group: charHolder,
      baseY: stageY,
      phase: i * 1.3
    });
  }
};

CharacterBuilder.prototype.spawnCrowd = function (ticketsSold, stageBounds) {
  this.clearCrowd();

  // Visualisasikan hingga max 650 karakter penonton agar tetap 60 FPS di ponsel
  var visualCount = Math.min(650, Math.max(24, Math.round((ticketsSold || 60) / 10)));
  this.crowdCount = visualCount;

  var arenaW = (stageBounds && stageBounds.arenaW) || 26;
  var arenaD = (stageBounds && stageBounds.arenaD) || 34;
  var stageZ = (stageBounds && stageBounds.stageZ) || -10;
  var stageD = (stageBounds && stageBounds.stageD) || 8;

  var minZ = stageZ + stageD / 2 + 2.5;
  var maxZ = arenaD / 2 - 2.0;
  var maxX = arenaW / 2 - 1.8;

  var bodyGeo = new THREE.CapsuleGeometry(0.24, 0.58, 3, 6);
  var bodyMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
  this.crowdInstanced = new THREE.InstancedMesh(bodyGeo, bodyMat, visualCount);

  var glowGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.36, 5);
  var glowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  this.glowInstanced = new THREE.InstancedMesh(glowGeo, glowMat, visualCount);

  var palette = [new THREE.Color(0x38bdf8), new THREE.Color(0xf43f5e), new THREE.Color(0xa855f7), new THREE.Color(0x10b981), new THREE.Color(0xf59e0b)];

  for (var i = 0; i < visualCount; i++) {
    var x = (Math.random() - 0.5) * 2 * maxX;
    var z = minZ + Math.random() * Math.max(4, maxZ - minZ);
    var phase = Math.random() * Math.PI * 2;
    this.crowdBasePositions.push({ x: x, z: z, phase: phase });

    this.dummy.position.set(x, 0.55, z);
    this.dummy.updateMatrix();
    this.crowdInstanced.setMatrixAt(i, this.dummy.matrix);

    this.dummy.position.set(x + 0.22, 1.15, z);
    this.dummy.updateMatrix();
    this.glowInstanced.setMatrixAt(i, this.dummy.matrix);
    this.glowInstanced.setColorAt(i, palette[i % palette.length]);
  }

  this.crowdGroup.add(this.crowdInstanced);
  this.crowdGroup.add(this.glowInstanced);
};

CharacterBuilder.prototype.update = function (elapsed) {
  var jumpAmp = this.isLiveMode ? 0.22 : 0.05;
  var tempo = this.isLiveMode ? 7.5 : 2.5;

  for (var i = 0; i < this.performers.length; i++) {
    var p = this.performers[i];
    p.group.position.y = p.baseY + Math.abs(Math.sin(elapsed * tempo + p.phase)) * jumpAmp;
    p.group.rotation.y = Math.sin(elapsed * 1.8 + p.phase) * 0.25;
  }

  if (this.crowdInstanced && this.glowInstanced && this.crowdCount > 0) {
    var crowdJump = this.isLiveMode ? 0.28 : 0.04;
    for (var j = 0; j < this.crowdCount; j++) {
      var pos = this.crowdBasePositions[j];
      var yOffset = Math.abs(Math.sin(elapsed * tempo + pos.phase)) * crowdJump;

      this.dummy.position.set(pos.x, 0.55 + yOffset, pos.z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.crowdInstanced.setMatrixAt(j, this.dummy.matrix);

      this.dummy.position.set(pos.x + 0.22, 1.15 + yOffset, pos.z);
      this.dummy.rotation.z = Math.sin(elapsed * tempo + pos.phase) * 0.45;
      this.dummy.updateMatrix();
      this.glowInstanced.setMatrixAt(j, this.dummy.matrix);
    }
    this.crowdInstanced.instanceMatrix.needsUpdate = true;
    this.glowInstanced.instanceMatrix.needsUpdate = true;
  }
};

export { CharacterBuilder };
