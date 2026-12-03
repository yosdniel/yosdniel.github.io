import * as THREE from 'three';

export class ProductionBuilder {
  constructor(sceneManager) {
    this.sceneManager = sceneManager;
    this.scene = sceneManager && sceneManager.scene ? sceneManager.scene : null;
    this.targetParent = (sceneManager && sceneManager.venueGroup) || this.scene;

    this.group = new THREE.Group();
    this.group.name = 'StageCraftProductionGroup';
    this.group.userData.layer = 'venue';
    if (this.targetParent) {
      this.targetParent.add(this.group);
    }

    this.isLiveMode = false;
    this.movingHeads = [];
    this.laserBeams = [];
    this.currentBounds = { width: 42, depth: 36, stageZ: -10 };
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
    this.movingHeads = [];
    this.laserBeams = [];
  }

  buildProduction(bounds = {}, gear = {}) {
    this._ensureAttachedToVenueGroup();
    this._clearGroup();

    const width = Number(bounds.width) || 38;
    const stageZ = Number(bounds.stageZ) || -10;
    this.currentBounds = { width, stageZ };

    const stageW = Math.min(28, width * 0.44);
    const trussY = 6.2;
    const trussMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.4,
      metalness: 0.75
    });

    // Rangka truss & tiang penyangga panggung
    const topTruss = new THREE.Mesh(
      new THREE.BoxGeometry(stageW + 1.4, 0.35, 0.35),
      trussMat
    );
    topTruss.position.set(0, trussY, stageZ);
    topTruss.castShadow = true;
    this.group.add(topTruss);

    [-stageW * 0.48, stageW * 0.48].forEach((px) => {
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, trussY, 0.32),
        trussMat
      );
      pillar.position.set(px, trussY / 2, stageZ);
      pillar.castShadow = true;
      this.group.add(pillar);
    });

    // Line array speaker di sisi kiri dan kanan panggung
    const speakerMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.5,
      metalness: 0.3
    });
    const speakerCount = gear.soundEqId ? 6 : 3;

    [-stageW * 0.56, stageW * 0.56].forEach((sx) => {
      for (let i = 0; i < speakerCount; i++) {
        const cab = new THREE.Mesh(
          new THREE.BoxGeometry(0.9, 0.45, 0.7),
          speakerMat
        );
        cab.position.set(sx, 2.2 + i * 0.52, stageZ + 0.8);
        cab.castShadow = true;
        this.group.add(cab);
      }
    });

    // Moving head lighting beams
    const lightCount = gear.lightEqId ? 6 : 3;
    const beamColors = [0x38bdf8, 0xa855f7, 0xf43f5e, 0xfbbf24];

    for (let i = 0; i < lightCount; i++) {
      const offsetX = (i - (lightCount - 1) / 2) * (stageW / Math.max(1, lightCount));
      const beamMat = new THREE.MeshBasicMaterial({
        color: beamColors[i % beamColors.length],
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false
      });

      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(1.3, 6.2, 12, 1, true),
        beamMat
      );
      beam.position.set(offsetX, trussY - 3.1, stageZ + 1.4);
      beam.rotation.x = Math.PI * 0.14;
      this.group.add(beam);

      this.movingHeads.push({
        mesh: beam,
        baseX: offsetX,
        phase: i * 0.9
      });
    }

    // Laser beam FX jika efek panggung aktif
    if (gear.fxEqId) {
      for (let l = 0; l < 4; l++) {
        const lx = (l - 1.5) * 4.5;
        const laserMat = new THREE.MeshBasicMaterial({
          color: l % 2 === 0 ? 0x22d3ee : 0xf43f5e,
          transparent: true,
          opacity: 0.55
        });
        const laser = new THREE.Mesh(
          new THREE.CylinderGeometry(0.03, 0.03, 18, 6),
          laserMat
        );
        laser.position.set(lx, trussY - 1.5, stageZ + 7);
        laser.rotation.x = Math.PI * 0.36;
        this.group.add(laser);
        this.laserBeams.push({ mesh: laser, baseRotZ: 0, phase: l * 1.1 });
      }
    }

    this._tagVenueLayer(this.group);
  }

  update(elapsed, dt) {
    const speed = this.isLiveMode ? 2.8 : 1.0;

    for (let i = 0; i < this.movingHeads.length; i++) {
      const mh = this.movingHeads[i];
      mh.mesh.rotation.z = Math.sin(elapsed * speed + mh.phase) * 0.32;
      if (mh.mesh.material) {
        mh.mesh.material.opacity = this.isLiveMode ? 0.36 : 0.18;
      }
    }

    for (let j = 0; j < this.laserBeams.length; j++) {
      const lb = this.laserBeams[j];
      lb.mesh.rotation.z = Math.sin(elapsed * speed * 1.3 + lb.phase) * 0.25;
    }
  }
}
