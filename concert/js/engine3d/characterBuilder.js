import * as THREE from 'three';

export class CharacterBuilder {
  constructor(sceneManager) {
    this.sceneManager = sceneManager;
    this.scene = sceneManager && sceneManager.scene ? sceneManager.scene : null;
    this.targetParent = (sceneManager && sceneManager.venueGroup) || this.scene;

    this.group = new THREE.Group();
    this.group.name = 'StageCraftCrowdGroup';
    this.group.userData.layer = 'venue';
    if (this.targetParent) {
      this.targetParent.add(this.group);
    }

    this.isLiveMode = false;
    this.agents = [];
  }

  _ensureAttachedToVenueGroup() {
    const venueGroup = this.sceneManager && this.sceneManager.venueGroup;
    if (venueGroup && this.group.parent !== venueGroup) {
      venueGroup.add(this.group);
    }
  }

  _tagVenueLayer(obj) {
    if (!obj) return;
    obj.userData.layer = 'venue';
    obj.traverse((child) => {
      child.userData.layer = 'venue';
    });
  }

  _clearGroup() {
    while (this.group.children.length > 0) {
      const child = this.group.children[0];
      this.group.remove(child);
    }
    this.agents = [];
  }

  _createPersonMesh(shirtHex, pantsHex, skinHex, scale = 1.0) {
    const person = new THREE.Group();

    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * scale, 0.22 * scale, 0.68 * scale, 8),
      new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.7 })
    );
    torso.position.y = 0.72 * scale;
    torso.castShadow = true;
    person.add(torso);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.16 * scale, 10, 10),
      new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.6 })
    );
    head.position.y = 1.24 * scale;
    head.castShadow = true;
    person.add(head);

    const legMat = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.8 });
    [-0.09 * scale, 0.09 * scale].forEach((lx) => {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07 * scale, 0.065 * scale, 0.42 * scale, 7),
        legMat
      );
      leg.position.set(lx, 0.21 * scale, 0);
      leg.castShadow = true;
      person.add(leg);
    });

    return person;
  }

  spawnCrowd(bounds = {}, ticketsSold = 0, capacity = 350, lineup = []) {
    this._ensureAttachedToVenueGroup();
    this._clearGroup();

    const width = Number(bounds.width) || 38;
    const depth = Number(bounds.depth) || 32;
    const stageZ = Number(bounds.stageZ) || -10;

    const cap = Math.max(1, Number(capacity) || 350);
    const sold = Math.max(0, Number(ticketsSold) || 0);
    const fillRatio = Math.min(1, sold / cap);

    // Batasi jumlah mesh agar performa 3D tetap ringan bahkan untuk stadion besar
    const maxVisualCrowd = cap >= 50000 ? 180 : cap >= 2500 ? 120 : 75;
    const targetCount = sold === 0 ? 0 : Math.max(6, Math.round(fillRatio * maxVisualCrowd));

    const shirtColors = [0x38bdf8, 0xf43f5e, 0xfbbf24, 0x34d399, 0xa78bfa, 0xfb923c, 0xe2e8f0];
    const skinColors = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524];

    const minX = -width * 0.36;
    const maxX = width * 0.36;
    const minZ = stageZ + 7.5;
    const maxZ = Math.min(depth * 0.42, minZ + depth * 0.48);

    for (let i = 0; i < targetCount; i++) {
      const shirtHex = shirtColors[i % shirtColors.length];
      const skinHex = skinColors[i % skinColors.length];
      const mesh = this._createPersonMesh(shirtHex, 0x1e293b, skinHex, 0.95 + (i % 3) * 0.05);

      const px = minX + Math.random() * (maxX - minX);
      const pz = minZ + Math.random() * Math.max(4, maxZ - minZ);
      mesh.position.set(px, 0.08, pz);
      mesh.rotation.y = Math.PI + (Math.random() - 0.5) * 0.4;

      this.group.add(mesh);
      this.agents.push({
        mesh,
        baseX: px,
        baseY: 0.08,
        baseZ: pz,
        phase: Math.random() * Math.PI * 2,
        speed: 2.2 + Math.random() * 2.4
      });
    }

    // Penampil / artis di atas panggung jika lineup sudah terisi
    if (Array.isArray(lineup) && lineup.length > 0) {
      const count = Math.min(lineup.length, 5);
      const stageY = 1.25;
      for (let j = 0; j < count; j++) {
        const artistMesh = this._createPersonMesh(0xf59e0b, 0x0f172a, 0xe0ac69, 1.08);
        const offsetX = (j - (count - 1) / 2) * 2.2;
        artistMesh.position.set(offsetX, stageY, stageZ + 0.6);
        artistMesh.rotation.y = 0;
        this.group.add(artistMesh);
      }
    }

    this._tagVenueLayer(this.group);
  }

  update(elapsed, dt) {
    const bounceScale = this.isLiveMode ? 0.24 : 0.06;
    const speedMult = this.isLiveMode ? 2.1 : 1.0;

    for (let i = 0; i < this.agents.length; i++) {
      const ag = this.agents[i];
      const wave = Math.sin(elapsed * ag.speed * speedMult + ag.phase);
      ag.mesh.position.y = ag.baseY + Math.max(0, wave) * bounceScale;
    }
  }
}
