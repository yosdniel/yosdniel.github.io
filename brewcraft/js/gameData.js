// Data statis BrewCraft 3D: bahan, resep, persona, staf, alat, dekorasi, skenario
export const GAME = { name: 'BrewCraft 3D', ns: 'brewcraft_3d_', openHour: 7, closeHour: 22, dayMinutes: 900 };

export const PHASES = [
  { id: 'MORNING', label: 'Morning Commute', from: 7, to: 10, tod: 'PAGI' },
  { id: 'MIDDAY', label: 'Midday & Lunch', from: 10, to: 15, tod: 'SIANG' },
  { id: 'GOLDEN', label: 'Golden Hour', from: 15, to: 19, tod: 'SORE' },
  { id: 'NIGHT', label: 'Late Night', from: 19, to: 22, tod: 'MALAM' }
];

export const DIFFICULTY = {
  chill: { label: 'Chill Sandbox', cash: 60_000_000, demand: 0.85, wear: 0.5, wage: 0.8, patience: 1.35, rent: 0.7 },
  standard: { label: 'Standard Tycoon', cash: 30_000_000, demand: 1, wear: 1, wage: 1, patience: 1, rent: 1 },
  hardcore: { label: 'Hardcore Rush', cash: 18_000_000, demand: 1.3, wear: 1.5, wage: 1.15, patience: 0.75, rent: 1.2 }
};

export const SCENARIOS = {
  sandbox: { label: 'Bebas (tanpa target)', days: 0, desc: 'Bangun kedai tanpa batas waktu.' },
  rainy_friday: {
    label: 'Rainy Friday Rush', days: 1, weather: 'HUJAN', demand: 1.4, reward: 6_000_000,
    desc: 'Hujan seharian. Layani minimal 70 pelanggan dengan rating rata-rata 3,8 atau lebih.',
    goal: (log) => log.served >= 70 && log.rating >= 3.8
  },
  zero_waste: {
    label: 'Zero-Waste Roastery', days: 7, roastery: true, reward: 12_000_000,
    desc: 'Selama 7 hari, total limbah bahan maksimal Rp 150.000 dan kas harus positif.',
    goal: (log, st) => st.scenarioWaste <= 150_000 && st.cash > 0
  },
  grand_opening: {
    label: '5-Star Grand Opening', days: 10, reward: 20_000_000,
    desc: 'Capai reputasi 4,2 bintang dalam 10 hari dengan total 400 pelanggan terlayani.',
    goal: (log, st) => st.rep >= 4.2 && st.scenarioServed >= 400
  }
};

export const ITEMS = {
  bean_house: { name: 'House Blend (sangrai)', unit: 'g', pack: 1000, cost: 180_000, shelf: 21, group: 'Biji' },
  bean_gayo: { name: 'Arabika Gayo (sangrai)', unit: 'g', pack: 1000, cost: 260_000, shelf: 21, group: 'Biji' },
  bean_robusta: { name: 'Robusta Temanggung (sangrai)', unit: 'g', pack: 1000, cost: 150_000, shelf: 21, group: 'Biji' },
  bean_ethiopia: { name: 'Single Origin Ethiopia (sangrai)', unit: 'g', pack: 1000, cost: 380_000, shelf: 21, group: 'Biji' },
  green_gayo: { name: 'Green Bean Gayo', unit: 'g', pack: 1000, cost: 160_000, shelf: 120, group: 'Roastery' },
  milk_fresh: { name: 'Susu Segar', unit: 'ml', pack: 1000, cost: 22_000, shelf: 4, group: 'Susu' },
  milk_oat: { name: 'Susu Oat', unit: 'ml', pack: 1000, cost: 48_000, shelf: 7, group: 'Susu' },
  milk_soy: { name: 'Susu Kedelai', unit: 'ml', pack: 1000, cost: 28_000, shelf: 5, group: 'Susu' },
  milk_skim: { name: 'Susu Skim', unit: 'ml', pack: 1000, cost: 24_000, shelf: 5, group: 'Susu' },
  syrup_gula_aren: { name: 'Sirup Gula Aren', unit: 'ml', pack: 1000, cost: 55_000, shelf: 60, group: 'Sirup' },
  syrup_vanilla: { name: 'Sirup Vanilla', unit: 'ml', pack: 1000, cost: 70_000, shelf: 90, group: 'Sirup' },
  syrup_caramel: { name: 'Sirup Karamel', unit: 'ml', pack: 1000, cost: 70_000, shelf: 90, group: 'Sirup' },
  matcha: { name: 'Bubuk Matcha', unit: 'g', pack: 500, cost: 320_000, shelf: 30, group: 'Lainnya' },
  dust: { name: 'Kayu Manis & Choco Dust', unit: 'g', pack: 500, cost: 55_000, shelf: 90, group: 'Lainnya' },
  cups: { name: 'Gelas & Tutup', unit: 'pcs', pack: 100, cost: 90_000, shelf: 0, group: 'Lainnya' },
  pastry: { name: 'Croissant (Bakery)', unit: 'pcs', pack: 10, cost: 120_000, shelf: 2, group: 'Pastry' }
};
export const SUPPLIERS = {
  standard: { label: 'Reguler (2 hari)', lead: 2, markup: 1 },
  express: { label: 'Ekspres (besok)', lead: 1, markup: 1.35 }
};

