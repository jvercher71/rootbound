import {
  COLS, ROWS, GRID_LEFT, CELL_W, CELL_H, SOIL_TOP_Y,
  GRUB_MOVE_INTERVAL, GRUB_HP, GRUB_STOMP_COST, GRUB_DAMAGE,
  FROST_SPREAD_INTERVAL, FROST_THAW_WATER_COST, FROST_SPAWN_DELAY,
  DROUGHT_CLUSTER_SIZE, DROUGHT_SHRINK_MS, DROUGHT_RESPAWN_MS,
} from '../constants.js';

/**
 * HazardSystem — manages all three hazard types:
 *   1. Grubs       — move toward roots and damage them
 *   2. Frost nodes — freeze root nodes in Winter (block growth FROM them)
 *   3. Drought     — heat zones that remove water resource cells in Summer
 */
export class HazardSystem {
  constructor(bonuses = {}) {
    this._bonuses = bonuses;

    // ── Grubs ──────────────────────────────────────────────────────────────
    this.grubs = [];           // { col, row, hp, animOffset, moveTimer }
    this._grubTimer = 0;

    // ── Frost ──────────────────────────────────────────────────────────────
    this.frozenNodeIds = new Set(); // Set of nodeId (numbers)
    this._frostSpawnTimer = 0;       // countdown to first frost after Winter starts
    this._frostSpreadTimer = 0;
    this._frostActive = false;

    // ── Drought ────────────────────────────────────────────────────────────
    this.droughtCells = new Set();   // Set of 'col,row' strings
    this._droughtShrinkTimer = 0;
    this._droughtRespawnTimer = 0;
    this._droughtActive = false;
  }

  // ─── Main Update ──────────────────────────────────────────────────────────

  /**
   * @param {number} delta - ms since last frame
   * @param {object} soil  - SoilSystem
   * @param {object} roots - RootSystem
   * @param {object} res   - ResourceSystem
   * @param {object} season - current season config
   * @param {object} sfx   - SoundSystem (optional)
   */
  update(delta, soil, roots, res, season, sfx = null) {
    this._updateGrubs(delta, soil, roots, res, season, sfx);
    this._updateFrost(delta, roots, sfx, season);
    this._updateDrought(delta, soil, season);
  }

  // ─── Grubs ────────────────────────────────────────────────────────────────

  _updateGrubs(delta, soil, roots, res, season, sfx) {
    if (!season.spawnGrubs) return;

    // Spawn tick
    this._grubTimer += delta;
    const spawnInterval = season.grubInterval;
    if (this._grubTimer >= spawnInterval && this.grubs.length < 6) {
      this._grubTimer = 0;
      this._trySpawnGrub(soil, roots);
    }

    // Move each grub toward nearest root
    for (const grub of this.grubs) {
      grub.moveTimer += delta;
      if (grub.moveTimer < GRUB_MOVE_INTERVAL) continue;
      grub.moveTimer = 0;

      const nearest = this._nearestRootCell(grub.col, grub.row, roots);
      if (!nearest) continue;

      const dx = Math.sign(nearest.col - grub.col);
      const dy = Math.sign(nearest.row - grub.row);
      const step = Math.abs(nearest.row - grub.row) >= Math.abs(nearest.col - grub.col)
        ? { col: 0, dy }
        : { col: dx, row: 0 };

      const nc = grub.col + (step.col ?? dx);
      const nr = grub.row + (step.row ?? dy);

      // Check for root collision at new position
      const node = roots.getNodeAt(nc, nr);
      if (node) {
        // Grub reaches root node — deal damage
        const dmg = Math.floor(GRUB_DAMAGE * (this._bonuses.grubDamageMult ?? 1.0));
        res.damage(dmg);
        roots.pruneNode(node.id, soil);
        grub._dead = true;
        if (sfx) sfx.grubAttack();
      } else {
        grub.col = nc;
        grub.row = nr;
      }
    }

    this.grubs = this.grubs.filter(g => !g._dead);
  }

  _trySpawnGrub(soil, roots) {
    // Find revealed grub nest cells that aren't already occupied
    const occupied = new Set(this.grubs.map(g => `${g.col},${g.row}`));

    for (let attempts = 0; attempts < 20; attempts++) {
      const col = Math.floor(Math.random() * COLS);
      const row = Math.floor(Math.random() * ROWS);
      const cell = soil.getCell(col, row);

      if (cell?.revealed && cell?.grubNest && !occupied.has(`${col},${row}`)) {
        this.grubs.push({
          col, row, hp: GRUB_HP,
          animOffset: Math.random() * Math.PI * 2,
          moveTimer: Math.random() * GRUB_MOVE_INTERVAL,
          _dead: false,
        });
        return;
      }
    }
  }

  _nearestRootCell(col, row, roots) {
    let best = null, bestDist = Infinity;
    for (const node of roots.getAllNodes()) {
      if (node.row < 0) continue; // skip above-ground anchor
      const d = Math.abs(node.col - col) + Math.abs(node.row - row);
      if (d < bestDist) { bestDist = d; best = node; }
    }
    return best;
  }

  hasGrubAt(col, row) {
    return this.grubs.some(g => g.col === col && g.row === row);
  }

  stompAt(col, row, res) {
    const grub = this.grubs.find(g => g.col === col && g.row === row);
    if (!grub) return false;
    if (res.phosphorus < GRUB_STOMP_COST) return false;

    res.spend('phosphorus', GRUB_STOMP_COST);
    grub.hp -= 1;
    if (grub.hp <= 0) grub._dead = true;
    return true;
  }

