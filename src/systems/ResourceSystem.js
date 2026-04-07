import { RES, MAX_HEALTH, HEALTH_DRAIN_NO_WATER, HEALTH_REGEN_PER_SEC } from '../constants.js';

/**
 * ResourceSystem — tracks water, nitrogen, phosphorus and plant health.
 */
export class ResourceSystem {
  /**
   * @param {{ waterMaxBonus?: number, nitrogenMaxBonus?: number, phosphMaxBonus?: number, healthRegenMult?: number }} bonuses
   */
  constructor(bonuses = {}) {
    this._maxWater     = RES.water.max      + (bonuses.waterMaxBonus    ?? 0);
    this._maxNitrogen  = RES.nitrogen.max   + (bonuses.nitrogenMaxBonus ?? 0);
    this._maxPhosphor  = RES.phosphorus.max + (bonuses.phosphMaxBonus   ?? 0);
    this._regenMult    = bonuses.healthRegenMult ?? 1.0;

    this.water      = Math.min(RES.water.start,      this._maxWater);
    this.nitrogen   = Math.min(RES.nitrogen.start,   this._maxNitrogen);
    this.phosphorus = Math.min(RES.phosphorus.start, this._maxPhosphor);
    this.health     = MAX_HEALTH;

    // Totals for game-over stats
    this.totalWaterCollected      = 0;
    this.totalNitrogenCollected   = 0;
    this.totalPhosphorusCollected = 0;
  }

  /** Called every frame. delta in ms. seasonMod is from SeasonSystem. */
  update(delta, seasonMods) {
    const dt = delta / 1000;

    const waterDrain = RES.water.drainPerSec * (seasonMods?.waterMod ?? 1.0) * dt;
    this.water = Math.max(0, this.water - waterDrain);

    if (this.water <= 0) {
      const dmg = HEALTH_DRAIN_NO_WATER * (seasonMods?.healthDrainMod ?? 1.0) * dt;
      this.health = Math.max(0, this.health - dmg);
    } else if (this.water > this._maxWater * 0.5) {
      const regen = HEALTH_REGEN_PER_SEC * this._regenMult * dt;
      this.health = Math.min(MAX_HEALTH, this.health + regen);
    }
  }

  /** Direct health damage (e.g. from grub attacks). */
  damage(amount) {
    this.health = Math.max(0, this.health - amount);
  }

  /** Add resource, clamped to max. Returns actual amount added. */
  collect(type, amount = 20) {
    const max = type === 'water'      ? this._maxWater
               : type === 'nitrogen'  ? this._maxNitrogen
               : type === 'phosphorus' ? this._maxPhosphor
               : (RES[type]?.max ?? 999);
    const before = this[type];
    this[type] = Math.min(max, this[type] + amount);
    const added = this[type] - before;
    if (type === 'water')      this.totalWaterCollected      += added;
    if (type === 'nitrogen')   this.totalNitrogenCollected   += added;
    if (type === 'phosphorus') this.totalPhosphorusCollected += added;
    return added;
  }

  /** Spend resource. Returns false if insufficient. */
  spend(type, amount) {
    if (this[type] < amount) return false;
    this[type] -= amount;
    return true;
  }

  /** 0–1 ratio for UI bars */
  ratio(type) {
    const max = type === 'water'       ? this._maxWater
               : type === 'nitrogen'   ? this._maxNitrogen
               : type === 'phosphorus' ? this._maxPhosphor
               : (RES[type]?.max ?? 1);
    return Math.max(0, Math.min(1, this[type] / max));
  }

  healthRatio() {
    return Math.max(0, Math.min(1, this.health / MAX_HEALTH));
  }

  isDead() {
    return this.health <= 0;
  }
}