export const BEANS = {
  house: { name: 'House Blend', item: 'bean_house', acid: 45, body: 55, sweet: 45, q: 58 },
  gayo: { name: 'Arabika Gayo', item: 'bean_gayo', acid: 55, body: 62, sweet: 50, q: 70 },
  robusta: { name: 'Robusta Temanggung', item: 'bean_robusta', acid: 25, body: 82, sweet: 30, q: 52 },
  ethiopia: { name: 'Single Origin Ethiopia', item: 'bean_ethiopia', acid: 85, body: 40, sweet: 62, q: 82 }
};
export const ROASTS = { light: { name: 'Light', acid: 18, body: -10, sweet: 4 }, medium: { name: 'Medium', acid: 0, body: 0, sweet: 0 }, dark: { name: 'Dark', acid: -18, body: 14, sweet: -6 } };
export const MILKS = {
  none: { name: 'Tanpa Susu', cream: 0 },
  fresh: { name: 'Susu Segar', item: 'milk_fresh', cream: 30 },
  oat: { name: 'Oat', item: 'milk_oat', cream: 24, sweet: 4 },
  soy: { name: 'Kedelai', item: 'milk_soy', cream: 20 },
  skim: { name: 'Skim', item: 'milk_skim', cream: 12 }
};
export const SWEETS = {
  none: { name: 'Tanpa Pemanis', sweet: 0 },
  gula_aren: { name: 'Gula Aren', item: 'syrup_gula_aren', sweet: 24 },
  vanilla: { name: 'Vanilla', item: 'syrup_vanilla', sweet: 18 },
  caramel: { name: 'Karamel', item: 'syrup_caramel', sweet: 22 }
};
export const TOPPINGS = {
  cold_foam: { name: 'Cold Foam', cream: 10, milk: 30, extra: 600 },
  cinnamon: { name: 'Kayu Manis', sweet: 4, dust: 2 },
  choco: { name: 'Choco Dust', sweet: 6, dust: 2 }
};
export const BASES = {
  espresso: { name: 'Espresso / Susu', time: 4.5, equip: ['espresso', 'grinder'], hint: 'Espresso, latte, cappuccino, kopi susu' },
  pourover: { name: 'Manual Brew (V60)', time: 8, equip: ['grinder'], hint: 'Seduh tuang, rasio air:kopi bisa diatur' },
  coldbrew: { name: 'Cold Brew', time: 2.5, equip: ['chiller', 'grinder'], hint: 'Seduh dingin, disajikan dari chiller' },
  matcha: { name: 'Matcha', time: 4, equip: [], hint: 'Matcha latte dengan susu pilihan' },
  pastry: { name: 'Pastry', time: 1, equip: [], hint: 'Croissant dan roti dari etalase' }
};
export const PAIRINGS = [['pourover', 'pastry'], ['espresso', 'pastry'], ['matcha', 'pastry']];

