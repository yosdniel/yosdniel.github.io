import * as THREE from 'three';
import {
  createHuman, animateHuman, bakePose, material, pick,
  SKIN_TONES, HAIR_TONES, SHIRT_TONES, PANTS_TONES
} from './humanoid.js?v=31';

const CROWD_VARIANTS = [
  { action: 'idle', hairStyle: 'short', phase: 0.4 },
  { action: 'idle', hairStyle: 'long', phase: 3.4 },
  { action: 'cheer', hairStyle: 'short', phase: 1.2 },
  { action: 'phone', hairStyle: 'long', phase: 2.1 },
  { action: 'clap', hairStyle: 'cap', phase: 5.0 },
  { action: 'dance', hairStyle: 'bun', phase: 1.9 }
];

export class CharacterBuilder {
  constructor(sceneManager) {
    this.sceneManager = sceneManager;
    this.scene = sceneManager && sceneManager.scene ? sceneManager.scene : null;
    this.targetParent = (sceneManager && sceneManager.venueGroup) || this.scene;

    this.group = new THREE.Group();
    this.group.name = 'StageCraftCrowdGroup';
    this.group.userData.layer = 'venue';
    if (this.targetParent) this.targetParent.add(this.group);

    this.isLiveMode = false;
    this.artists = [];
    this._time = { value: 0 };
    this._cheer = { value: 0 };
    this._variants = null;
    this._crowdMats = {};
  }

  _ensureAttachedToVenueGroup() {
    const venueGroup = this.sceneManager && this.sceneManager.venueGroup;
    if (venueGroup && this.group.parent !== venueGroup) venueGroup.add(this.group);
  }

  _tagVenueLayer(obj) {
    if (!obj) return;
    obj.traverse((child) => { child.userData.layer = 'venue'; });
  }

  _clearGroup() {
    this.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
    this.group.clear();
    this.artists = [];
  }

