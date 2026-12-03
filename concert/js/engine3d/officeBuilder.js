import * as THREE from 'three';
import { STUDIO_THEMES } from '../managementEngine.js?v=2';

export function buildPromoterOffice(officeTier = 1, officeTheme = 'modern_dark', furnitureLayout = [], hiredStaff = []) {
  const group = new THREE.Group();
  group.name = 'PromoterOfficeRoot';

  const tierNum = Number(officeTier) || 1;
  const scale = 1 + (tierNum - 1) * 0.25;
  const roomW = 9.0 * scale;
  const roomD = 8.0 * scale;
  const wallH = 3.8 * scale;
  const halfW = roomW / 2;
  const halfD = roomD / 2;

  const theme = STUDIO_THEMES[officeTheme] || STUDIO_THEMES.modern_dark;
  const wallColor = tierNum === 4
    ? theme.wallColor
    : tierNum === 1
      ? 0x334155
      : tierNum === 2
        ? 0x1e293b
        : 0x0f172a;
  const floorColor = tierNum === 4
    ? theme.floorColor
    : tierNum === 1
      ? 0x475569
      : tierNum === 2
        ? 0x334155
        : 0x1e293b;
  const accentColor = tierNum === 4 ? theme.accentColor : 0x38bdf8;

  // 1. Lantai & Plafon Tertutup (Anti-noclip saat kamera mendongak/menunduk)
  const floorMat = new THREE.MeshStandardMaterial({
    color: floorColor,
    roughness: 0.72,
    metalness: 0.12
  });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.25, roomD), floorMat);
  floor.position.y = -0.125;
  floor.receiveShadow = true;
  group.add(floor);

  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.85
  });
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.2, roomD), ceilingMat);
  ceiling.position.y = wallH + 0.1;
  group.add(ceiling);

  // Panel Lampu Plafon LED
  const panelLightMesh = new THREE.Mesh(
    new THREE.BoxGeometry(roomW * 0.45, 0.08, roomD * 0.35),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc })
  );
  panelLightMesh.position.set(0, wallH - 0.04, 0);
  group.add(panelLightMesh);

  // 2. Empat Dinding Penuh Tertutup
  const wallMat = new THREE.MeshStandardMaterial({
    color: wallColor,
    roughness: 0.8
  });

  // Dinding Belakang (Z = -halfD)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.3, wallH, 0.25), wallMat);
  backWall.position.set(0, wallH / 2, -halfD - 0.12);
  backWall.receiveShadow = true;
  group.add(backWall);

  // Dinding Depan dengan Pintu Masuk (Z = +halfD)
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.3, wallH, 0.25), wallMat);
  frontWall.position.set(0, wallH / 2, halfD + 0.12);
  frontWall.receiveShadow = true;
  group.add(frontWall);

  const doorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 2.3, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.4, roughness: 0.4 })
  );
  doorMesh.position.set(halfW * 0.45, 1.15, halfD + 0.1);
  group.add(doorMesh);

  // Dinding Kanan (X = +halfW)
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, wallH, roomD + 0.3), wallMat);
  rightWall.position.set(halfW + 0.12, wallH / 2, 0);
  rightWall.receiveShadow = true;
  group.add(rightWall);

  // Dinding Kiri dengan Jendela Kaca Besar (X = -halfW)
  const leftWallLower = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.0, roomD + 0.3), wallMat);
  leftWallLower.position.set(-halfW - 0.12, 0.5, 0);
  group.add(leftWallLower);

  const upperHeight = Math.max(0.2, wallH - 2.9);
  const leftWallUpper = new THREE.Mesh(new THREE.BoxGeometry(0.25, upperHeight, roomD + 0.3), wallMat);
  leftWallUpper.position.set(-halfW - 0.12, 2.9 + upperHeight / 2, 0);
  group.add(leftWallUpper);

  // Panel Pemandangan Langit di Balik Jendela (Sinkron dengan Pagi / Siang / Sore / Malam)
  const windowSky = new THREE.Mesh(
    new THREE.PlaneGeometry(roomD * 0.85, 1.9),
    new THREE.MeshBasicMaterial({ color: 0xbae6fd })
  );
  windowSky.name = 'OfficeWindowSky';
  windowSky.rotation.y = Math.PI / 2;
  windowSky.position.set(-halfW - 0.02, 1.95, 0);
  group.add(windowSky);

  // List Neon Aksen Dinding
  const neonTrim = new THREE.Mesh(
    new THREE.BoxGeometry(roomW * 0.96, 0.07, 0.07),
    new THREE.MeshBasicMaterial({ color: accentColor })
  );
  neonTrim.position.set(0, wallH - 0.25, -halfD + 0.04);
  group.add(neonTrim);

  // 3. Meja Utama Founder / CEO
  const deskGroup = new THREE.Group();
  const deskTop = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.09, 1.05),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.45 })
  );
  deskTop.position.y = 0.78;
  deskTop.castShadow = true;
  deskGroup.add(deskTop);

  const legGeo = new THREE.BoxGeometry(0.08, 0.78, 0.9);
  const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 });
  const legL = new THREE.Mesh(legGeo, legMat);
  legL.position.set(-1.05, 0.39, 0);
  const legR = new THREE.Mesh(legGeo, legMat);
  legR.position.set(1.05, 0.39, 0);
  deskGroup.add(legL, legR);

  const monitor = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.52, 0.05),
    new THREE.MeshStandardMaterial({
      color: 0x020617,
      emissive: accentColor,
      emissiveIntensity: 0.45
    })
  );
  monitor.position.set(0, 1.12, -0.22);
  deskGroup.add(monitor);

  deskGroup.position.set(-halfW * 0.38, 0, -halfD * 0.45);
  group.add(deskGroup);

  // 4. Render Furnitur Buff yang Sudah Dibeli
  const slotCoords = [
    [halfW * 0.48, 0, -halfD * 0.48],
    [halfW * 0.48, 0, halfD * 0.15],
    [-halfW * 0.48, 0, halfD * 0.38],
    [0, 0, -halfD * 0.58],
    [0, 0, halfD * 0.42],
    [halfW * 0.22, 0, -halfD * 0.2]
  ];

  (furnitureLayout || []).forEach((slot, idx) => {
    const pos = slotCoords[idx % slotCoords.length];
    const furnMesh = createFurnitureMesh(slot.furnitureId, accentColor);
    furnMesh.position.set(pos[0], 0, pos[2]);
    group.add(furnMesh);
  });

  // 5. Render Karakter 3D Kru Aktif
  const staffCoords = [
    [halfW * 0.28, 0, -halfD * 0.12],
    [halfW * 0.28, 0, halfD * 0.32],
    [-halfW * 0.12, 0, halfD * 0.18],
    [halfW * 0.52, 0, -halfD * 0.18],
    [-halfW * 0.42, 0, halfD * 0.05],
    [0, 0, -halfD * 0.22],
    [halfW * 0.12, 0, halfD * 0.45],
    [-halfW * 0.22, 0, -halfD * 0.52]
  ];

  (hiredStaff || []).forEach((staff, idx) => {
    const pos = staffCoords[idx % staffCoords.length];
    const charMesh = createStaffCharacterMesh(staff, idx);
    charMesh.position.set(pos[0], 0, pos[2]);
    charMesh.userData = { isOfficeStaff: true, phase: idx * 1.35, staffData: staff };
    group.add(charMesh);
  });

  // 6. Pencahayaan Interior Ruangan
  const interiorLight = new THREE.PointLight(0xfff1d6, 1.35, 22);
  interiorLight.name = 'OfficeInteriorLight';
  interiorLight.position.set(0, wallH - 0.35, 0);
  interiorLight.castShadow = true;
  group.add(interiorLight);

  group.userData.roomBounds = {
    room: {
      halfW: halfW - 0.35,
      minZ: -halfD + 0.35,
      maxZ: halfD - 0.35,
      height: wallH - 0.25
    },
    center: [0, 1.35, 0],
    defaultCam: [halfW * 0.55, 2.35, halfD * 0.62]
  };

  return group;
}

