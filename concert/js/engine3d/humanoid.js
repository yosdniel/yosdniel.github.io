// Karakter manusia prosedural: proporsi anatomis, bersendi, dan bisa dianimasikan
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const SKIN_TONES = [0xf0c4a0, 0xdca37c, 0xc28762, 0x9c6a48, 0x754b34];
export const HAIR_TONES = [0x120c0a, 0x2a1a12, 0x4a2d1a, 0x7a5230, 0x1a1a1f];
export const SHIRT_TONES = [0x1f2937, 0xe7e5e4, 0x8f1d2c, 0x1e3a8a, 0x14532d, 0xb45309, 0x5b21b6, 0x0f766e, 0x111111];
export const PANTS_TONES = [0x151a24, 0x23324d, 0x3a3f47, 0x4a4036, 0x101012];
const HAIR_STYLES = ['short', 'long', 'bun', 'cap', 'short', 'long'];

const geoCache = new Map();
const matCache = new Map();

export function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

export function material(color, roughness = 0.75, metalness = 0) {
  const key = `${color}|${roughness}|${metalness}`;
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness, metalness }));
  return matCache.get(key);
}

function cached(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}

// Bentuk organik dari profil [radius, y]
function lathe(profile, seg, sx = 1, sz = 1) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  g.scale(sx, 1, sz);
  g.computeVertexNormals();
  return g;
}

function ellipsoid(rx, ry, rz, x = 0, y = 0, z = 0, seg = 10) {
  const g = new THREE.SphereGeometry(1, seg, Math.max(4, Math.round(seg * 0.7)));
  g.scale(rx, ry, rz);
  g.translate(x, y, z);
  return g;
}

// Anggota gerak meruncing, menggantung dari sendi di y = 0
function limb(top, mid, bottom, length, seg) {
  return lathe([
    [0.001, -length - bottom * 0.5], [bottom, -length], [mid * 0.92, -length * 0.68],
    [mid, -length * 0.4], [top, -length * 0.1], [top * 0.82, top * 0.35], [0.001, top * 0.62]
  ], seg);
}

function headGeometry(seg) {
  const g = new THREE.SphereGeometry(1, seg + 4, seg);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const jaw = y < 0 ? 1 + y * 0.34 : 1; // dagu meruncing
    p.setXYZ(i, x * 0.103 * jaw, y * 0.128, z * 0.112 * (y < 0 && z < 0 ? 1 + y * 0.35 : 1));
  }
  g.computeVertexNormals();
  return g;
}

function merge(parts) {
  const list = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const out = mergeGeometries(list);
  list.forEach((p) => p.dispose());
  parts.forEach((p) => p.dispose());
  return out;
}