export const DEFAULT_MENU = [
  { id: 'r_espresso', name: 'Espresso', base: 'espresso', bean: 'house', roast: 'medium', shots: 2, ratio: 15, milk: 'none', milkMl: 0, sweet: 'none', iced: false, toppings: [], price: 20_000, active: true },
  { id: 'r_susu_aren', name: 'Kopi Susu Gula Aren', base: 'espresso', bean: 'house', roast: 'medium', shots: 2, ratio: 15, milk: 'fresh', milkMl: 150, sweet: 'gula_aren', iced: true, toppings: [], price: 24_000, active: true },
  { id: 'r_cappuccino', name: 'Cappuccino', base: 'espresso', bean: 'gayo', roast: 'medium', shots: 2, ratio: 15, milk: 'fresh', milkMl: 120, sweet: 'none', iced: false, toppings: ['cinnamon'], price: 28_000, active: true },
  { id: 'r_v60', name: 'V60 Single Origin', base: 'pourover', bean: 'ethiopia', roast: 'light', shots: 1, ratio: 15, milk: 'none', milkMl: 0, sweet: 'none', iced: false, toppings: [], price: 38_000, active: true },
  { id: 'r_matcha', name: 'Matcha Latte', base: 'matcha', bean: 'house', roast: 'medium', shots: 1, ratio: 15, milk: 'fresh', milkMl: 200, sweet: 'vanilla', iced: true, toppings: [], price: 30_000, active: true },
  { id: 'r_coldbrew', name: 'Cold Brew', base: 'coldbrew', bean: 'gayo', roast: 'medium', shots: 1, ratio: 8, milk: 'none', milkMl: 0, sweet: 'none', iced: true, toppings: [], price: 27_000, active: false },
  { id: 'r_croissant', name: 'Croissant', base: 'pastry', bean: 'house', roast: 'medium', shots: 1, ratio: 15, milk: 'none', milkMl: 0, sweet: 'none', iced: false, toppings: [], price: 22_000, active: true }
];

export const PERSONAS = {
  commuter: {
    name: 'Commuter', icon: '🚶', weight: { MORNING: 5, MIDDAY: 1.5, GOLDEN: 1.5, NIGHT: 0.3 }, patience: 14, stay: [6, 14], tip: 0.7, party: [1, 1],
    pref: { espresso: 3, coldbrew: 2, pourover: 0.3, matcha: 0.4, pastry: 1.2 }, w: { speed: 0.45, quality: 0.2, price: 0.2, ambience: 0.05, comfort: 0.1 }, takeaway: 0.8
  },
  wfc: {
    name: 'WFC Remote Worker', icon: '💻', weight: { MORNING: 1, MIDDAY: 3, GOLDEN: 2.5, NIGHT: 1.5 }, patience: 22, stay: [90, 240], tip: 0.8, party: [1, 1],
    pref: { espresso: 2, coldbrew: 2, pourover: 0.8, matcha: 1, pastry: 1 }, w: { speed: 0.1, quality: 0.2, price: 0.25, ambience: 0.15, comfort: 0.3 }, takeaway: 0.05, needsOutlet: true
  },
  hopper: {
    name: 'Cafe Hopper', icon: '📸', weight: { MORNING: 0.5, MIDDAY: 2, GOLDEN: 4, NIGHT: 2 }, patience: 20, stay: [45, 90], tip: 1.2, party: [1, 2],
    pref: { espresso: 1, coldbrew: 1.2, pourover: 1, matcha: 3, pastry: 2 }, w: { speed: 0.1, quality: 0.15, price: 0.1, ambience: 0.5, comfort: 0.15 }, takeaway: 0.1
  },
  connoisseur: {
    name: 'Coffee Connoisseur', icon: '🧐', weight: { MORNING: 1.5, MIDDAY: 1, GOLDEN: 1.5, NIGHT: 1 }, patience: 28, stay: [30, 70], tip: 1.6, party: [1, 1],
    pref: { espresso: 2, coldbrew: 0.6, pourover: 5, matcha: 0.3, pastry: 0.8 }, w: { speed: 0.05, quality: 0.6, price: 0.1, ambience: 0.1, comfort: 0.15 }, takeaway: 0.05, vip: true
  },
  group: {
    name: 'Groups & Couples', icon: '👥', weight: { MORNING: 0.4, MIDDAY: 2, GOLDEN: 3, NIGHT: 3.5 }, patience: 24, stay: [50, 110], tip: 1, party: [2, 4],
    pref: { espresso: 1, coldbrew: 1, pourover: 0.7, matcha: 1.5, pastry: 3 }, w: { speed: 0.1, quality: 0.2, price: 0.2, ambience: 0.25, comfort: 0.25 }, takeaway: 0.05
  }
};

export const WEATHER = {
  CERAH: { label: 'Cerah', icon: '☀️', dine: 1, delivery: 1, wfc: 1 },
  MENDUNG: { label: 'Mendung', icon: '⛅', dine: 0.95, delivery: 1.2, wfc: 1.15 },
  HUJAN: { label: 'Hujan', icon: '🌧️', dine: 0.8, delivery: 1.7, wfc: 1.35 }
};