  // ─── Frost ────────────────────────────────────────────────────────────────

  _updateFrost(delta, roots, sfx, season) {
    if (!season.spawnFrost) {
      // Season changed away from Winter — thaw all frost
      if (this._frostActive) {
        this.frozenNodeIds.clear();
        this._frostActive = false;
        this._frostSpawnTimer = 0;
      }
      return;
    }

    // Winter is active
    if (!this._frostActive) {
      // Count down to first frost spawn
      this._frostSpawnTimer += delta;
      if (this._frostSpawnTimer >= FROST_SPAWN_DELAY) {
        this._frostActive = true;
        this._frostSpreadTimer = 0;
        // Seed initial frost on a random non-anchor root node
        const nodes = roots.getAllNodes().filter(n => n.row >= 0);
        if (nodes.length > 0) {
          const pick = nodes[Math.floor(Math.random() * nodes.length)];
          this.frozenNodeIds.add(pick.id);
          if (sfx) sfx.frostSpread();
        }
      }
      return;
    }

    // Spread frost to adjacent root nodes
    const spreadInterval = Math.max(2000,
      FROST_SPREAD_INTERVAL * (1 - (this._bonuses.frostRateReduction ?? 0))
    );
    this._frostSpreadTimer += delta;
    if (this._frostSpreadTimer >= spreadInterval) {
      this._frostSpreadTimer = 0;
      this._spreadFrost(roots, sfx);
    }
  }

  _spreadFrost(roots, sfx) {
    const allNodes = roots.getAllNodes();
    const nodeMap  = new Map(allNodes.map(n => [n.id, n]));

    // Collect candidates: nodes adjacent (parent or child) to a frozen node
    const candidates = new Set();
    for (const frozenId of this.frozenNodeIds) {
      const frozen = nodeMap.get(frozenId);
      if (!frozen) continue;
      // Parent
      if (frozen.parentId !== null && !this.frozenNodeIds.has(frozen.parentId)) {
        candidates.add(frozen.parentId);
      }
      // Children
      for (const node of allNodes) {
        if (node.parentId === frozenId && !this.frozenNodeIds.has(node.id)) {
          candidates.add(node.id);
        }
      }
    }

    if (candidates.size === 0) return;

    const arr  = [...candidates];
    const pick = arr[Math.floor(Math.random() * arr.length)];
    this.frozenNodeIds.add(pick);
    if (sfx) sfx.frostSpread();
  }

  /**
   * Player taps a frozen root node to thaw it.
   * @returns {boolean} true if thawed
   */
  thawNode(nodeId, res) {
    if (!this.frozenNodeIds.has(nodeId)) return false;
    if (res.water < FROST_THAW_WATER_COST) return false;
    res.spend('water', FROST_THAW_WATER_COST);
    this.frozenNodeIds.delete(nodeId);
    return true;
  }

  isFrozen(nodeId) {
    return this.frozenNodeIds.has(nodeId);
  }

  // ─── Drought ──────────────────────────────────────────────────────────────

  _updateDrought(delta, soil, season) {
    if (!season.spawnDrought) {
      if (this._droughtActive) {
        this.droughtCells.clear();
        this._droughtActive = false;
        this._droughtRespawnTimer = 0;
      }
      return;
    }

    if (!this._droughtActive) {
      this._droughtRespawnTimer += delta;
      if (this._droughtRespawnTimer >= DROUGHT_RESPAWN_MS) {
        this._droughtRespawnTimer = 0;
        this._spawnDrought(soil);
      }
      return;
    }

    // Shrink drought zone by 1 cell periodically
    this._droughtShrinkTimer += delta;
    if (this._droughtShrinkTimer >= DROUGHT_SHRINK_MS) {
      this._droughtShrinkTimer = 0;
      if (this.droughtCells.size > 0) {
        const arr  = [...this.droughtCells];
        const drop = arr[Math.floor(Math.random() * arr.length)];
        this.droughtCells.delete(drop);
      }
      if (this.droughtCells.size === 0) {
        this._droughtActive = false;
        this._droughtRespawnTimer = 0;
      }
    }
  }

  _spawnDrought(soil) {
    // Pick a random revealed cell as center and flood-fill DROUGHT_CLUSTER_SIZE cells
    let centerCol = -1, centerRow = -1;
    for (let tries = 0; tries < 30; tries++) {
      const c = Math.floor(Math.random() * COLS);
      const r = Math.floor(Math.random() * Math.min(ROWS, 20)); // upper portion
      if (soil.getCell(c, r)?.revealed) { centerCol = c; centerRow = r; break; }
    }
    if (centerCol < 0) return;

    const queue = [{ col: centerCol, row: centerRow }];
    const added = new Set();
    added.add(`${centerCol},${centerRow}`);

    while (queue.length > 0 && added.size < DROUGHT_CLUSTER_SIZE) {
      const { col, row } = queue.shift();
      const neighbors = [
        { col: col - 1, row }, { col: col + 1, row },
        { col, row: row - 1 }, { col, row: row + 1 },
      ];
      for (const n of neighbors) {
        const key = `${n.col},${n.row}`;
        if (!added.has(key) && n.col >= 0 && n.col < COLS && n.row >= 0 && n.row < ROWS) {
          added.add(key);
          queue.push(n);
          if (added.size >= DROUGHT_CLUSTER_SIZE) break;
        }
      }
    }

    this.droughtCells = added;
    this._droughtActive = true;
    this._droughtShrinkTimer = 0;
  }

  isDrought(col, row) {
    return this.droughtCells.has(`${col},${row}`);
  }
}