function partsFor(detail) {
  const seg = detail === 'high' ? 16 : 6;
  const high = detail === 'high';
  const g = (name, make) => cached(`${detail}:${name}`, make);
  return {
    pelvis: g('pelvis', () => lathe([[0.001, -0.11], [0.1, -0.08], [0.152, 0], [0.138, 0.08], [0.128, 0.13], [0.001, 0.14]], seg, 1.06, 0.72)),
    belt: g('belt', () => lathe([[0.141, 0.065], [0.139, 0.1]], seg, 1.09, 0.75)),
    torso: g('torso', () => lathe([
      [0.001, -0.02], [0.128, 0], [0.125, 0.09], [0.148, 0.21], [0.172, 0.31], [0.178, 0.38],
      [0.15, 0.445], [0.062, 0.49], [0.001, 0.5]
    ], seg, 1.08, 0.68)),
    neck: g('neck', () => lathe([[0.054, -0.04], [0.047, 0.04], [0.05, 0.1]], seg)),
    head: g('head', () => headGeometry(high ? 16 : 6).translate(0, 0.125, 0.008)),
    face: g('face', () => merge([
      ellipsoid(0.014, 0.027, 0.019, 0, 0.108, 0.117, 8),
      ellipsoid(0.014, 0.028, 0.019, -0.103, 0.122, 0, 8),
      ellipsoid(0.014, 0.028, 0.019, 0.103, 0.122, 0, 8)
    ])),
    eyes: g('eyes', () => merge([
      ellipsoid(0.016, 0.009, 0.006, -0.036, 0.138, 0.11, 8),
      ellipsoid(0.016, 0.009, 0.006, 0.036, 0.138, 0.11, 8)
    ])),
    features: g('features', () => merge([
      ellipsoid(0.008, 0.008, 0.004, -0.036, 0.138, 0.116, 6),
      ellipsoid(0.008, 0.008, 0.004, 0.036, 0.138, 0.116, 6),
      ellipsoid(0.022, 0.004, 0.006, -0.037, 0.16, 0.11, 6),
      ellipsoid(0.022, 0.004, 0.006, 0.037, 0.16, 0.11, 6)
    ])),
    lips: g('lips', () => ellipsoid(0.026, 0.007, 0.007, 0, 0.073, 0.104, 8)),
    upperArm: g('upperArm', () => limb(0.056, 0.046, 0.036, 0.29, seg)),
    sleeve: g('sleeve', () => lathe([[0.049, -0.15], [0.058, -0.06], [0.064, 0], [0.048, 0.035], [0.001, 0.048]], seg)),
    foreArm: g('foreArm', () => limb(0.037, 0.038, 0.023, 0.26, seg)),
    hand: g('hand', () => (high
      ? merge([ellipsoid(0.029, 0.05, 0.017, 0, -0.045, 0, 10), ellipsoid(0.011, 0.028, 0.011, 0.027, -0.032, 0.008, 6),
        ellipsoid(0.026, 0.035, 0.013, 0, -0.084, 0.006, 8)])
      : ellipsoid(0.03, 0.062, 0.02, 0, -0.055, 0, 5))),
    thigh: g('thigh', () => limb(0.083, 0.07, 0.05, 0.42, seg)),
    shin: g('shin', () => limb(0.054, 0.052, 0.033, 0.4, seg)),
    shoe: g('shoe', () => merge([
      ellipsoid(0.056, 0.042, 0.125, 0, -0.035, 0.052, seg),
      ellipsoid(0.05, 0.05, 0.06, 0, -0.015, 0, seg)
    ])),
    hairShort: g('hairShort', () => merge([
      new THREE.SphereGeometry(1, seg + 4, 6, 0, Math.PI * 2, 0, Math.PI * 0.5)
        .scale(0.112, 0.124, 0.122).rotateX(-0.42).translate(0, 0.148, 0)
    ])),
    hairLong: g('hairLong', () => merge([
      new THREE.SphereGeometry(1, seg + 4, 6, 0, Math.PI * 2, 0, Math.PI * 0.5)
        .scale(0.118, 0.13, 0.126).rotateX(-0.36).translate(0, 0.148, 0),
      ellipsoid(0.112, 0.17, 0.06, 0, 0.06, -0.068, seg),
      ellipsoid(0.03, 0.12, 0.05, -0.098, 0.09, -0.012, seg),
      ellipsoid(0.03, 0.12, 0.05, 0.098, 0.09, -0.012, seg)
    ])),
    hairBun: g('hairBun', () => merge([
      new THREE.SphereGeometry(1, seg + 4, 6, 0, Math.PI * 2, 0, Math.PI * 0.52)
        .scale(0.113, 0.126, 0.122).rotateX(-0.45).translate(0, 0.146, 0),
      ellipsoid(0.058, 0.055, 0.055, 0, 0.23, -0.08, seg)
    ])),
    hairCap: g('hairCap', () => merge([
      new THREE.SphereGeometry(1, seg + 4, 6, 0, Math.PI * 2, 0, Math.PI * 0.5)
        .scale(0.117, 0.105, 0.126).translate(0, 0.175, 0),
      ellipsoid(0.074, 0.008, 0.07, 0, 0.176, 0.13, seg)
    ]))
  };
}