export const EQUIPMENT = {
  espresso: { name: 'Mesin Espresso', icon: '☕', tiers: [{ n: 'Single Group', speed: 1, q: 0, cost: 0 }, { n: 'Dual Group', speed: 1.35, q: 6, cost: 18_000_000 }, { n: 'Triple Group Pro', speed: 1.7, q: 12, cost: 42_000_000 }] },
  grinder: { name: 'Burr Grinder', icon: '⚙️', tiers: [{ n: 'Burr Basic', speed: 1, q: 0, cost: 0 }, { n: 'Burr Pro', speed: 1.15, q: 5, cost: 6_000_000 }, { n: 'Burr Titanium', speed: 1.3, q: 10, cost: 15_000_000 }] },
  steamer: { name: 'Steam Wand', icon: '♨️', tiers: [{ n: 'Manual Wand', speed: 1, q: 0, cost: 0 }, { n: 'Auto Steam', speed: 1.25, q: 4, cost: 8_000_000 }, { n: 'Dual Auto Steam', speed: 1.5, q: 7, cost: 16_000_000 }] },
  chiller: { name: 'Chiller & Es', icon: '🧊', tiers: [{ n: 'Mini Chiller', speed: 1, q: 0, cost: 0 }, { n: 'Under-counter Chiller', speed: 1.2, q: 3, cost: 7_000_000 }, { n: 'Ice Machine Pro', speed: 1.4, q: 5, cost: 16_000_000 }] },
  roaster: { name: 'Coffee Roaster', icon: '🔥', tiers: [{ n: 'Belum dimiliki', speed: 0, q: 0, cost: 0 }, { n: 'Roaster 1 kg', speed: 1, q: 0, cost: 25_000_000 }, { n: 'Roaster 5 kg', speed: 2, q: 6, cost: 60_000_000 }] }
};

export const ROLES = {
  BARISTA: { name: 'Barista', icon: '☕', wage: 170_000, perks: ['Latte Art (+kualitas)', 'Speed Demon (-15% waktu seduh)', 'Calibrated Palate (+kualitas besar)'] },
  CASHIER: { name: 'Kasir', icon: '💳', wage: 125_000, perks: ['Ramah (+tip)', 'Upseller (+8% nilai pesanan)', 'Lightning POS (kasir sangat cepat)'] },
  PASTRY: { name: 'Pastry / Prep', icon: '🥐', wage: 145_000, perks: ['Fresh Bake (pastry lebih tahan)', 'Efficient Prep (limbah -30%)', 'Pairing Master (+pastry laku)'] },
  TECH: { name: 'Teknisi / Roaster', icon: '🔧', wage: 155_000, perks: ['Preventive (aus -25%)', 'Rapid Repair (perbaikan -40%)', 'Master Roaster (+kualitas roasting)'] },
  CLEANER: { name: 'Cleaner', icon: '🧹', wage: 100_000, perks: ['Spotless (+kebersihan)', 'Quick Wipe (meja cepat)', 'Hygiene Pro (+kebersihan besar)'] }
};
export const SHIFTS = { FULL: { label: 'Full (07-22)', pay: 1, drain: 4.5, from: 7, to: 22 }, DAY: { label: 'Pagi (07-15)', pay: 0.65, drain: 4.5, from: 7, to: 15 }, EVE: { label: 'Sore (14-22)', pay: 0.65, drain: 4.5, from: 14, to: 22 } };
export const FIRST_NAMES = ['Dimas', 'Ayu', 'Rizky', 'Sari', 'Bagas', 'Nadia', 'Fajar', 'Putri', 'Raka', 'Intan', 'Galih', 'Maya', 'Yoga', 'Citra', 'Arif', 'Dewi', 'Bayu', 'Laras', 'Teguh', 'Wulan'];

export const THEMES = {
  japandi: { name: 'Minimalist Japandi', floor: 0xc9a77c, wall: 0xe9e1d3, accent: 0x7c8f6b, light: 0xffe2b8, decor: 14 },
  industrial: { name: 'Industrial Dark', floor: 0x5a5a5e, wall: 0x3a3532, accent: 0xc2733a, light: 0xffb36b, decor: 12 },
  warm_wood: { name: 'Warm Wooden', floor: 0x9a6a3e, wall: 0xd7b48a, accent: 0x8a3d2b, light: 0xffc98a, decor: 15 },
  tropical: { name: 'Tropical Glasshouse', floor: 0xb7b09a, wall: 0xcfe3cf, accent: 0x2f8f4e, light: 0xfff0c9, decor: 18 }
};
export const SKINS = {
  floor: { oak: { name: 'Oak', color: 0xb98a55 }, concrete: { name: 'Beton', color: 0x77777a }, tile: { name: 'Ubin Krem', color: 0xd9cdb4 } },
  wall: { cream: { name: 'Krem', color: 0xe9e1d3 }, brick: { name: 'Bata', color: 0x8d4b3a }, sage: { name: 'Sage', color: 0xa9bca3 }, charcoal: { name: 'Charcoal', color: 0x3a3a40 } },
  counter: { oak: { name: 'Kayu Oak', color: 0xa87444, rough: 0.55, metal: 0 }, terrazzo: { name: 'Terrazzo', color: 0xd8d2c8, rough: 0.35, metal: 0 }, slate: { name: 'Slate / Baja', color: 0x2c3036, rough: 0.3, metal: 0.4 } }
};

