import { COLS, ROWS, LAYERS, RES_RATES, GRUB_NEST_RATE } from '../constants.js';

/**
 * SoilSystem — manages the 12×80 grid of cells.
 * Each cell: { type, color, resource, revealed, isRoot, grubNest }
 */
export class SoilSystem {
  constructor() {
    this.grid = [];
    this.generate();
  }

  generate() {
    this.grid = [];
    for (let row = 0; row < ROWS; row++) {
      this.grid[row] = [];
      const layer = this._layerForRow(row);
      for (let col = 0; col < COLS; col++) {
        const cell = {
          type: layer.type,
          color: (col + row) % 2 === 0 ? layer.col : layer.colAlt,
          resource: null,  // 'water' | 'nitrogen' | 'phosphorus' | null
          revealed: false,
          isRoot: false,
          grubNest: false,
        };

        // Random resource spawning
        const rates = RES_RATES[layer.type];
        const roll = Math.random();
        if (roll < rates.water) {
          cell.resource = 'water';
        } else if (roll < rates.water + rates.nitrogen) {
          cell.resource = 'nitrogen';
        } else if (roll < rates.water + rates.nitrogen + rates.phosphorus) {
          cell.resource = 'phosphorus';
        } else if (!cell.resource && Math.random() < GRUB_NEST_RATE) {
          cell.grubNest = true;
        }

        this.grid[row][col] = cell;
      }
    }

    // Always clear a path near the center top few rows (for tutorial feel)
    for (let row = 0; row <= 2; row++) {
      for (let col = 4; col <= 7; col++) {
        this.grid[row][col].resource = null;
        this.grid[row][col].grubNest = false;
      }
    }
  }

  getCell(col, row) {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
    return this.grid[row][col];
  }

  reveal(col, row) {
    const cell = this.getCell(col, row);
    if (cell) cell.revealed = true;
  }

  setRoot(col, row, radius = 1) {
    const cell = this.getCell(col, row);
    if (cell) {
      cell.isRoot = true;
      cell.revealed = true;
      this._revealAdjacent(col, row, radius);
    }
  }

  clearRoot(col, row) {
    const cell = this.getCell(col, row);
    if (cell) cell.isRoot = false;
  }

  _revealAdjacent(col, row, radius = 1) {
    const spread = radius >= 2 ? 2 : 1;
    for (let dr = -spread; dr <= spread; dr++) {
      for (let dc = -spread; dc <= spread; dc++) {
        const c = this.getCell(col + dc, row + dr);
        if (c) c.revealed = true;
      }
    }
  }

  /** Returns adjacent (4-dir) cells that are valid for root growth */
  getGrowTargets(col, row) {
    const dirs = [[-1,0],[1,0],[0,-1],[0,1]];
    const targets = [];
    for (const [dc, dr] of dirs) {
      const nc = col + dc, nr = row + dr;
      const cell = this.getCell(nc, nr);
      if (cell && !cell.isRoot) targets.push({ col: nc, row: nr, cell });
    }
    return targets;
  }

  /** Find all cells adjacent to any root node that can be grown into */
  getAllGrowableTargets(rootCells) {
    const seen = new Set();
    const targets = [];
    for (const { col, row } of rootCells) {
      for (const t of this.getGrowTargets(col, row)) {
        const key = `${t.col},${t.row}`;
        if (!seen.has(key)) {
          seen.add(key);
          targets.push(t);
        }
      }
    }
    return targets;
  }

  /** Collect resource from cell. Returns resource type or null. */
  collectResource(col, row) {
    const cell = this.getCell(col, row);
    if (!cell || !cell.resource) return null;
    const type = cell.resource;
    cell.resource = null;
    return type;
  }

  _layerForRow(row) {
    for (const layer of LAYERS) {
      if (row >= layer.minRow && row <= layer.maxRow) return layer;
    }
    return LAYERS[LAYERS.length - 1];
  }

  /** Get all grub nest positions */
  getGrubNests() {
    const nests = [];
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        if (this.grid[row][col].grubNest) nests.push({ col, row });
      }
    }
    return nests;
  }
}