// Membuat satu manusia (tinggi ±1,75 m, menghadap +Z)
export function createHuman(options = {}) {
  const detail = options.detail || 'high';
  const P = partsFor(detail);
  const skinColor = options.skin ?? pick(SKIN_TONES);
  const style = options.hairStyle ?? pick(HAIR_STYLES);
  const mats = {
    skin: material(skinColor, 0.62),
    shirt: material(options.shirt ?? pick(SHIRT_TONES), 0.82),
    pants: material(options.pants ?? pick(PANTS_TONES), 0.88),
    shoes: material(options.shoes ?? 0x17171b, 0.45, 0.1),
    hair: material(options.hair ?? pick(HAIR_TONES), 0.6),
    eyes: material(0xf4f1ec, 0.3),
    dark: material(0x1a100c, 0.4),
    lips: material(0xa8554f, 0.45),
    belt: material(0x0c0c0e, 0.35, 0.3)
  };

  const group = new THREE.Group();
  const joint = (parent, x, y, z) => {
    const j = new THREE.Group();
    j.position.set(x, y, z);
    parent.add(j);
    return j;
  };
  const add = (parent, geo, slot) => {
    const mesh = new THREE.Mesh(geo, mats[slot]);
    mesh.userData.slot = slot;
    mesh.castShadow = detail === 'high';
    mesh.receiveShadow = detail === 'high';
    parent.add(mesh);
    return mesh;
  };

  const hips = joint(group, 0, 0.93, 0);
  add(hips, P.pelvis, 'pants');
  const spine = joint(hips, 0, 0.1, 0);
  add(spine, P.torso, 'shirt');
  const neck = joint(spine, 0, 0.48, 0);
  add(neck, P.neck, 'skin');
  const head = joint(neck, 0, 0.04, 0);
  add(head, P.head, 'skin');
  add(head, P[{ short: 'hairShort', long: 'hairLong', bun: 'hairBun', cap: 'hairCap' }[style]], 'hair');
  if (detail === 'high') {
    add(hips, P.belt, 'belt');
    add(head, P.face, 'skin');
    add(head, P.eyes, 'eyes');
    add(head, P.features, 'dark');
    add(head, P.lips, 'lips');
  }

  const J = { hips, spine, neck, head };
  for (const [side, k] of [['L', -1], ['R', 1]]) {
    const shoulder = joint(spine, k * 0.2, 0.405, 0);
    add(shoulder, P.upperArm, options.longSleeve ? 'shirt' : 'skin');
    add(shoulder, P.sleeve, 'shirt');
    const elbow = joint(shoulder, 0, -0.29, 0);
    add(elbow, P.foreArm, options.longSleeve ? 'shirt' : 'skin');
    const wrist = joint(elbow, 0, -0.26, 0);
    add(wrist, P.hand, 'skin');
    const leg = joint(hips, k * 0.092, -0.03, 0);
    add(leg, P.thigh, 'pants');
    const knee = joint(leg, 0, -0.42, 0);
    add(knee, P.shin, 'pants');
    const ankle = joint(knee, 0, -0.4, 0);
    add(ankle, P.shoe, 'shoes');
    Object.assign(J, { ['shoulder' + side]: shoulder, ['elbow' + side]: elbow, ['wrist' + side]: wrist, ['leg' + side]: leg, ['knee' + side]: knee });
  }

  const height = options.height ?? 0.95 + Math.random() * 0.09;
  group.scale.setScalar(height);
  return { group, joints: J, phase: Math.random() * Math.PI * 2 };
}

function set(j, x = 0, y = 0, z = 0) {
  j.rotation.set(x, y, z);
}

