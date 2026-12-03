// concert/js/engine3d/officeBuilder.js
import * as THREE from 'https://esm.sh/three@0.160.0';
import { STUDIO_THEMES } from '../managementEngine.js';

export function buildPromoterOffice(officeTier = 1, officeTheme = 'modern_dark', furnitureLayout = [], hiredStaff = []) {
    const group = new THREE.Group();
    group.name = 'PromoterOfficeRoot';

    // Dimensi ruangan berdasarkan tier kantor
    const tierConfigs = {
        1: { w: 8, d: 7, h: 3.4, wallColor: 0xd8dee9, floorColor: 0x4c566a, accent: 0x3b82f6, hasMezzanine: false, isStudio: false },
        2: { w: 11, d: 9, h: 4.5, wallColor: 0xcbd5e1, floorColor: 0x334155, accent: 0x6366f1, hasMezzanine: true, isStudio: false },
        3: { w: 14, d: 11, h: 4.2, wallColor: 0xe7e5e4, floorColor: 0x57534e, accent: 0xd97706, hasMezzanine: true, isStudio: false },
        4: { w: 18, d: 14, h: 5.2, wallColor: 0x161922, floorColor: 0x0f1117, accent: 0x6366f1, hasMezzanine: true, isStudio: true }
    };

    const cfg = { ...(tierConfigs[officeTier] || tierConfigs[1]) };

    // Terapkan tema kustom jika Tier 4 (Creative Studio)
    if (officeTier >= 4 && STUDIO_THEMES[officeTheme]) {
        const theme = STUDIO_THEMES[officeTheme];
        cfg.wallColor = theme.wallColor;
        cfg.floorColor = theme.floorColor;
        cfg.accent = theme.accentColor;
    }

    // 1. Lantai Ruangan
    const floorGeo = new THREE.BoxGeometry(cfg.w, 0.25, cfg.d);
    const floorMat = new THREE.MeshStandardMaterial({
        color: cfg.floorColor,
        roughness: cfg.isStudio ? 0.35 : 0.65,
        metalness: cfg.isStudio ? 0.2 : 0.05
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -0.125;
    floor.receiveShadow = true;
    group.add(floor);

    // 2. Dinding Belakang & Kiri (Cutaway view agar kamera orbit leluasa melihat isi ruangan)
    const wallMat = new THREE.MeshStandardMaterial({ color: cfg.wallColor, roughness: 0.75 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, cfg.h, 0.25), wallMat);
    backWall.position.set(0, cfg.h / 2, -cfg.d / 2);
    backWall.receiveShadow = true;
    group.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, cfg.h, cfg.d), wallMat);
    leftWall.position.set(-cfg.w / 2, cfg.h / 2, 0);
    leftWall.receiveShadow = true;
    group.add(leftWall);

    // 3. Jendela Kaca Besar (Untuk masuknya cahaya Pagi/Siang/Sore/Malam dari luar)
    const windowFrame = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, cfg.h * 0.58, cfg.d * 0.55),
        new THREE.MeshStandardMaterial({
            color: 0x93c5fd,
            emissive: 0x1e3a8a,
            emissiveIntensity: 0.25,
            transparent: true,
            opacity: 0.45,
            roughness: 0.1
        })
    );
    windowFrame.position.set(-cfg.w / 2 + 0.05, cfg.h * 0.52, 0);
    group.add(windowFrame);

    // 4. Meja Utama Promotor (CEO)
    const mainDeskGroup = _createPromoterDesk(cfg.accent, officeTier);
    mainDeskGroup.position.set(-cfg.w * 0.22, 0, -cfg.d * 0.24);
    group.add(mainDeskGroup);

    // 5. Lantai Mezzanine / Tangga untuk Tier 2 ke atas
    if (cfg.hasMezzanine) {
        const mezz = new THREE.Mesh(
            new THREE.BoxGeometry(cfg.w * 0.42, 0.2, cfg.d * 0.45),
            new THREE.MeshStandardMaterial({ color: cfg.floorColor, roughness: 0.5 })
        );
        mezz.position.set(cfg.w * 0.28, cfg.h * 0.52, -cfg.d * 0.26);
        mezz.castShadow = true;
        mezz.receiveShadow = true;
        group.add(mezz);

        const rail = new THREE.Mesh(
            new THREE.BoxGeometry(cfg.w * 0.42, 0.85, 0.08),
            new THREE.MeshStandardMaterial({ color: cfg.accent, metalness: 0.6, roughness: 0.2 })
        );
        rail.position.set(cfg.w * 0.28, cfg.h * 0.52 + 0.45, -cfg.d * 0.04);
        group.add(rail);
    }

    // 6. Strip LED Neon Aksen Studio (Tier 4)
    if (cfg.isStudio) {
        const neonBar = new THREE.Mesh(
            new THREE.BoxGeometry(cfg.w * 0.75, 0.12, 0.12),
            new THREE.MeshStandardMaterial({ color: cfg.accent, emissive: cfg.accent, emissiveIntensity: 2.0 })
        );
        neonBar.position.set(0, cfg.h - 0.35, -cfg.d / 2 + 0.18);
        group.add(neonBar);
    }

    // 7. Lampu Ruangan Interior (Otomatis menyala lebih terang saat Sore & Malam)
    const interiorLight = new THREE.PointLight(cfg.isStudio ? cfg.accent : 0xfff3d6, 1.2, cfg.w * 1.8);
    interiorLight.position.set(0, cfg.h - 0.5, 0);
    interiorLight.name = 'OfficeInteriorLight';
    group.add(interiorLight);

    // 8. Penempatan Furnitur 3D Berdasarkan Slot Aktif
    const slotPositions = _getFurnitureSlotPositions(cfg.w, cfg.d);
    (furnitureLayout || []).forEach((slot, idx) => {
        const pos = slotPositions[slot.slotIndex ?? idx];
        if (!pos) return;
        const furnMesh = _createFurnitureMesh(slot.furnitureId, cfg.accent);
        furnMesh.position.set(pos.x, 0, pos.z);
        furnMesh.rotation.y = pos.rotY || 0;
        group.add(furnMesh);
    });

    // 9. Karakter 3D CEO & Kru Promotor yang Aktif di Kantor
    const staffCharacters = buildOfficeStaffCharacters(hiredStaff, cfg.w, cfg.d);
    group.add(staffCharacters);

    return group;
}