function createFurnitureMesh(furnitureId, accentColor) {
  const fGroup = new THREE.Group();
  if (furnitureId === 'furn_coffee_bar') {
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.95, 0.65),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 })
    );
    counter.position.y = 0.475;
    const machine = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.4, 0.35),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85 })
    );
    machine.position.set(0, 1.15, 0);
    fGroup.add(counter, machine);
  } else if (furnitureId === 'furn_media_wall') {
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 1.45, 2.1),
      new THREE.MeshStandardMaterial({
        color: 0x020617,
        emissive: accentColor,
        emissiveIntensity: 0.65
      })
    );
    screen.position.y = 1.35;
    fGroup.add(screen);
  } else if (furnitureId === 'furn_vip_lounge') {
    const sofa = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.55, 0.75),
      new THREE.MeshStandardMaterial({ color: 0x4f46e5, roughness: 0.75 })
    );
    sofa.position.y = 0.275;
    fGroup.add(sofa);
  } else {
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.75, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x1e293b })
    );
    desk.position.y = 0.375;
    const pc = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.35, 0.05),
      new THREE.MeshStandardMaterial({
        color: 0x020617,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.4
      })
    );
    pc.position.set(0, 0.95, -0.15);
    fGroup.add(desk, pc);
  }
  return fGroup;
}

function createStaffCharacterMesh(staff, idx) {
  const char = new THREE.Group();
  const shirtColors = [0x38bdf8, 0xf43f5e, 0x10b981, 0xf59e0b, 0xa855f7, 0xec4899];
  const color = shirtColors[idx % shirtColors.length];

  const legs = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.75, 10),
    new THREE.MeshStandardMaterial({ color: 0x0f172a })
  );
  legs.position.y = 0.375;

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.16, 0.65, 12),
    new THREE.MeshStandardMaterial({ color })
  );
  torso.position.y = 1.05;
  torso.castShadow = true;

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 14, 14),
    new THREE.MeshStandardMaterial({ color: 0xfdba74 })
  );
  head.position.y = 1.56;

  char.add(legs, torso, head);
  return char;
}

export function animateOfficeStaff(officeGroup, timeSeconds) {
  if (!officeGroup) return;
  officeGroup.children.forEach((child) => {
    if (child.userData && child.userData.isOfficeStaff) {
      const p = child.userData.phase || 0;
      child.position.y = Math.abs(Math.sin(timeSeconds * 2.2 + p)) * 0.04;
      child.rotation.y = Math.sin(timeSeconds * 0.9 + p) * 0.4;
    }
  });
}
