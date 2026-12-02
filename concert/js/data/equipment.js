var EQUIPMENT_DB = {
  stage: [
    { id: 'stg_basic', name: 'Panggung Rigging Standar', cost: 2000000, visualScore: 30, hypeBonus: 0.05, tier: 1 },
    { id: 'stg_led', name: 'Panggung LED Videotron Widescreen', cost: 9500000, visualScore: 65, hypeBonus: 0.15, tier: 2 },
    { id: 'stg_mega', name: 'Mega 360° Hydraulic & Pyro Stage', cost: 32000000, visualScore: 95, hypeBonus: 0.30, tier: 3 }
  ],
  sound: [
    { id: 'snd_basic', name: 'Active Speaker 5.000 Watt', cost: 1500000, audioScore: 35, tier: 1 },
    { id: 'snd_line', name: 'Line Array Concert System 20.000W', cost: 8000000, audioScore: 70, tier: 2 },
    { id: 'snd_dolby', name: 'L-Acoustics K1 Stadium Array', cost: 26000000, audioScore: 98, tier: 3 }
  ],
  lighting: [
    { id: 'lgt_basic', name: 'Par LED & Smoke Machine', cost: 1200000, visualScore: 30, color: 0x38bdf8, tier: 1 },
    { id: 'lgt_beam', name: 'Moving Head Beam & Strobe', cost: 6500000, visualScore: 68, color: 0xa855f7, tier: 2 },
    { id: 'lgt_laser', name: 'Full RGB Laser & Pyrotechnics', cost: 21000000, visualScore: 96, color: 0xf43f5e, tier: 3 }
  ]
};

export { EQUIPMENT_DB };