export function buildOfficeStaffCharacters(hiredStaff = [], roomW = 8, roomD = 7) {
    const staffGroup = new THREE.Group();
    staffGroup.name = 'OfficeStaffCharacters';

    // Karakter CEO (Player) duduk di belakang meja utama
    const ceoMesh = _createStylizedPerson({
        shirtColor: 0x6366f1,
        pantsColor: 0x0f172a,
        gender: 'MALE',
        staffTier: 'DIRECTOR',
        isSeated: true
    });
    ceoMesh.position.set(-roomW * 0.22, 0, -roomD * 0.24 - 0.65);
    staffGroup.add(ceoMesh);

    // Posisi kerja untuk maksimal 8 kru yang direkrut dari database
    const workSpots = [
        { x: roomW * 0.18, z: -roomD * 0.20, rotY: 0 },
        { x: -roomW * 0.26, z: roomD * 0.16, rotY: Math.PI / 2 },
        { x: roomW * 0.24, z: roomD * 0.16, rotY: -Math.PI / 2 },
        { x: 0.0, z: -roomD * 0.28, rotY: 0 },
        { x: -roomW * 0.30, z: -roomD * 0.02, rotY: Math.PI / 2 },
        { x: roomW * 0.30, z: -roomD * 0.02, rotY: -Math.PI / 2 },
        { x: -roomW * 0.12, z: roomD * 0.28, rotY: Math.PI },
        { x: roomW * 0.14, z: roomD * 0.28, rotY: Math.PI }
    ];

    const roleColors = {
        talent_liaison: 0xec4899,        // Pink/Magenta
        sponsor_exec: 0xf59e0b,          // Amber/Gold
        stage_manager: 0x10b981,         // Emerald
        finance_ticketing: 0x3b82f6,     // Royal Blue
        logistics_hospitality: 0x8b5cf6, // Violet
        security_licensing: 0xef4444     // Crimson
    };

    (hiredStaff || []).forEach((staff, idx) => {
        const spot = workSpots[idx % workSpots.length];
        const shirtColor = roleColors[staff.roleId] || 0x94a3b8;
        const person = _createStylizedPerson({
            shirtColor,
            pantsColor: 0x1e293b,
            gender: staff.gender || 'MALE',
            staffTier: staff.staffTier || 'JUNIOR',
            isSeated: false
        });
        person.position.set(spot.x, 0, spot.z);
        person.rotation.y = spot.rotY;
        person.userData = {
            candidateId: staff.candidateId,
            fullName: staff.name,
            phaseOffset: idx * 1.35
        };
        staffGroup.add(person);
    });

    return staffGroup;
}

