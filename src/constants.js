// ─── Canvas / World ──────────────────────────────────────────────────────────
export const GAME_W = 390;
export const GAME_H = 844;

// ─── Grid ────────────────────────────────────────────────────────────────────
export const COLS = 12;
export const ROWS = 80;
export const CELL_W = 32;
export const CELL_H = 32;
export const GRID_LEFT = (GAME_W - COLS * CELL_W) / 2; // = 3px centering

// World Y where the soil grid starts
export const SOIL_TOP_Y = 190;

// Total world height
export const WORLD_H = SOIL_TOP_Y + ROWS * CELL_H; // ~2750

// ─── Colors ──────────────────────────────────────────────────────────────────
export const C = {
  // Sky / background
  bgDeep:       0x0d0a1a,
  sky:          0x1a1230,
  skyGrad:      0x271b47,

  // Soil layers (base fill colors)
  topsoil:      0x5c3a1e,
  topsoilAlt:   0x6b4423,
  loam:         0x4a2e10,
  loamAlt:      0x553619,
  clay:         0x7a5238,
  clayAlt:      0x8b5e3c,
  sand:         0x9e7b52,
  sandAlt:      0xb09060,
  rock:         0x3a3a4e,
  rockAlt:      0x4a4a60,

  // Cells
  cellStroke:   0x00000033,
  fogFill:      0x050310,

  // Roots
  rootBase:     0xc8a96e,
  rootGlow:     0xf0e0a0,
  rootThin:     0xa88040,
  rootNode:     0xd4b87a,

  // Plant
  stem:         0x3a8a48,
  stemLight:    0x4fa85a,
  leaf:         0x5cc06e,
  leafDark:     0x3a8048,
  leafLight:    0x80d890,

  // Resources
  water:        0x4fc3f7,
  waterDark:    0x0288d1,
  nitrogen:     0x81c784,
  nitrogenDark: 0x388e3c,
  phosphorus:   0xffb74d,
  phosphDark:   0xf57c00,

  // Hazards
  grub:         0x8d5524,
  grubDark:     0x6b3d18,
  grubSeg:      0xa06030,
  frost:        0xb3e5fc,
  drought:      0xf57f17,

  // UI
  uiBg:         0x0a0818,
  uiPanel:      0x150f2a,
  uiBorder:     0x2a1f4a,
  textPrimary:  0xf0e8d0,
  textSub:      0x9088a0,
  health:       0xe74c3c,
  healthLow:    0xff6b6b,

  // Seasons
  spring:       0x9b59b6,
  summer:       0xf39c12,
  autumn:       0xe67e22,
  winter:       0x2980b9,
};

// ─── Soil Layers ─────────────────────────────────────────────────────────────
export const LAYERS = [
  { minRow: 0,  maxRow: 7,  type: 'topsoil', col: C.topsoil,  colAlt: C.topsoilAlt },
  { minRow: 8,  maxRow: 22, type: 'loam',    col: C.loam,     colAlt: C.loamAlt    },
  { minRow: 23, maxRow: 42, type: 'clay',    col: C.clay,     colAlt: C.clayAlt    },
  { minRow: 43, maxRow: 62, type: 'sand',    col: C.sand,     colAlt: C.sandAlt    },
  { minRow: 63, maxRow: 79, type: 'rock',    col: C.rock,     colAlt: C.rockAlt    },
];

// Growth energy cost per soil type (nitrogen consumed)
export const GROW_COST = {
  topsoil: 4,
  loam:    7,
  clay:    14,
  sand:    6,
  rock:    22,
};

// ─── Resource Spawn Probabilities ────────────────────────────────────────────
export const RES_RATES = {
  topsoil: { water: 0.28, nitrogen: 0.12, phosphorus: 0.04 },
  loam:    { water: 0.22, nitrogen: 0.18, phosphorus: 0.07 },
  clay:    { water: 0.10, nitrogen: 0.28, phosphorus: 0.09 },
  sand:    { water: 0.18, nitrogen: 0.04, phosphorus: 0.06 },
  rock:    { water: 0.04, nitrogen: 0.04, phosphorus: 0.22 },
};

// Grub nest spawn probability per cell (only non-resource cells)
export const GRUB_NEST_RATE = 0.04;

// ─── Resources ───────────────────────────────────────────────────────────────
export const RES = {
  water: {
    max: 100,
    start: 80,
    drainPerSec: 1.8,    // base continuous drain
    color: C.water,
    colorDark: C.waterDark,
    label: 'Water',
    icon: '💧',
  },
  nitrogen: {
    max: 80,
    start: 60,
    drainPerSec: 0,      // only spent on growth
    color: C.nitrogen,
    colorDark: C.nitrogenDark,
    label: 'Nitrogen',
    icon: '🪴',
  },
  phosphorus: {
    max: 60,
    start: 40,
    drainPerSec: 0,      // only spent on hazard defense
    color: C.phosphorus,
    colorDark: C.phosphDark,
    label: 'Phosphorus',
    icon: '✨',
  },
};

// ─── Plant Health ─────────────────────────────────────────────────────────────
export const MAX_HEALTH = 100;
export const HEALTH_DRAIN_NO_WATER = 6;   // HP/sec when water = 0
export const HEALTH_REGEN_PER_SEC  = 0.4; // HP/sec when water > 50%

// ─── Seasons ─────────────────────────────────────────────────────────────────
export const SEASON_DURATION_MS = 90_000; // 90 seconds per season

