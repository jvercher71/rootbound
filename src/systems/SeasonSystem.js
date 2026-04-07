import { SEASONS, SEASON_DURATION_MS } from '../constants.js';

/**
 * SeasonSystem — cycles through the 4 seasons.
 */
export class SeasonSystem {
  /**
   * @param {{ seasonTimeBonusMs?: number }} bonuses
   */
  constructor(bonuses = {}) {
    this._durationMs   = SEASON_DURATION_MS + (bonuses.seasonTimeBonusMs ?? 0);
    this.seasonIndex   = 0;
    this.elapsed       = 0;       // ms in current season
    this.totalSeasons  = 0;       // total seasons completed
    this.transitioning = false;
    this.onTransition  = null;    // callback(newSeason, newSeasonIndex)
    this.allComplete   = false;   // true when all 4 seasons survived
  }

  update(delta) {
    if (this.allComplete) return;
    this.elapsed += delta;

    if (this.elapsed >= this._durationMs) {
      this.elapsed = 0;
      this.totalSeasons++;

      const prevIndex = this.seasonIndex;
      this.seasonIndex = (this.seasonIndex + 1) % SEASONS.length;

      // Trigger transition callback with new season + index
      if (this.onTransition) this.onTransition(this.getSeason(), this.seasonIndex);

      // Win condition: completed all 4 seasons
      if (prevIndex === SEASONS.length - 1) {
        this.allComplete = true;
      }
    }
  }

  getSeason() {
    return SEASONS[this.seasonIndex];
  }

  getModifiers() {
    return this.getSeason();
  }

  /** 0–1 progress through current season */
  progress() {
    return Math.min(1, this.elapsed / this._durationMs);
  }

  /** Remaining ms in current season */
  remaining() {
    return Math.max(0, this._durationMs - this.elapsed);
  }

  remainingSeconds() {
    return Math.ceil(this.remaining() / 1000);
  }
}