export function animateOfficeStaff(officeGroup, elapsedTime) {
    if (!officeGroup) return;
    const staffGroup = officeGroup.getObjectByName('OfficeStaffCharacters');
    if (!staffGroup) return;

    staffGroup.children.forEach((person, idx) => {
        if (idx === 0) return; // CEO duduk tenang di meja utama
        const offset = person.userData?.phaseOffset || 0;
        person.position.y = Math.abs(Math.sin(elapsedTime * 2.4 + offset)) * 0.04;
        person.rotation.z = Math.sin(elapsedTime * 1.8 + offset) * 0.03;
    });
}

function _createStylizedPerson({ shirtColor, pantsColor, gender = 'MALE', staffTier = 'JUNIOR', isSeated = false }) {
    const person = new THREE.Group();
    const yOffset = isSeated ? -0.25 : 0;

    // Kaki / Celana
    const legs = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, isSeated ? 0.45 : 0.78, 0.26),
        new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.8 })
    );
    legs.position.y = isSeated ? 0.225 : 0.39;
    person.add(legs);

    // Badan / Seragam Divisi
    const torso = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.56, 0.26),
        new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.5 })
    );
    torso.position.y = 1.02 + yOffset;
    torso.castShadow = true;
    person.add(torso);

    // Lencana Pangkat Tier di Dada (Emas untuk Director, Perak untuk Lead)
    if (staffTier === 'DIRECTOR' || staffTier === 'LEAD') {
        const badgeColor = staffTier === 'DIRECTOR' ? 0xfacc15 : 0xe2e8f0;
        const badge = new THREE.Mesh(
            new THREE.BoxGeometry(0.1, 0.1, 0.04),
            new THREE.MeshStandardMaterial({ color: badgeColor, emissive: badgeColor, emissiveIntensity: 0.4 })
        );
        badge.position.set(0.12, 1.12 + yOffset, 0.14);
        person.add(badge);
    }

    // Kepala
    const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.6 })
    );
    head.position.y = 1.48 + yOffset;
    head.castShadow = true;
    person.add(head);

    // Rambut (Perbedaan visual untuk MALE vs FEMALE)
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.85 });
    const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
    hairTop.position.y = 1.50 + yOffset;
    person.add(hairTop);

    if (gender === 'FEMALE') {
        const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.14), hairMat);
        hairBack.position.set(0, 1.38 + yOffset, -0.14);
        person.add(hairBack);
    }

    return person;
}

