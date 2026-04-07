import {
  COLS, ROWS, SOIL_TOP_Y, CELL_W, CELL_H, GRID_LEFT,
  GROW_COST, C
} from '../constants.js';

/**
 * RootSystem — manages the root network as a graph.
 *
 * Node: { id, col, row, parentId }
 * Edges are stored as childIds per node for easy traversal.
 */
export class RootSystem {
  constructor() {
    this.nodes    = new Map();  // id → node
    this.nextId   = 1;
    this.rootedSet = new Set(); // 'col,row' for O(1) lookup
    this._deepestRow = 0;

    // Create the starting node (just above soil row 0)
    this._createStartNode();
  }

  _createStartNode() {
    const id = this.nextId++;
    const col = Math.floor(COLS / 2);
    const row = -1; // above soil — the plant base anchor
    const node = { id, col, row, parentId: null, childIds: [] };
    this.nodes.set(id, node);
    this.rootedSet.add(`${col},${row}`);
    this.startId = id;
  }

  /** Return all root nodes that are in the soil (row >= 0) */
  getSoilNodes() {
    const arr = [];
    for (const n of this.nodes.values()) {
      if (n.row >= 0) arr.push(n);
    }
    return arr;
  }

  /** Return all nodes including the anchor */
  getAllNodes() {
    return [...this.nodes.values()];
  }

  /** Check if (col, row) is adjacent to any existing root */
  canGrowTo(col, row) {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
    if (this.rootedSet.has(`${col},${row}`)) return false;

    const dirs = [[-1,0],[1,0],[0,-1],[0,1]];
    for (const [dc, dr] of dirs) {
      if (this.rootedSet.has(`${col + dc},${row + dr}`)) return true;
    }
    return false;
  }

  /** Which existing node should be parent of a new node at (col, row)? Picks closest. */
  _findParent(col, row) {
    const dirs = [[-1,0],[1,0],[0,-1],[0,1]];
    for (const [dc, dr] of dirs) {
      const key = `${col + dc},${row + dr}`;
      if (this.rootedSet.has(key)) {
        // Find the actual node at that position
        for (const n of this.nodes.values()) {
          if (n.col === col + dc && n.row === row + dr) return n;
        }
      }
    }
    return null;
  }

  /**
   * Grow a root to (col, row).
   * @param {object} [opts]
   * @param {number} [opts.nitrogenCost]       Override nitrogen cost (already computed by caller)
   * @param {number} [opts.waterAbsorpMult]    Multiplier for water resource amount collected
   * @param {number} [opts.nitrogenAbsorpMult] Multiplier for N/P resource amount collected
   * @param {number} [opts.revealRadius]       How many rings of fog to reveal (1 or 2)
   * @param {boolean}[opts.isDroughtCell]      If true, suppress water collection
   * Returns { success, resourceCollected, nodeId }
   */
  growTo(col, row, soilSystem, resourceSystem, opts = {}) {
    if (!this.canGrowTo(col, row)) return { success: false };

    const cell = soilSystem.getCell(col, row);
    if (!cell) return { success: false };

    const cost = opts.nitrogenCost ?? (GROW_COST[cell.type] ?? 10);
    if (!resourceSystem.spend('nitrogen', cost)) {
      return { success: false, reason: 'nitrogen' };
    }

    const parent = this._findParent(col, row);
    const id = this.nextId++;
    const node = { id, col, row, parentId: parent?.id ?? this.startId, childIds: [] };
    this.nodes.set(id, node);
    this.rootedSet.add(`${col},${row}`);

    if (parent) parent.childIds.push(id);

    // Update deepest row
    if (row > this._deepestRow) this._deepestRow = row;

    // Mark soil cell as rooted
    soilSystem.setRoot(col, row, opts.revealRadius ?? 1);

    // Collect resource (with absorption multiplier)
    const resType = soilSystem.collectResource(col, row);
    let resourceCollected = null;
    if (resType) {
      // Drought cells suppress water collection
      const suppress = opts.isDroughtCell && resType === 'water';
      if (!suppress) {
        const isWater = resType === 'water';
        const mult = isWater
          ? (opts.waterAbsorpMult    ?? 1.0)
          : (opts.nitrogenAbsorpMult ?? 1.0);
        resourceSystem.collect(resType, Math.round(20 * mult));
        resourceCollected = resType;
      }
    }

    return { success: true, resourceCollected, nodeId: id };
  }

  /**
   * Prune a node and recursively remove all its children.
   * Returns array of removed node ids.
   */
  pruneNode(nodeId, soilSystem) {
    const node = this.nodes.get(nodeId);
    if (!node || nodeId === this.startId) return [];

    const removed = [];
    this._pruneRecursive(nodeId, soilSystem, removed);

    // Remove from parent's childIds
    if (node.parentId !== null) {
      const parent = this.nodes.get(node.parentId);
      if (parent) {
        parent.childIds = parent.childIds.filter(id => id !== nodeId);
      }
    }

    // Recalculate deepest row
    this._recalcDeepest();
    return removed;
  }

  _pruneRecursive(nodeId, soilSystem, removed) {
    const node = this.nodes.get(nodeId);
    if (!node) return;

    // Prune children first
    for (const childId of [...node.childIds]) {
      this._pruneRecursive(childId, soilSystem, removed);
    }

    this.nodes.delete(nodeId);
    this.rootedSet.delete(`${node.col},${node.row}`);
    if (node.row >= 0 && soilSystem) soilSystem.clearRoot(node.col, node.row);
    removed.push(nodeId);
  }

  _recalcDeepest() {
    this._deepestRow = 0;
    for (const n of this.nodes.values()) {
      if (n.row > this._deepestRow) this._deepestRow = n.row;
    }
  }

  get deepestRow() { return this._deepestRow; }

  /** World position of a node's center */
  nodeWorldPos(node) {
    if (node.row < 0) {
      // Anchor above soil
      return {
        x: GRID_LEFT + node.col * CELL_W + CELL_W / 2,
        y: SOIL_TOP_Y - CELL_H / 2,
      };
    }
    return {
      x: GRID_LEFT + node.col * CELL_W + CELL_W / 2,
      y: SOIL_TOP_Y + node.row * CELL_H + CELL_H / 2,
    };
  }

  /** Find node at (col, row), or null */
  getNodeAt(col, row) {
    for (const n of this.nodes.values()) {
      if (n.col === col && n.row === row) return n;
    }
    return null;
  }
}