  // Gerakan penonton dihitung di GPU: badan berayun dan melompat mengikuti beat
  _crowdMaterial(slot) {
    if (!this._crowdMats[slot]) {
      const mat = new THREE.MeshStandardMaterial({ roughness: slot === 'skin' ? 0.65 : 0.85 });
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = this._time;
        shader.uniforms.uCheer = this._cheer;
        shader.vertexShader = 'uniform float uTime;\nuniform float uCheer;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float seed = instanceMatrix[3].x * 2.3 + instanceMatrix[3].z * 1.7;
          float up = max(0.0, transformed.y - 0.55);
          transformed.x += sin(uTime * (1.3 + uCheer * 3.0) + seed) * up * up * (0.025 + uCheer * 0.07);
          transformed.z += cos(uTime * 0.9 + seed) * up * 0.012;
          transformed.y += abs(sin(uTime * 5.2 + seed)) * uCheer * 0.16;`
        );
      };
      mat.customProgramCacheKey = () => 'stagecraft-crowd';
      this._crowdMats[slot] = mat;
    }
    return this._crowdMats[slot];
  }

  spawnCrowd(bounds = {}, ticketsSold = 0, capacity = 350, lineup = []) {
    this._ensureAttachedToVenueGroup();
    this._clearGroup();

    const width = Number(bounds.arenaW || bounds.width) || 38;
    const depth = Number(bounds.arenaD || bounds.depth) || 32;
    const stageZ = Number(bounds.stageZ ?? -10);
    const stageD = Number(bounds.stageD) || 8;
    const stageW = Number(bounds.stageW) || 14;
    const stageY = Number(bounds.stageY) || 1.5;

    const cap = Math.max(1, Number(capacity) || 350);
    const sold = Math.max(0, Number(ticketsSold) || 0);
    const fill = Math.min(1, sold / cap);
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const limit = cap >= 15000 ? 1100 : cap >= 3000 ? 750 : cap >= 800 ? 380 : 70;
    const count = sold === 0 ? 0 : Math.max(8, Math.round(fill * limit * (coarse ? 0.4 : 1)));

    this._spawnCrowdInstances(count, { width, depth, stageZ, stageD });
    this._spawnArtists(lineup, { stageZ, stageW, stageY, stageD });
    this._tagVenueLayer(this.group);
  }

  _spawnCrowdInstances(count, { width, depth, stageZ, stageD }) {
    if (!count) return;
    if (!this._variants) this._variants = CROWD_VARIANTS.map((v) => bakePose(v.action, v));

    const minZ = stageZ + stageD / 2 + 2.4;
    const maxZ = Math.max(minZ + 4, depth * 0.44);
    const halfW = width * 0.36;

    // Grid acak agar penonton tidak saling menembus
    const cells = [];
    const area = halfW * 2 * (maxZ - minZ);
    const step = Math.max(0.62, Math.min(1.5, Math.sqrt(area / (count * 1.35))));
    for (let x = -halfW; x <= halfW; x += step) {
      for (let z = minZ; z <= maxZ; z += step) {
        // Sisakan ruang untuk meja FOH
        if (width > 24 && Math.abs(x) < 2.8 && Math.abs(z - depth * 0.39) < 2.2) continue;
        cells.push([x + (Math.random() - 0.5) * step * 0.55, z + (Math.random() - 0.5) * step * 0.55]);
      }
    }
    // Penonton lebih padat di dekat panggung
    cells.sort((a, b) => (a[1] + Math.random() * (maxZ - minZ) * 0.7) - (b[1] + Math.random() * (maxZ - minZ) * 0.7));
    const spots = cells.slice(0, count);

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const palettes = { skin: SKIN_TONES, hair: HAIR_TONES, shirt: SHIRT_TONES, pants: PANTS_TONES };
    this._variants.forEach((slots, v) => {
      const mine = spots.filter((_, i) => (i * 7 + (i >> 2)) % this._variants.length === v);
      if (!mine.length) return;
      const looks = mine.map(([x, z]) => {
        dummy.position.set(x, 0, z);
        dummy.rotation.set(0, Math.atan2(-x, stageZ - z) + (Math.random() - 0.5) * 0.35, 0);
        const h = 0.9 + Math.random() * 0.15;
        dummy.scale.set(h * (0.94 + Math.random() * 0.14), h, h);
        dummy.updateMatrix();
        return { matrix: dummy.matrix.clone(), skin: pick(SKIN_TONES) };
      });
      for (const [slot, geo] of Object.entries(slots)) {
        const mesh = new THREE.InstancedMesh(geo, this._crowdMaterial(slot), mine.length);
        looks.forEach((look, i) => {
          mesh.setMatrixAt(i, look.matrix);
          mesh.setColorAt(i, color.setHex(slot === 'skin' ? look.skin : pick(palettes[slot] || SHIRT_TONES)));
        });
        mesh.frustumCulled = false;
        this.group.add(mesh);
      }
    });
  }

  _spawnArtists(lineup, { stageZ, stageW, stageY, stageD }) {
    if (!Array.isArray(lineup) || !lineup.length) return;
    const cafe = stageW <= 7;
    const list = lineup.slice(0, cafe ? 1 : 5);
    const spread = Math.min(2.4, (stageW * 0.5) / Math.max(1, list.length - 1));

    list.forEach((artist, i) => {
      const outfit = new THREE.Color(artist.outfit_color_hex || pick(['#e11d48', '#f8fafc', '#f59e0b', '#7c3aed', '#0ea5e9'])).getHex();
      const human = createHuman({ shirt: outfit, pants: 0x0d0f16, shoes: 0x2a2d36, height: 1.04 });
      const x = (i - (list.length - 1) / 2) * spread;
      human.group.position.set(x, stageY, stageZ + (cafe ? 0.45 : stageD * 0.22));
      human.homeX = x;

      // Mikrofon di tangan kanan
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.17, 10), material(0x15161b, 0.35, 0.7));
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.033, 12, 10), material(0xb9c0cc, 0.28, 0.9));
      body.position.set(0, -0.07, 0.035);
      body.rotation.x = 1.15;
      tip.position.set(0, -0.034, 0.118);
      human.joints.wristR.add(body, tip);

      this.group.add(human.group);
      this.artists.push(human);
    });
  }

  update(elapsed) {
    const energy = this.isLiveMode ? 1 : 0;
    this._time.value = elapsed;
    this._cheer.value += (energy - this._cheer.value) * 0.05;

    this.artists.forEach((a, i) => {
      animateHuman(a, 'sing', elapsed, energy);
      // Saat live, artis berjalan pelan di panggung
      a.group.position.x = a.homeX + (energy ? Math.sin(elapsed * 0.45 + i * 2) * 0.55 : 0);
      a.group.rotation.y = energy ? Math.sin(elapsed * 0.7 + i) * 0.35 : Math.sin(elapsed * 0.25 + i) * 0.08;
    });
  }
}
