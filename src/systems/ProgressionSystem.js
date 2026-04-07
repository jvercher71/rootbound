import { SEEDS_DATA } from '../constants.js';

const STORAGE_KEY = 'rootbound_progress_v1';

/**
 * ProgressionSystem — persists Sunlight ☀️ currency and seed levels
 * across runs using localStorage.
 *
 * The game reads bonuses from this at run start via getAppliedBonuses()
 * and never again — bonuses are fixed per run.
 */
export class ProgressionSystem {
  constructor() {
    this._data = this._load();
  }

  // ─── Persistence ──────────────────────────────────────────────────────────

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* ignore corrupt data */ }
    return { sunlight: 0, seeds: {} };
  }

  _save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this._data));
    } catch (e) { /* storage full or blocked */ }
  }

  // ─── Sunlight ─────────────────────────────────────────────────────────────

  get sunlight() { return this._data.sunlight; }

  addSunlight(amount) {
    this._data.sunlight = Math.floor(this._data.sunlight + amount);
    this._save();
    return this._data.sunlight;
  }

  // ─── Seeds ────────────────────────────────────────────────────────────────

  /** Current upgrade level for a seed (0–3) */
  getSeedLevel(id) {
    return Math.min(3, this._data.seeds[id] ?? 0);
  }

  /**
   * Purchase next level of a seed.
   * @returns {{ ok: boolean, reason?: string }}
   */
  buySeed(id) {
    const seed = SEEDS_DATA.find(s => s.id === id);
    if (!seed) return { ok: false, reason: 'unknown seed' };

    const level = this.getSeedLevel(id);
    if (level >= 3) return { ok: false, reason: 'max level' };

    const cost = seed.costs[level];
    if (this._data.sunlight < cost) {
      return { ok: false, reason: `need ${cost} ☀️` };
    }

    this._data.sunlight -= cost;
    this._data.seeds[id] = level + 1;
    this._save();
    return { ok: true };
  }

  // ─── Bonus Calculation ────────────────────────────────────────────────────

  /**
   * Computes all active bonuses from purchased seeds.
   * Returns a flat object that all systems can read.
   *
   * @returns {{
   *   waterMaxBonus: number,
   *   nitrogenMaxBonus: number,
   *   phosphMaxBonus: number,
   *   tapCostReduction: number,    // fraction, e.g. 0.2 = 20% off
   *   fibWaterBonus: number,       // fraction, e.g. 0.5 = +50%
   *   grubDamageMult: number,      // e.g. 1.0 = no reduction, 0.6 = -40%
   *   frostRateReduction: number,  // fraction reduction, e.g. 0.6
   *   healthRegenMult: number,     // e.g. 1.5 = +50%
   *   seasonTimeBonusMs: number,   // extra ms per season
   *   flowRateMult: number,        // absorption rate multiplier
   * }}
   */
  getAppliedBonuses() {
    const b = {
      waterMaxBonus:      0,
      nitrogenMaxBonus:   0,
      phosphMaxBonus:     0,
      tapCostReduction:   0,
      fibWaterBonus:      0,
      grubDamageMult:     1.0,
      frostRateReduction: 0,
      healthRegenMult:    1.0,
      seasonTimeBonusMs:  0,
      flowRateMult:       1.0,
    };

    for (const seed of SEEDS_DATA) {
      const level = this.getSeedLevel(seed.id);
      if (level === 0) continue;
      const total = seed.value * level;

      switch (seed.stat) {
        case 'waterMax':    b.waterMaxBonus      += total; break;
        case 'nitrogenMax': b.nitrogenMaxBonus   += total; break;
        case 'phosphMax':   b.phosphMaxBonus     += total; break;
        case 'tapCost':     b.tapCostReduction   += total; break;
        case 'fibWater':    b.fibWaterBonus      += total; break;
        case 'grubDmgMult': b.grubDamageMult     *= (1 - total); break; // each level -20%
        case 'frostRate':   b.frostRateReduction += total; break;
        case 'healthRegen': b.healthRegenMult    *= (1 + total); break;
        case 'seasonTime':  b.seasonTimeBonusMs  += total * 1000; break;
        case 'flowRate':    b.flowRateMult       *= (1 + total); break;
      }
    }

    return b;
  }
}