function _createPromoterDesk(accentColor, tier) {
    const desk = new THREE.Group();
    const width = tier >= 3 ? 2.8 : 2.0;

    const top = new THREE.Mesh(
        new THREE.BoxGeometry(width, 0.1, 1.0),
        new THREE.MeshStandardMaterial({ color: tier >= 3 ? 0x1e293b : 0x78350f, roughness: 0.4 })
    );
    top.position.y = 0.78;
    top.castShadow = true;
    desk.add(top);

    const legGeo = new THREE.BoxGeometry(0.1, 0.78, 0.9);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5 });
    const leftLeg = new THREE.Mesh(legGeo, legMat);
    leftLeg.position.set(-width / 2 + 0.12, 0.39, 0);
    const rightLeg = new THREE.Mesh(legGeo, legMat);
    rightLeg.position.set(width / 2 - 0.12, 0.39, 0);
    desk.add(leftLeg, rightLeg);

    // Monitor / Laptop Kerja
    const screen = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.45, 0.05),
        new THREE.MeshStandardMaterial({ color: 0x090d16, emissive: accentColor, emissiveIntensity: 0.6 })
    );
    screen.position.set(0, 1.12, -0.15);
    desk.add(screen);

    return desk;
}

function _getFurnitureSlotPositions(w, d) {
    return [
        { x: -w * 0.32, z: d * 0.25, rotY: Math.PI / 2 },
        { x: w * 0.25, z: d * 0.25, rotY: -Math.PI / 2 },
        { x: 0, z: -d * 0.34, rotY: 0 },
        { x: w * 0.32, z: -d * 0.05, rotY: -Math.PI / 2 },
        { x: -w * 0.12, z: d * 0.32, rotY: Math.PI },
        { x: w * 0.15, z: -d * 0.32, rotY: 0 },
        { x: -w * 0.34, z: -d * 0.02, rotY: Math.PI / 2 },
        { x: w * 0.34, z: d * 0.12, rotY: -Math.PI / 2 },
        { x: 0, z: d * 0.05, rotY: 0 },
        { x: -w * 0.22, z: d * 0.34, rotY: Math.PI }
    ];
}

function _createFurnitureMesh(furnitureId, accentColor) {
    const item = new THREE.Group();

    if (furnitureId === 'coffee_corner') {
        const counter = new THREE.Mesh(
            new THREE.BoxGeometry(1.4, 0.9, 0.65),
            new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.5 })
        );
        counter.position.y = 0.45;
        const machine = new THREE.Mesh(
            new THREE.BoxGeometry(0.45, 0.42, 0.38),
            new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.2 })
        );
        machine.position.set(0, 1.1, 0);
        item.add(counter, machine);
    } else if (furnitureId === 'vip_lounge') {
        const sofa = new THREE.Mesh(
            new THREE.BoxGeometry(2.1, 0.45, 0.9),
            new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.7 })
        );
        sofa.position.y = 0.225;
        const back = new THREE.Mesh(
            new THREE.BoxGeometry(2.1, 0.55, 0.22),
            new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.7 })
        );
        back.position.set(0, 0.65, -0.34);
        item.add(sofa, back);
    } else if (furnitureId === 'pr_wall') {
        const board = new THREE.Mesh(
            new THREE.BoxGeometry(2.4, 1.6, 0.12),
            new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: accentColor, emissiveIntensity: 0.45 })
        );
        board.position.y = 1.1;
        item.add(board);
    } else if (furnitureId === 'sponsor_boardroom') {
        const table = new THREE.Mesh(
            new THREE.BoxGeometry(2.6, 0.12, 1.2),
            new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.3 })
        );
        table.position.y = 0.76;
        item.add(table);
    } else if (furnitureId === 'acoustics_lab') {
        const rack = new THREE.Mesh(
            new THREE.BoxGeometry(1.2, 1.7, 0.7),
            new THREE.MeshStandardMaterial({ color: 0x090d16, emissive: 0x10b981, emissiveIntensity: 0.35 })
        );
        rack.position.y = 0.85;
        item.add(rack);
    } else {
        const desk = new THREE.Mesh(
            new THREE.BoxGeometry(1.6, 0.76, 0.8),
            new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
        );
        desk.position.y = 0.38;
        item.add(desk);
    }

    item.traverse(obj => {
        if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
        }
    });

    return item;
}
