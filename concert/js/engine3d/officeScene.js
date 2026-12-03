// Kantor agensi 3D: interior bergaya studio dengan jendela kota, meja kerja, dan kru
import * as THREE from 'three';
import { createHuman, animateHuman } from './humanoid.js?v=31';

const THEMES = {
  modern_dark: { floor: '#6b5a4c', wall: 0x2b3345, accent: 0x38bdf8, sofa: 0x33415c, rug: 0x1e293b },
  warm_wood: { floor: '#9a6b43', wall: 0x6d5444, accent: 0xf59e0b, sofa: 0x8a4b32, rug: 0x4a2f24 },
  cyber_neon: { floor: '#352f52', wall: 0x1b1735, accent: 0xc026d3, sofa: 0x3b2a68, rug: 0x171233 }
};

function texture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function planks(base) {
  return (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      for (let x = (y / 32 % 3) * -70; x < w; x += 210) {
        g.fillStyle = `rgba(${Math.random() > 0.5 ? '255,240,220' : '0,0,0'},${Math.random() * 0.12})`;
        g.fillRect(x, y, 208, 30);
      }
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(0, y + 30, w, 2);
    }
  };
}

function skyline(g, w, h) {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#10204a');
  sky.addColorStop(0.65, '#6c5b95');
  sky.addColorStop(1, '#f2a06f');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  for (const [shade, top] of [['#2b2d52', 0.45], ['#121830', 0.25]]) {
    for (let x = 0; x < w;) {
      const bw = 28 + Math.random() * 46;
      const bh = h * (top + Math.random() * 0.35);
      g.fillStyle = shade;
      g.fillRect(x, h - bh, bw, bh);
      for (let wx = x + 5; wx < x + bw - 6; wx += 9) {
        for (let wy = h - bh + 7; wy < h - 6; wy += 11) {
          if (Math.random() > 0.7) {
            g.fillStyle = Math.random() > 0.25 ? '#ffd98f' : '#bfe0ff';
            g.fillRect(wx, wy, 4, 5);
          }
        }
      }
      x += bw + 3;
    }
  }
}

function chart(color) {
  return (g, w, h) => {
    g.fillStyle = '#070b14';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#' + color.toString(16).padStart(6, '0');
    g.fillRect(12, 10, w * 0.42, 9);
    for (let i = 0; i < 12; i++) {
      const bar = 12 + Math.random() * (h * 0.55);
      g.fillRect(14 + i * ((w - 28) / 12), h - 12 - bar, (w - 28) / 18, bar);
    }
  };
}