// Footprint dalam sel 1 m. seats: posisi kursi [x, z, putaran] relatif pusat
export const FURNITURE = {
  table_2: { name: 'Meja 2 Kursi', w: 2, d: 1, cost: 900_000, decor: 1, seats: [[-0.85, 0, Math.PI / 2], [0.85, 0, -Math.PI / 2]], kind: 'table' },
  table_4: { name: 'Meja 4 Kursi', w: 2, d: 2, cost: 1_600_000, decor: 1, seats: [[-0.9, 0, Math.PI / 2], [0.9, 0, -Math.PI / 2], [0, -0.9, 0], [0, 0.9, Math.PI]], kind: 'table' },
  wfc_bar: { name: 'Meja WFC + Stopkontak', w: 3, d: 2, cost: 2_800_000, decor: 2, seats: [[-1, 0.75, Math.PI], [0, 0.75, Math.PI], [1, 0.75, Math.PI], [0, -0.75, 0]], outlets: 4, kind: 'wfc' },
  sofa_set: { name: 'Sofa Lounge', w: 3, d: 2, cost: 3_500_000, decor: 5, seats: [[-0.6, 0.55, Math.PI], [0.6, 0.55, Math.PI], [0, -0.85, 0]], kind: 'sofa' },
  patio_set: { name: 'Set Teras', w: 2, d: 1, cost: 1_200_000, decor: 2, seats: [[-0.8, 0, Math.PI / 2], [0.8, 0, -Math.PI / 2]], kind: 'patio', patio: true },
  plant: { name: 'Tanaman Hias', w: 1, d: 1, cost: 300_000, decor: 3, kind: 'plant' },
  lamp: { name: 'Lampu Lantai', w: 1, d: 1, cost: 450_000, decor: 3, kind: 'lamp', light: true },
  art: { name: 'Bingkai Seni', w: 1, d: 1, cost: 350_000, decor: 3, kind: 'art' },
  shelf: { name: 'Rak Buku', w: 2, d: 1, cost: 1_100_000, decor: 4, kind: 'shelf' },
  rug: { name: 'Karpet', w: 3, d: 2, cost: 800_000, decor: 3, kind: 'rug', flat: true }
};

export const TIERS = [
  { tier: 1, w: 12, d: 9, name: 'Kedai Kecil', upgrade: 0, rep: 0, rent: 450_000, menuSlots: 6 },
  { tier: 2, w: 16, d: 11, name: 'Kedai Menengah', upgrade: 45_000_000, rep: 2.5, rent: 800_000, menuSlots: 8 },
  { tier: 3, w: 20, d: 13, name: 'Kedai Flagship', upgrade: 120_000_000, rep: 3.5, rent: 1_400_000, menuSlots: 12 }
];

export const PROMOS = {
  morning_deal: { name: 'Promo Pagi Hemat', cost: 250_000, days: 3, price: 0.85, demand: 1.25, phases: ['MORNING'], desc: 'Harga -15% pada jam pagi, pelanggan +25%.' },
  live_acoustic: { name: 'Malam Akustik', cost: 600_000, days: 2, price: 1, demand: 1.35, phases: ['NIGHT'], desc: 'Musik akustik live: pelanggan malam +35%.' },
  rain_voucher: { name: 'Voucher Hari Hujan', cost: 300_000, days: 3, price: 0.92, demand: 1.2, phases: ['MIDDAY', 'GOLDEN'], weather: 'HUJAN', desc: 'Saat hujan, siang-sore ramai +20% (harga -8%).' },
  seasonal: { name: 'Menu Musiman', cost: 900_000, days: 5, price: 1.08, demand: 1.15, phases: ['MORNING', 'MIDDAY', 'GOLDEN', 'NIGHT'], desc: 'Pelanggan +15% seharian, harga +8%.' }
};