// Pose + gerakan. energy 0 = santai, 1 = konser live
export function animateHuman(human, action, time, energy = 0) {
  const J = human.joints;
  const t = time + human.phase;
  const breathe = Math.sin(t * 1.7);
  const slow = Math.sin(t * 0.8);
  const beat = Math.sin(time * (3 + energy * 4) + human.phase);
  const pulse = Math.abs(beat);

  // Dasar: berdiri alami dengan perpindahan berat badan
  J.hips.position.set(slow * 0.018, 0.93, 0);
  set(J.hips, 0, 0, slow * 0.025);
  set(J.spine, 0.015 + breathe * 0.012, slow * 0.05, -slow * 0.035);
  set(J.neck, 0, 0, 0);
  set(J.head, breathe * 0.02, Math.sin(t * 0.47) * 0.22, 0);
  set(J.shoulderL, 0.03, 0, -0.1 - breathe * 0.012);
  set(J.shoulderR, 0.03, 0, 0.1 + breathe * 0.012);
  set(J.elbowL, -0.18);
  set(J.elbowR, -0.18);
  set(J.wristL);
  set(J.wristR);
  set(J.legL, 0, -0.07, -0.035 - slow * 0.025);
  set(J.legR, 0, 0.07, 0.035 - slow * 0.025);
  set(J.kneeL, 0.03);
  set(J.kneeR, 0.03);

  const groove = (amount) => {
    const dip = pulse * amount;
    J.hips.position.y = 0.93 - dip * 0.07;
    J.legL.rotation.x = J.legR.rotation.x = -dip * 0.22;
    J.kneeL.rotation.x = J.kneeR.rotation.x = 0.03 + dip * 0.44;
    J.head.rotation.x += beat * 0.13 * amount;
  };
  const sit = () => {
    J.hips.position.set(0, 0.6, 0);
    set(J.hips);
    set(J.legL, -1.5, -0.2, 0);
    set(J.legR, -1.5, 0.2, 0);
    set(J.kneeL, 1.5);
    set(J.kneeR, 1.5);
  };

  switch (action) {
    case 'sing':
      groove(energy * 0.8 + 0.1);
      set(J.shoulderR, -0.62, 0, 0.12);
      set(J.elbowR, -1.95, 0, -0.35);
      set(J.shoulderL, -0.25 - energy * (1.2 + Math.sin(t * 1.9) * 0.8), 0, -0.35 - energy * 0.3);
      set(J.elbowL, -0.55 - Math.sin(t * 2.3) * 0.3);
      J.spine.rotation.y = Math.sin(t * 1.1) * (0.08 + energy * 0.22);
      J.head.rotation.x = -0.06 - energy * pulse * 0.1;
      break;
    case 'guitar':
      groove(energy);
      set(J.shoulderL, -0.42, 0, -0.42);
      set(J.elbowL, -1.15, 0.4, 0.15);
      set(J.shoulderR, -0.12, 0, 0.3);
      set(J.elbowR, -1.3 + Math.sin(time * 14) * (0.05 + energy * 0.2), -0.5, -0.35);
      J.spine.rotation.x += 0.06 + energy * beat * 0.08;
      J.legL.rotation.z -= 0.08;
      J.legR.rotation.z += 0.08;
      break;
    case 'drum': {
      sit();
      const a = Math.sin(time * (5 + energy * 7) + human.phase);
      set(J.shoulderL, -0.55 + a * 0.18, 0, -0.28);
      set(J.shoulderR, -0.55 - a * 0.18, 0, 0.28);
      set(J.elbowL, -1.05 - a * 0.42);
      set(J.elbowR, -1.05 + a * 0.42);
      J.spine.rotation.x = 0.12 + pulse * 0.05;
      J.head.rotation.x = beat * (0.05 + energy * 0.16);
      break;
    }
    case 'keys':
    case 'dj': {
      groove(action === 'dj' ? energy : energy * 0.5);
      const a = Math.sin(time * 9 + human.phase);
      set(J.shoulderL, -0.42, 0, -0.14);
      set(J.shoulderR, -0.42, 0, 0.14);
      set(J.elbowL, -1.12 + a * 0.08);
      set(J.elbowR, -1.12 - a * 0.08);
      J.spine.rotation.x = 0.16;
      if (action === 'dj' && energy > 0.5 && Math.sin(time * 0.9 + human.phase) > 0) {
        set(J.shoulderR, -2.7 + beat * 0.25, 0, 0.25);
        set(J.elbowR, -0.4);
      }
      break;
    }
    case 'sax':
      groove(energy * 0.6);
      set(J.shoulderL, -0.38, 0, -0.14);
      set(J.shoulderR, -0.22, 0, 0.14);
      set(J.elbowL, -1.5, 0, 0.45);
      set(J.elbowR, -1.2, 0, -0.45);
      J.spine.rotation.x = -0.03 + Math.sin(t * 1.4) * (0.05 + energy * 0.12);
      break;
    case 'violin':
      sit();
      set(J.shoulderL, -1.05, 0, -0.45);
      set(J.elbowL, -1.45, 0, 0.35);
      set(J.shoulderR, -0.72, 0, 0.22);
      set(J.elbowR, -1.25 + Math.sin(time * 4 + human.phase) * 0.4, 0, -0.4);
      set(J.head, 0.12, -0.35, -0.22);
      break;
    case 'type': {
      sit();
      const tap = Math.sin(time * 11 + human.phase) * 0.05;
      set(J.shoulderL, -0.5, 0, -0.1);
      set(J.shoulderR, -0.5, 0, 0.1);
      set(J.elbowL, -1.05 + tap);
      set(J.elbowR, -1.05 - tap);
      J.spine.rotation.x = 0.08;
      break;
    }
    case 'sit':
      sit();
      set(J.shoulderL, -0.45, 0, -0.1);
      set(J.shoulderR, -0.45, 0, 0.1);
      set(J.elbowL, -0.85);
      set(J.elbowR, -0.85);
      break;
    case 'conduct':
      set(J.shoulderL, -1.05 + Math.sin(time * 3) * 0.35, 0, -0.45);
      set(J.shoulderR, -1.15 - Math.sin(time * 3) * 0.45, 0, 0.35 + Math.cos(time * 1.5) * 0.25);
      set(J.elbowL, -0.75);
      set(J.elbowR, -0.65);
      break;
    case 'dance': {
      const k = 0.35 + energy * 0.65;
      groove(k);
      J.hips.position.x = Math.sin(time * 3.2 + human.phase) * 0.11 * k;
      J.hips.rotation.y = Math.sin(time * 1.6 + human.phase) * 0.4 * k;
      J.spine.rotation.z = Math.sin(time * 3.2 + human.phase) * -0.16 * k;
      set(J.shoulderL, -0.5 - (1 + beat) * 0.85 * k, 0, -0.55);
      set(J.shoulderR, -0.5 - (1 - beat) * 0.85 * k, 0, 0.55);
      set(J.elbowL, -1 + beat * 0.5);
      set(J.elbowR, -1 - beat * 0.5);
      break;
    }
    case 'cheer':
      groove(energy);
      set(J.shoulderL, -2.75 + beat * 0.22, 0, -0.32);
      set(J.shoulderR, -2.75 - beat * 0.22, 0, 0.32);
      set(J.elbowL, -0.35);
      set(J.elbowR, -0.35);
      J.head.rotation.x = -0.15;
      break;
    case 'phone':
      set(J.shoulderR, -1.95, 0, 0.08);
      set(J.elbowR, -0.85, 0, -0.15);
      J.head.rotation.set(-0.08, 0, 0);
      break;
    case 'clap':
      set(J.shoulderL, -0.95, 0, 0.1);
      set(J.shoulderR, -0.95, 0, -0.1);
      set(J.elbowL, -1.2, 0, 0.45 - pulse * 0.3);
      set(J.elbowR, -1.2, 0, -0.45 + pulse * 0.3);
      break;
    default:
      break;
  }
}

// Membekukan satu pose menjadi geometry per bagian warna, untuk ribuan penonton
export function bakePose(action, options = {}) {
  const human = createHuman({ detail: 'low', height: 1, ...options });
  human.phase = options.phase ?? 0.6;
  animateHuman(human, action, 0.35, 0.4);
  human.group.updateMatrixWorld(true);
  const slots = {};
  human.group.traverse((o) => {
    if (!o.isMesh) return;
    const slot = o.userData.slot === 'shoes' ? 'pants' : o.userData.slot;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
    (slots[slot] = slots[slot] || []).push(g);
  });
  const out = {};
  for (const [slot, list] of Object.entries(slots)) {
    out[slot] = mergeGeometries(list);
    list.forEach((g) => g.dispose());
  }
  return out;
}