export function buildOffice(group, { tier = 1, theme = 'modern_dark', furniture = [], staff = [] }) {
  const pal = THEMES[theme] || THEMES.modern_dark;
  const w = 14 + tier * 2.6;
  const d = 11 + tier * 1.8;
  const wallH = 4.2 + tier * 0.25;
  const owned = [];
  const people = [];
  const own = (x) => { owned.push(x); return x; };

  const mats = new Map();
  const mat = (color, roughness = 0.7, metalness = 0.05) => {
    const key = `${color}|${roughness}|${metalness}`;
    if (!mats.has(key)) mats.set(key, own(new THREE.MeshStandardMaterial({ color, roughness, metalness })));
    return mats.get(key);
  };
  const glow = (color, k) => own(new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k }));
  const boxGeo = own(new THREE.BoxGeometry(1, 1, 1));
  const cylGeo = own(new THREE.CylinderGeometry(0.5, 0.5, 1, 20));
  const leafGeo = own(new THREE.IcosahedronGeometry(0.5, 1));

  const add = (geo, material, size, pos, parent = group, rot) => {
    const m = new THREE.Mesh(geo, material);
    m.scale.set(...size);
    m.position.set(...pos);
    if (rot) m.rotation.set(...rot);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const box = (material, size, pos, parent, rot) => add(boxGeo, material, size, pos, parent, rot);
  const cyl = (material, size, pos, parent, rot) => add(cylGeo, material, size, pos, parent, rot);
  const at = (x, z, ry = 0) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    group.add(g);
    return g;
  };
  const picture = (map, width, height, pos, ry = 0, bright = 1) => {
    const material = own(new THREE.MeshBasicMaterial({ map: own(map), color: new THREE.Color().setScalar(bright) }));
    const m = new THREE.Mesh(own(new THREE.PlaneGeometry(width, height)), material);
    m.position.set(...pos);
    m.rotation.y = ry;
    group.add(m);
  };
  const person = (parent, x, z, ry, action, look = {}) => {
    const human = createHuman(look);
    const holder = new THREE.Group();
    holder.position.set(x, 0, z);
    holder.rotation.y = ry;
    holder.add(human.group);
    parent.add(holder);
    animateHuman(human, action, 0, 0);
    people.push({ human, action });
  };

  // Lantai kayu, dinding, plin, dan karpet
  const wood = own(texture(512, 512, planks(pal.floor)));
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
  wood.repeat.set(w / 6, d / 6);
  box(own(new THREE.MeshStandardMaterial({ map: wood, roughness: 0.42 })), [w, 0.3, d], [0, -0.15, 0]);
  const wall = mat(pal.wall, 0.9);
  box(wall, [w, wallH, 0.3], [0, wallH / 2, -d / 2 - 0.15]);
  for (const k of [-1, 1]) {
    box(wall, [0.3, wallH, d], [k * (w / 2 + 0.15), wallH / 2, 0]);
    box(mat(0x11141c, 0.5), [0.06, 0.16, d], [k * (w / 2 - 0.02), 0.08, 0]);
  }
  const strip = glow(pal.accent, 1.5);
  box(strip, [w - 0.2, 0.06, 0.06], [0, wallH - 0.12, -d / 2 + 0.04]);
  box(mat(pal.rug, 0.95), [w * 0.42, 0.02, d * 0.36], [0, 0.012, d * 0.14]);

  // Jendela besar dengan pemandangan kota
  const winW = w * 0.62;
  const winH = wallH * 0.64;
  const winY = wallH * 0.52;
  picture(texture(1024, 384, skyline), winW, winH, [0, winY, -d / 2 + 0.02]);
  const frame = mat(0x151922, 0.35, 0.7);
  for (let i = 0; i <= 5; i++) box(frame, [0.07, winH + 0.1, 0.09], [-winW / 2 + (i * winW) / 5, winY, -d / 2 + 0.07]);
  for (const k of [-1, 0, 1]) box(frame, [winW + 0.1, 0.07, 0.09], [0, winY + (k * winH) / 2, -d / 2 + 0.07]);

  // Poster konser abstrak di dinding samping
  [[0xf43f5e, -1], [0x38bdf8, 1]].forEach(([color, k]) => {
    for (let i = 0; i < 2; i++) {
      const z = -d * 0.12 + i * 2.1;
      box(frame, [0.06, 1.75, 1.3], [k * (w / 2 - 0.03), 2.35, z]);
      picture(texture(192, 256, (g, cw, ch) => {
        const grad = g.createLinearGradient(0, 0, cw, ch);
        grad.addColorStop(0, '#' + color.toString(16).padStart(6, '0'));
        grad.addColorStop(1, '#14102b');
        g.fillStyle = grad;
        g.fillRect(0, 0, cw, ch);
        g.strokeStyle = 'rgba(255,255,255,0.7)';
        g.lineWidth = 4;
        for (let r = 20; r < 110; r += 18) {
          g.beginPath();
          g.arc(cw / 2, ch * 0.45, r, Math.PI * (i ? 0.1 : 1.1), Math.PI * (i ? 1.4 : 2.3));
          g.stroke();
        }
      }), 1.16, 1.6, [k * (w / 2 - 0.07), 2.35, z], -k * Math.PI / 2, 0.85);
    }
  });

  const chair = (g, z, color = 0x15171d) => {
    box(mat(color, 0.55), [0.56, 0.09, 0.52], [0, 0.53, z], g);
    box(mat(color, 0.55), [0.54, 0.72, 0.09], [0, 0.98, z - 0.3], g);
    cyl(mat(0x9aa3b2, 0.25, 0.9), [0.08, 0.46, 0.08], [0, 0.27, z], g);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      box(mat(0x9aa3b2, 0.25, 0.9), [0.05, 0.05, 0.34], [Math.sin(a) * 0.16, 0.05, z + Math.cos(a) * 0.16], g, [0, a, 0]);
    }
  };
  const monitor = (g, x, z) => {
    box(frame, [0.76, 0.46, 0.035], [x, 1.19, z], g);
    const screen = new THREE.Mesh(own(new THREE.PlaneGeometry(0.72, 0.42)),
      own(new THREE.MeshBasicMaterial({ map: own(texture(256, 150, chart(pal.accent))) })));
    screen.position.set(x, 1.19, z - 0.02);
    screen.rotation.y = Math.PI;
    g.add(screen);
    box(frame, [0.06, 0.18, 0.05], [x, 0.9, z + 0.03], g);
    box(frame, [0.28, 0.02, 0.18], [x, 0.81, z], g);
  };
  // Meja menghadap kamera: orang duduk di belakangnya
  const desk = (x, z, look, wide = 2) => {
    const g = at(x, z);
    box(mat(0xb08560, 0.35), [wide, 0.07, 0.95], [0, 0.76, 0], g);
    for (const k of [-1, 1]) box(frame, [0.07, 0.74, 0.85], [k * (wide / 2 - 0.1), 0.37, 0], g);
    monitor(g, -0.42, 0.2);
    if (wide > 2.2) monitor(g, 0.42, 0.2);
    box(mat(0x20242e, 0.5), [0.52, 0.02, 0.17], [0, 0.81, -0.18], g);
    cyl(mat(0xf1f5f9, 0.35), [0.1, 0.13, 0.1], [wide / 2 - 0.28, 0.86, -0.15], g);
    chair(g, -0.75);
    if (look) person(g, 0, -0.72, 0, 'type', look);
  };

  const crew = (staff || []).slice(0, 8);
  desk(0, -d * 0.2, { shirt: 0x1f2937, longSleeve: true }, 2.8);
  const slots = [[-w * 0.3, -d * 0.18], [w * 0.3, -d * 0.18], [-w * 0.32, d * 0.08], [w * 0.32, d * 0.08]];
  slots.slice(0, Math.min(4, tier + 1)).forEach(([x, z], i) => desk(x, z, i < crew.length ? {} : null));
  crew.slice(4).forEach((_, i) => person(group, -2.4 + i * 1.5, d * 0.34, Math.PI * (i % 2 ? 0.85 : 1.15), i % 2 ? 'phone' : 'idle'));

  // Sofa dan meja kopi
  const lounge = at(0, d * 0.16);
  const sofa = mat(pal.sofa, 0.92);
  box(sofa, [2.6, 0.34, 0.9], [0, 0.3, 1], lounge);
  box(sofa, [2.6, 0.62, 0.24], [0, 0.65, 1.42], lounge);
  for (const k of [-1, 1]) box(sofa, [0.24, 0.5, 0.92], [k * 1.4, 0.48, 1], lounge);
  cyl(mat(0x0f1117, 0.15, 0.6), [1.25, 0.06, 1.25], [0, 0.42, -0.1], lounge);
  cyl(frame, [0.14, 0.4, 0.14], [0, 0.2, -0.1], lounge);

  // Tanaman
  const plant = (x, z, s = 1) => {
    cyl(mat(0xd6cfc4, 0.6), [0.55 * s, 0.6 * s, 0.55 * s], [x, 0.3 * s, z]);
    for (let i = 0; i < 9; i++) {
      add(leafGeo, mat(i % 2 ? 0x3f7d4a : 0x2f6139, 0.85), [0.42 * s, 0.62 * s, 0.42 * s], [
        x + Math.sin(i * 2.4) * 0.22 * s, (0.78 + i * 0.085) * s, z + Math.cos(i * 2.4) * 0.22 * s
      ], group, [Math.cos(i) * 0.5, 0, Math.sin(i) * 0.5]);
    }
  };
  plant(-w / 2 + 0.7, -d / 2 + 0.7, 1.25);
  plant(w / 2 - 0.7, -d / 2 + 0.7, 1.25);
  plant(-w / 2 + 0.7, d / 2 - 0.9);

  // Furnitur yang dibeli pemain
  const spots = [[-w / 2 + 1.1, d * 0.28, Math.PI / 2], [w / 2 - 1.1, d * 0.28, -Math.PI / 2],
    [-w * 0.24, d * 0.36, Math.PI], [w * 0.24, d * 0.36, Math.PI], [w / 2 - 1.1, -d * 0.34, -Math.PI / 2]];
  (furniture || []).slice(0, spots.length).forEach((item, i) => {
    const id = String((item && (item.furnitureId || item.id)) || item || '');
    const g = at(spots[i][0], spots[i][1], spots[i][2]);
    if (/espresso/.test(id)) {
      box(mat(0x5b3a28, 0.5), [2.2, 1, 0.7], [0, 0.5, 0], g);
      box(mat(0xe7e5e4, 0.2), [2.3, 0.07, 0.8], [0, 1.03, 0], g);
      box(mat(0xc7cdd6, 0.2, 0.95), [0.7, 0.48, 0.45], [-0.4, 1.3, -0.05], g);
      for (let n = 0; n < 4; n++) cyl(mat(0xf8fafc, 0.4), [0.12, 0.16, 0.12], [0.25 + n * 0.2, 1.14, 0.05], g);
    } else if (/war_room|led/.test(id)) {
      box(frame, [2.7, 1.65, 0.1], [0, 1.55, -0.2], g);
      const screen = new THREE.Mesh(own(new THREE.PlaneGeometry(2.55, 1.5)),
        own(new THREE.MeshBasicMaterial({ map: own(texture(512, 300, chart(pal.accent))) })));
      screen.position.set(0, 1.55, -0.14);
      g.add(screen);
      box(frame, [2, 0.7, 0.35], [0, 0.35, -0.15], g);
    } else if (/acoustic|booth/.test(id)) {
      box(mat(0x2b2f3a, 0.95), [2, 2.3, 0.14], [0, 1.15, -0.4], g);
      for (let x = 0; x < 6; x++) for (let y = 0; y < 6; y++) box(mat((x + y) % 2 ? 0x3d4352 : 0x181b22, 1), [0.29, 0.34, 0.07], [-0.78 + x * 0.31, 0.25 + y * 0.37, -0.31], g);
      cyl(mat(0xc7cdd6, 0.2, 0.9), [0.03, 1.45, 0.03], [0, 0.73, 0.15], g);
      cyl(mat(0x111318, 0.35, 0.7), [0.12, 0.26, 0.12], [0, 1.52, 0.15], g);
    } else if (/vip|suite/.test(id)) {
      box(mat(0x7a1f2b, 0.75), [1.9, 0.4, 0.75], [0, 0.3, -0.15], g);
      box(mat(0x7a1f2b, 0.75), [1.9, 0.75, 0.2], [0, 0.72, -0.48], g);
      cyl(mat(0xd4a84b, 0.22, 0.95), [0.65, 0.06, 0.65], [0, 0.55, 0.7], g);
      cyl(mat(0xd4a84b, 0.22, 0.95), [0.08, 0.55, 0.08], [0, 0.28, 0.7], g);
    } else {
      box(mat(0x8a6a4e, 0.45), [1.7, 1.9, 0.45], [0, 0.95, -0.2], g);
      for (let n = 0; n < 15; n++) box(mat([0x38bdf8, 0xf59e0b, 0xe2e8f0, 0xf43f5e][n % 4], 0.6), [0.16, 0.38, 0.1], [-0.65 + (n % 5) * 0.32, 0.42 + Math.floor(n / 5) * 0.6, 0.05], g);
    }
  });

  // Lampu gantung dan pencahayaan ruangan
  const warm = glow(0xffe2b8, 2);
  for (const x of [-w * 0.3, 0, w * 0.3]) {
    cyl(frame, [0.02, 0.9, 0.02], [x, wallH - 0.2, -d * 0.16]);
    cyl(frame, [0.7, 0.14, 0.7], [x, wallH - 0.68, -d * 0.16]);
    cyl(warm, [0.6, 0.03, 0.6], [x, wallH - 0.76, -d * 0.16]);
  }
  const key = new THREE.PointLight(0xffe4c4, 55, 40, 1.4);
  key.position.set(0, wallH + 0.8, d * 0.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.002;
  const accentLight = new THREE.PointLight(pal.accent, 12, 14, 1.6);
  accentLight.position.set(0, wallH - 0.6, -d / 2 + 1);
  group.add(key, accentLight, new THREE.HemisphereLight(0xe4ecff, 0x6a5240, 1.5));

  return { size: { w, d }, people, owned };
}
