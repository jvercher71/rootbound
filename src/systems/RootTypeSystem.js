import { ROOT_TYPES } from '../constants.js';

/**
 * RootTypeSystem — tracks which of the 3 root types the player
 * has selected and provides cost / absorption modifiers.
 *
 * Seed bonuses from ProgressionSystem are applied at construction.
 */
export class RootTypeSystem {
  /**
   * @param {{ tapCostReduction?: number, fibWaterBonus?: number, flowRateMult?: number }} bonuses
   */
  constructor(bonuses = {}) {
    this.selected  = 'tap'; // 'tap' | 'fibrous' | 'lateral'
    this._bonuses  = bonuses;
  }

  /** @returns {string} current type id */
  get type() { return this.selected; }

  /** @returns {object} full ROOT_TYPES config for current type */
  get cfg() { return ROOT_TYPES[this.selected]; }

  /** Cycle to the next type */
  cycle() {
    const order = ['tap', 'fibrous', 'lateral'];
    const idx   = order.indexOf(this.selected);
    this.selected = order[(idx + 1) % order.length];
  }

  /** Directly select a type */
  select(typeId) {
    if (ROOT_TYPES[typeId]) this.selected = typeId;
  }

  /**
   * Nitrogen cost multiplier for current type.
   * Combines type base cost with relevant seed bonus.
   */
  getCostMult() {
    let mult = this.cfg.costMult;
    if (this.selected === 'tap') {
      mult *= (1 - (this._bonuses.tapCostReduction ?? 0));
    }
    return Math.max(0.3, mult); // never free
  }

  /**
   * Water absorption multiplier for current type.
   * Fibrous gets extra bonus from fibWater seed + global flowRate.
   */
  getWaterAbsorpMult() {
    let mult = this.cfg.waterAbsorpMult;
    if (this.selected === 'fibrous') {
      mult *= (1 + (this._bonuses.fibWaterBonus ?? 0));
    }
    mult *= (this._bonuses.flowRateMult ?? 1.0);
    return mult;
  }

  /**
   * Nitrogen / phosphorus absorption multiplier.
   */
  getNitrogenAbsorpMult() {
    return this.cfg.nitrogenAbsorpMult * (this._bonuses.flowRateMult ?? 1.0);
  }

  /**
   * How many cells of fog to reveal when this root grows.
   */
  getRevealRadius() {
    return this.cfg.revealRadius;
  }

  /**
   * For the lateral type: should try to avoid cells that contain hazards.
   */
  get avoidsHazards() {
    return this.selected === 'lateral';
  }
}
