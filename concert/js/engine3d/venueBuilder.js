import * as THREE from 'three';

export class VenueBuilder {
  constructor(sceneManager) {
    this.sceneManager = sceneManager;
    this.scene = sceneManager && sceneManager.scene ? sceneManager.scene : null;
    this.targetParent = (sceneManager && sceneManager.venueGroup) || this.scene;

    this.group = new THREE.Group();
    this.group.name = 'StageCraftVenueBuilderGroup';
    this.group.userData.layer = 'venue';
    if (this.targetParent) {
      this.targetParent.add(this.group);
    }

    this.isLiveMode = false;
    this.pyroParticles = [];
    this.pyroTimer = 0;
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
    this.pyroParticles = [];
  }

  buildVenue(venue = {}, gear = {}) {
    this._ensureAttachedToVenueGroup();
    this._clearGroup();

    const cap = Number(venue.capacity) || 350;
    const isIndoor = Boolean(venue.is_indoor);

    let width = 38;
    let depth = 32;
    if (cap >= 50000) {
      width = 88;
      depth = 76;
    } else if (cap >= 2500) {
      width = 58;
      depth = 50;
    }

    const stageZ = -depth * 0.28;
    this.currentBounds = { width, depth, stageZ, isIndoor };

    const groundGroup = new THREE.Group();
    groundGroup.name = 'VenueGroundGroup';

    const floorColor = isIndoor ? 0x1e293b : 0x16261d;
    const floorMat = new THREE.MeshStandardMaterial({
      color: floorColor,
      roughness: isIndoor ? 0.65 : 0.85,
      metalness: isIndoor ? 0.15 : 0.05
    });

    const mainFloor = new THREE.Mesh(new THREE.BoxGeometry(width, 0.4, depth), floorMat);
    mainFloor.position.set(0, -0.2, 0);
    mainFloor.receiveShadow = true;
    groundGroup.add(mainFloor);

    // Arena penonton & batas area konser
    const pitMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.75,
      metalness: 0.1
    });
    const pitFloor = new THREE.Mesh(new THREE.BoxGeometry(width * 0.78, 0.08, depth * 0.52), pitMat);
    pitFloor.position.set(0, 0.04, stageZ * 0.15 + depth * 0.12);
    pitFloor.receiveShadow = true;
    groundGroup.add(pitFloor);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.35
    });
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(Math.min(width, depth) * 0.26, Math.min(width, depth) * 0.265, 48),
      ringMat
    );
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.set(0, 0.09, 2);
    groundGroup.add(outerRing);

    // Dinding pembatas venue / tribun luar agar area terdefinisi jelas
    const wallMat = new THREE.MeshStandardMaterial({
      color: isIndoor ? 0x1e293b : 0x334155,
      roughness: 0.7,
      metalness: 0.2
    });
    const wallHeight = isIndoor ? 14 : 6.5;
    const wallThick = 0.8;

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(width, wallHeight, wallThick), wallMat);
    backWall.position.set(0, wallHeight / 2, -depth / 2);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    groundGroup.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallHeight, depth), wallMat);
    leftWall.position.set(-width / 2, wallHeight / 2, 0);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    groundGroup.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallHeight, depth), wallMat);
    rightWall.position.set(width / 2, wallHeight / 2, 0);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;
    groundGroup.add(rightWall);

    // Panggung utama konser
    const stageGroup = new THREE.Group();
    stageGroup.name = 'VenueStagePlatformGroup';

    const stageW = Math.min(28, width * 0.44);
    const stageD = Math.min(12, depth * 0.22);
    const stageH = gear.stageEqId ? 1.5 : 1.15;

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(stageW, stageH, stageD),
      new THREE.MeshStandardMaterial({
        color: gear.stageEqId ? 0x1e1b4b : 0x27272a,
        roughness: 0.4,
        metalness: 0.45
      })
    );
    deck.position.set(0, stageH / 2, stageZ);
    deck.castShadow = true;
    deck.receiveShadow = true;
    stageGroup.add(deck);

    const catwalk = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.45, stageD * 0.75),
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.5,
        metalness: 0.35
      })
    );
    catwalk.position.set(0, 0.225, stageZ + stageD * 0.75);
    catwalk.receiveShadow = true;
    stageGroup.add(catwalk);

    // Backdrop / LED screen panggung
    const ledScreen = new THREE.Mesh(
      new THREE.BoxGeometry(stageW * 0.72, 5.2, 0.35),
      new THREE.MeshStandardMaterial({
        color: 0x090d16,
        emissive: gear.lightEqId ? 0x38bdf8 : 0x6366f1,
        emissiveIntensity: 0.35,
        roughness: 0.25
      })
    );
    ledScreen.position.set(0, stageH + 2.8, stageZ - stageD * 0.36);
    stageGroup.add(ledScreen);

    this.group.add(groundGroup);
    this.group.add(stageGroup);
    this._tagVenueLayer(this.group);

    return this.currentBounds;
  }

  triggerPyro() {
    this._ensureAttachedToVenueGroup();
    if (!this.sceneManager || !this.sceneManager.scene) return;
    const { stageZ } = this.currentBounds;
    const xPositions = [-8.5, 8.5];

    xPositions.forEach((px) => {
      for (let i = 0; i < 14; i++) {
        const mesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 6, 6),
          new THREE.MeshBasicMaterial({
            color: i % 2 === 0 ? 0xf97316 : 0xfacc15
          })
        );
        mesh.position.set(px + (Math.random() - 0.5) * 1.4, 1.4, stageZ + 1.2);
        mesh.userData = {
          layer: 'venue',
          vx: (Math.random() - 0.5) * 4.2,
          vy: 6.5 + Math.random() * 5.5,
          vz: (Math.random() - 0.5) * 4.2,
          life: 1.0
        };
        this.group.add(mesh);
        this.pyroParticles.push(mesh);
      }
    });
  }

  update(elapsed, dt) {
    if (this.isLiveMode) {
      this.pyroTimer += dt;
      if (this.pyroTimer >= 2.2) {
        this.pyroTimer = 0;
        this.triggerPyro();
      }
    }

    for (let i = this.pyroParticles.length - 1; i >= 0; i--) {
      const p = this.pyroParticles[i];
      const ud = p.userData;
      ud.vy -= 14.5 * dt;
      p.position.x += ud.vx * dt;
      p.position.y += ud.vy * dt;
      p.position.z += ud.vz * dt;
      ud.life -= dt * 1.35;

      const s = Math.max(0.01, ud.life);
      p.scale.set(s, s, s);

      if (ud.life <= 0 || p.position.y < 0) {
        this.group.remove(p);
        this.pyroParticles.splice(i, 1);
      }
    }
  }
}