export const SEASONS = [
  {
    name: 'Spring',
    emoji: '🌸',
    color: C.spring,
    bgTint: 0x1a0f3a,
    waterMod:      1.5,
    nitrogenMod:   1.0,
    phosphorusMod: 1.0,
    healthDrainMod: 0.8,
    spawnGrubs:    true,
    grubInterval:  12000,
    spawnFrost:    false,
    spawnDrought:  false,
  },
  {
    name: 'Summer',
    emoji: '☀️',
    color: C.summer,
    bgTint: 0x1f180a,
    waterMod:      0.55,
    nitrogenMod:   0.8,
    phosphorusMod: 1.0,
    healthDrainMod: 1.4,
    spawnGrubs:    false,
    grubInterval:  0,
    spawnFrost:    false,
    spawnDrought:  true,
  },
  {
    name: 'Autumn',
    emoji: '🍂',
    color: C.autumn,
    bgTint: 0x1a100a,
    waterMod:      1.0,
    nitrogenMod:   1.3,
    phosphorusMod: 1.2,
    healthDrainMod: 1.0,
    spawnGrubs:    true,
    grubInterval:  9000,
    spawnFrost:    false,
    spawnDrought:  false,
  },
  {
    name: 'Winter',
    emoji: '❄️',
    color: C.winter,
    bgTint: 0x080f1f,
    waterMod:      0.35,
    nitrogenMod:   0.55,
    phosphorusMod: 0.65,
    healthDrainMod: 1.8,
    spawnGrubs:    false,
    grubInterval:  0,
    spawnFrost:    true,
    spawnDrought:  false,
  },
];

// ─── Grubs ───────────────────────────────────────────────────────────────────
export const GRUB_MOVE_INTERVAL = 1200; // ms between moves
export const GRUB_HP = 3;               // stomps to kill
export const GRUB_STOMP_COST = 8;       // phosphorus per stomp
export const GRUB_DAMAGE = 18;          // health damage when grub reaches root node

export const CAM_FOLLOW_MARGIN = 220;   // px above bottom of screen to keep deepest root

// ─── Root Types ───────────────────────────────────────────────────────────────
export const ROOT_TYPES = {
  tap: {
    id: 'tap',
    label: 'Tap Root',
    icon: '🌱',
    costMult: 0.70,
    waterAbsorpMult: 1.0,
    nitrogenAbsorpMult: 1.2,
    revealRadius: 1,
    desc: 'Fast vertical growth, lower cost',
    color: 0x81c784,
  },
  fibrous: {
    id: 'fibrous',
    label: 'Fibrous',
    icon: '🌿',
    costMult: 1.00,
    waterAbsorpMult: 1.5,
    nitrogenAbsorpMult: 1.0,
    revealRadius: 2,
    desc: 'Wide fog reveal, absorbs 50% more water',
    color: 0x4fc3f7,
  },
  lateral: {
    id: 'lateral',
    label: 'Lateral',
    icon: '🍃',
    costMult: 0.85,
    waterAbsorpMult: 1.0,
    nitrogenAbsorpMult: 1.0,
    revealRadius: 1,
    desc: 'Balanced, skips hazard cells automatically',
    color: 0xffb74d,
  },
};

// ─── Frost Hazard ─────────────────────────────────────────────────────────────
export const FROST_SPREAD_INTERVAL = 8000;  // ms between frost spreading to adjacent node
export const FROST_THAW_WATER_COST = 10;    // water cost to thaw a frozen node
export const FROST_SPAWN_DELAY = 3000;      // ms after Winter starts before first frost

// ─── Drought Hazard ───────────────────────────────────────────────────────────
export const DROUGHT_CLUSTER_SIZE = 5;      // cells in a drought zone
export const DROUGHT_SHRINK_MS = 18000;     // ms per cell shrink
export const DROUGHT_RESPAWN_MS = 28000;    // ms before a new zone spawns

// ─── Seeds Meta-Progression ───────────────────────────────────────────────────
export const SEEDS_DATA = [
  { id: 'deepWells',   name: 'Deep Wells',       icon: '🌊', desc: 'Water capacity +20 per level',        costs: [50, 80, 120], stat: 'waterMax',    value: 20 },
  { id: 'richSoil',    name: 'Rich Soil',         icon: '🪴', desc: 'Nitrogen capacity +15 per level',     costs: [40, 65, 100], stat: 'nitrogenMax', value: 15 },
  { id: 'mineral',     name: 'Mineral Cache',     icon: '💎', desc: 'Phosphorus capacity +10 per level',   costs: [35, 55, 85],  stat: 'phosphMax',   value: 10 },
  { id: 'tapMastery',  name: 'Tap Root Mastery',  icon: '🌱', desc: 'Tap root nitrogen cost −10% per level', costs: [60, 90, 130], stat: 'tapCost',  value: 0.10 },
  { id: 'fibWeb',      name: 'Fibrous Network',   icon: '🌿', desc: 'Fibrous water absorption +25% per level', costs: [60, 90, 130], stat: 'fibWater', value: 0.25 },
  { id: 'barkArmor',   name: 'Bark Armor',        icon: '🛡️', desc: 'Grub damage −20% per level',          costs: [70, 100, 140], stat: 'grubDmgMult', value: 0.20 },
  { id: 'winterCoat',  name: 'Winter Coat',       icon: '❄️', desc: 'Frost spread rate −30% per level',    costs: [80, 110, 160], stat: 'frostRate',   value: 0.30 },
  { id: 'sunRoots',    name: 'Sun Roots',         icon: '☀️', desc: 'Health regeneration +50% per level',  costs: [55, 80, 110], stat: 'healthRegen', value: 0.50 },
  { id: 'longSeasons', name: 'Long Seasons',      icon: '🕰️', desc: 'Each season +15 seconds per level',   costs: [100, 150, 200], stat: 'seasonTime', value: 15 },
  { id: 'mycorrhizal', name: 'Mycorrhizal',       icon: '🧬', desc: 'All resource absorption +25% per level', costs: [90, 140, 180], stat: 'flowRate', value: 0.25 },
];
