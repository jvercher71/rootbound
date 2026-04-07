import {
  GAME_W, GAME_H,
  COLS, ROWS, CELL_W, CELL_H, GRID_LEFT, SOIL_TOP_Y, WORLD_H,
  C, RES, CAM_FOLLOW_MARGIN, GROW_COST, LAYERS,
  FROST_THAW_WATER_COST,
} from '../constants.js';
import { SoilSystem }        from '../systems/SoilSystem.js';
import { RootSystem }        from '../systems/RootSystem.js';
import { ResourceSystem }    from '../systems/ResourceSystem.js';
import { SeasonSystem }      from '../systems/SeasonSystem.js';
import { HazardSystem }      from '../systems/HazardSystem.js';
import { SoundSystem }       from '../systems/SoundSystem.js';
import { RootTypeSystem }    from '../systems/RootTypeSystem.js';
import { ProgressionSystem } from '../systems/ProgressionSystem.js';
import { RootTypeBar }       from '../ui/RootTypeBar.js';

const LONG_PRESS_MS   = 550;
const WATER_LOW_BEEP  = 8000; // ms between water-low sound beeps

export class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  create() {
    try {
      this._createInner();
    } catch (e) {
      console.error('[GameScene] create() crashed:', e.message, e.stack);
    }
  }

  _createInner() {
    // ── Meta-progression bonuses for this run ─────────────────────────────
    const prog    = new ProgressionSystem();
    this._bonuses = prog.getAppliedBonuses();

    // ── Sound ─────────────────────────────────────────────────────────────
    this.sfx = new SoundSystem();
    this.sfx.unlock();

    // ── Systems ───────────────────────────────────────────────────────────
    this.soil      = new SoilSystem();
    this.roots     = new RootSystem();
    this.resources = new ResourceSystem(this._bonuses);
    this.seasons   = new SeasonSystem(this._bonuses);
    this.hazards   = new HazardSystem(this._bonuses);

    // ── Root-type selector ────────────────────────────────────────────────
    this.rootTypes = new RootTypeSystem(this._bonuses);
    this.rootBar   = new RootTypeBar(this.rootTypes, this.sfx);
    this.rootBar.mount();

    // Notify UI of season transitions
    this.seasons.onTransition = (season, idx) => {
      const ui = this.scene.get('UI');
      if (ui) ui.events.emit('seasonChanged', season);
      this.sfx.seasonChange(idx);
    };

    // ── World ─────────────────────────────────────────────────────────────
    this.cameras.main.setBounds(0, 0, GAME_W, WORLD_H);
    this.cameras.main.setScroll(0, 0);

    // ── Graphics layers ───────────────────────────────────────────────────
    this.bgGfx       = this.add.graphics();
    this.soilGfx     = this.add.graphics();
    this.fogGfx      = this.add.graphics();
    this.droughtGfx  = this.add.graphics();
    this.rootGfx     = this.add.graphics();
    this.resourceGfx = this.add.graphics();
    this.hazardGfx   = this.add.graphics();
    this.frostGfx    = this.add.graphics();
    this.plantGfx    = this.add.graphics();
    this.overlayGfx  = this.add.graphics();

    // ── Static background ─────────────────────────────────────────────────
    this._drawBackground();

    // ── Initial soil reveal ───────────────────────────────────────────────
    const startCol = Math.floor(COLS / 2);
    for (let dc = -2; dc <= 2; dc++) {
      this.soil.reveal(startCol + dc, 0);
      this.soil.reveal(startCol + dc, 1);
    }

    // ── Input ─────────────────────────────────────────────────────────────
    this._pointerDown     = null;
    this._longPressTimer  = null;
    this._pruneMode       = false;

    this.input.on('pointerdown', this._onPointerDown, this);
    this.input.on('pointerup',   this._onPointerUp,   this);
    this.input.on('pointermove', this._onPointerMove, this);

    // ── State ─────────────────────────────────────────────────────────────
    this._growableHints   = [];
    this._growAnimations  = [];
    this._gameOver        = false;
    this._paused          = false;
    this._soilDirty       = true;
    this._targetCamY      = 0;
    this._waterLowTimer   = 0;

    // ── Initial draw ──────────────────────────────────────────────────────
    this._drawSoil();
    this._drawRoots();

    this.cameras.main.fadeIn(500, 0, 0, 0);

    // Cleanup on scene shutdown
    this.events.on('shutdown', this._cleanupScene, this);
    this.events.on('destroy',  this._cleanupScene, this);
  }

  _cleanupScene() {
    this.rootBar?.unmount();
  }

  // ─── Input ──────────────────────────────────────────────────────────────

  _onPointerDown(pointer) {
    this.sfx.unlock(); // ensure audio context is unlocked on first gesture
    this._pointerDown = { time: this.time.now, x: pointer.worldX, y: pointer.worldY };
    this._pruneMode   = false;

    this._longPressTimer = this.time.delayedCall(LONG_PRESS_MS, () => {
      if (this._pointerDown) {
        this._pruneMode = true;
        this.cameras.main.shake(80, 0.003);
      }
    });
  }

  _onPointerMove(pointer) {
    if (this._pointerDown) {
      const dx = Math.abs(pointer.worldX - this._pointerDown.x);
      const dy = Math.abs(pointer.worldY - this._pointerDown.y);
      if (dx + dy > 12 && this._longPressTimer) {
        this._longPressTimer.remove();
        this._longPressTimer = null;
      }
    }
  }

  _onPointerUp(pointer) {
    if (!this._pointerDown) return;
    if (this._longPressTimer) { this._longPressTimer.remove(); this._longPressTimer = null; }

    const { col, row } = this._worldToGrid(pointer.worldX, pointer.worldY);
    this._pointerDown  = null;

    if (this._gameOver || this._paused) return;

    if (this._pruneMode) {
      this._tryPrune(col, row);
      this._pruneMode = false;
      return;
    }

    // Check grub stomp
    if (this.hazards.hasGrubAt(col, row)) {
      const ok = this.hazards.stompAt(col, row, this.resources);
      if (ok) {
        this.sfx.grubStomp();
        this._soilDirty = true;
      } else {
        this._showHint(`Need ${8} Phosphorus to stomp!`);
      }
      return;
    }

    // Check frost thaw
    const node = this.roots.getNodeAt(col, row);
    if (node && this.hazards.isFrozen(node.id)) {
      const ok = this.hazards.thawNode(node.id, this.resources);
      if (ok) {
        this.sfx.frostThaw();
        this._soilDirty = true;
        this._showHint('Root thawed! 🌡️');
      } else {
        this._showHint(`Need ${FROST_THAW_WATER_COST} Water to thaw`);
      }
      return;
    }

    // Grow root
    this._tryGrow(col, row);
  }

  _worldToGrid(wx, wy) {
    return {
      col: Math.floor((wx - GRID_LEFT) / CELL_W),
      row: Math.floor((wy - SOIL_TOP_Y) / CELL_H),
    };
  }

  // ─── Game Actions ────────────────────────────────────────────────────────

  _tryGrow(col, row) {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return;
    if (!this.roots.canGrowTo(col, row)) return;

    // Lateral type: skip drought and grub-nest cells automatically
    if (this.rootTypes.avoidsHazards) {
      if (this.hazards.isDrought(col, row) || this.hazards.hasGrubAt(col, row)) {
        this._showHint('Lateral roots avoid hazards');
        return;
      }
    }

    // Cannot grow from a frozen node
    const parentNode = this._findParentNodeFor(col, row);
    if (parentNode && this.hazards.isFrozen(parentNode.id)) {
      this._showHint(`Tap frozen root to thaw (costs ${FROST_THAW_WATER_COST} 💧)`);
      return;
    }

    const cell       = this.soil.getCell(col, row);
    const baseCost   = cell ? (GROW_COST[cell.type] ?? 10) : 10;
    const actualCost = Math.ceil(baseCost * this.rootTypes.getCostMult());

    if (this.resources.nitrogen < actualCost) {
      this._showHint(`Need ${actualCost} Nitrogen to grow here`);
      return;
    }

    // Grow — let RootSystem handle the graph + soil mark + resource
    const result = this.roots.growTo(col, row, this.soil, this.resources, {
      nitrogenCost:      actualCost,
      waterAbsorpMult:   this.rootTypes.getWaterAbsorpMult(),
      nitrogenAbsorpMult: this.rootTypes.getNitrogenAbsorpMult(),
      revealRadius:      this.rootTypes.getRevealRadius(),
      isDroughtCell:     this.hazards.isDrought(col, row),
    });

    if (result.success) {
      this.sfx.rootGrow();
      if (result.resourceCollected) {
        this.sfx.resourceCollect(result.resourceCollected);
        this._spawnResourcePop(col, row, result.resourceCollected);
      }
      this._growAnimations.push({ col, row, t: 0 });
      this._updateCamTarget();
      this._soilDirty = true;
    }
  }

  _findParentNodeFor(col, row) {
    // Find which existing root node would be the parent if we grow to (col,row)
    const allNodes = this.roots.getAllNodes();
    return allNodes.find(n => {
      const dc = Math.abs(n.col - col);
      const dr = Math.abs(n.row - row);
      return (dc + dr === 1 || (dc === 1 && dr === 1 && false));
    }) ?? null;
  }

  _tryPrune(col, row) {
    const node = this.roots.getNodeAt(col, row);
    if (!node) return;
    if (node.id === this.roots.startId) return;

    const removed = this.roots.pruneNode(node.id, this.soil);
    if (removed.length > 0) {
      // Also thaw any removed nodes
      removed.forEach(id => this.hazards.frozenNodeIds.delete(id));
      this.sfx.rootPrune();
      this.cameras.main.shake(100, 0.004);
      this._soilDirty = true;
      this._updateCamTarget();
    }
  }

  _updateCamTarget() {
    const deepRow   = this.roots.deepestRow;
    const worldY    = SOIL_TOP_Y + deepRow * CELL_H + CELL_H;
    const target    = Math.max(0, worldY - GAME_H + CAM_FOLLOW_MARGIN);
    const maxScroll = WORLD_H - GAME_H;
    this._targetCamY = Math.min(maxScroll, target);

    this.tweens.add({
      targets:  this.cameras.main,
      scrollY:  this._targetCamY,
      duration: 700,
      ease:     'Power2.easeOut',
    });
  }

  _showHint(msg) {
    const ui = this.scene.get('UI');
    if (ui?.showGrowHint) ui.showGrowHint(msg);
  }

  // ─── Draw Helpers ────────────────────────────────────────────────────────

  _drawBackground() {
    const g = this.bgGfx;
    g.clear();

    // Sky gradient
    for (let i = 0; i < 12; i++) {
      const t  = i / 12;
      const r  = Math.round(0x0d + (0x27 - 0x0d) * t);
      const gv = Math.round(0x0a + (0x1b - 0x0a) * t);
      const b  = Math.round(0x1a + (0x47 - 0x1a) * t);
      g.fillStyle(Phaser.Display.Color.GetColor(r, gv, b), 1);
      const y  = (i / 12) * SOIL_TOP_Y;
      g.fillRect(0, y, GAME_W, SOIL_TOP_Y / 12 + 2);
    }

    // Starfield (deterministic RNG)
    const rng = new Phaser.Math.RandomDataGenerator(['rootbound-stars-v2']);
    for (let i = 0; i < 80; i++) {
      const sx = rng.between(0, GAME_W);
      const sy = rng.between(0, SOIL_TOP_Y - 20);
      const sr = 0.4 + rng.frac() * 1.0;
      const sa = 0.2 + rng.frac() * 0.7;
      g.fillStyle(0xffffff, sa);
      g.fillCircle(sx, sy, sr);
    }

    // Ground line
    g.lineStyle(2, 0x3a2010, 0.8);
    g.lineBetween(0, SOIL_TOP_Y, GAME_W, SOIL_TOP_Y);
  }

  _drawSoil() {
    const sg = this.soilGfx;
    const fg = this.fogGfx;
    sg.clear(); fg.clear();

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const cell = this.soil.getCell(col, row);
        if (!cell) continue;
        const wx = GRID_LEFT + col * CELL_W;
        const wy = SOIL_TOP_Y + row * CELL_H;

        if (cell.revealed) {
          sg.fillStyle(cell.color, 1);
          sg.fillRect(wx, wy, CELL_W, CELL_H);

          // Texture variation
          sg.fillStyle(0x000000, 0.06);
          if ((col * 3 + row * 7) % 5 === 0) {
            sg.fillRect(wx + 2, wy + 2, CELL_W - 4, CELL_H / 2);
          }

          if (cell.isRoot) {
            sg.fillStyle(C.rootBase, 0.12);
            sg.fillRect(wx, wy, CELL_W, CELL_H);
          }

          if (cell.grubNest) {
            sg.fillStyle(C.grub, 0.18);
            sg.fillCircle(wx + CELL_W / 2, wy + CELL_H / 2, CELL_W * 0.3);
          }
        } else {
          fg.fillStyle(C.fogFill, 1);
          fg.fillRect(wx, wy, CELL_W, CELL_H);
          fg.fillStyle(0x100820, 0.5);
          if ((col + row) % 2 === 0) fg.fillRect(wx, wy, CELL_W, CELL_H);
        }
      }
    }

    // Subtle grid lines
    sg.lineStyle(1, 0x000000, 0.08);
    for (let row = 0; row <= ROWS; row++) {
      sg.lineBetween(GRID_LEFT, SOIL_TOP_Y + row * CELL_H, GRID_LEFT + COLS * CELL_W, SOIL_TOP_Y + row * CELL_H);
    }
    for (let col = 0; col <= COLS; col++) {
      sg.lineBetween(GRID_LEFT + col * CELL_W, SOIL_TOP_Y, GRID_LEFT + col * CELL_W, SOIL_TOP_Y + ROWS * CELL_H);
    }

    this._soilDirty = false;
  }

  _drawDrought(time) {
    const g = this.droughtGfx;
    g.clear();

    if (this.hazards.droughtCells.size === 0) return;
    const t     = time / 1000;
    const shimmer = Math.sin(t * 3) * 0.05;

    for (const key of this.hazards.droughtCells) {
      const [col, row] = key.split(',').map(Number);
      const wx = GRID_LEFT + col * CELL_W;
      const wy = SOIL_TOP_Y + row * CELL_H;

      // Orange heat overlay
      g.fillStyle(0xf57f17, 0.18 + shimmer);
      g.fillRect(wx, wy, CELL_W, CELL_H);

      // Heat shimmer lines
      g.lineStyle(1, 0xf57f17, 0.4 + shimmer);
      g.lineBetween(wx + 4, wy + 6, wx + 4, wy + CELL_H - 6);
      g.lineBetween(wx + 12, wy + 4, wx + 12, wy + CELL_H - 4);
      g.lineBetween(wx + 20, wy + 6, wx + 20, wy + CELL_H - 6);
      g.lineBetween(wx + 28, wy + 4, wx + 28, wy + CELL_H - 4);
    }
  }

  _drawResources() {
    const g = this.resourceGfx;
    g.clear();

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const cell = this.soil.getCell(col, row);
        if (!cell?.revealed || !cell.resource) continue;

        // Skip water in drought zones
        if (cell.resource === 'water' && this.hazards.isDrought(col, row)) continue;

        const cx  = GRID_LEFT + col * CELL_W + CELL_W / 2;
        const cy  = SOIL_TOP_Y + row * CELL_H + CELL_H / 2;
        const t   = this.time.now / 1000;
        const pulse = 1 + Math.sin(t * 2 + col + row) * 0.1;
        const r   = 7 * pulse;
        const cfg = RES[cell.resource];
        if (!cfg) continue;

        g.fillStyle(cfg.color, 0.2);
        g.fillCircle(cx, cy, r * 1.7);
        g.fillStyle(cfg.colorDark, 1);
        g.fillCircle(cx, cy, r);
        g.fillStyle(cfg.color, 1);
        g.fillCircle(cx, cy, r * 0.7);
        g.fillStyle(0xffffff, 0.5);
        g.fillCircle(cx - r * 0.25, cy - r * 0.25, r * 0.22);
      }
    }
  }

  _drawRoots() {
    const g = this.rootGfx;
    g.clear();

    const allNodes = this.roots.getAllNodes();
    const nodeMap  = new Map(allNodes.map(n => [n.id, n]));

    for (const node of allNodes) {
      if (node.parentId === null) continue;
      const parent  = nodeMap.get(node.parentId);
      if (!parent) continue;

      const p1     = this.roots.nodeWorldPos(node);
      const p2     = this.roots.nodeWorldPos(parent);
      const frozen = this.hazards.isFrozen(node.id) || this.hazards.isFrozen(node.parentId);

      // Root line
      if (frozen) {
        g.lineStyle(8, C.frost, 0.2);
        g.lineBetween(p1.x, p1.y, p2.x, p2.y);
        g.lineStyle(5, C.frost, 0.85);
        g.lineBetween(p1.x, p1.y, p2.x, p2.y);
        g.lineStyle(2, 0xffffff, 0.4);
        g.lineBetween(p1.x, p1.y, p2.x, p2.y);
      } else {
        g.lineStyle(8, C.rootGlow, 0.12);
        g.lineBetween(p1.x, p1.y, p2.x, p2.y);
        g.lineStyle(5, C.rootBase, 1);
        g.lineBetween(p1.x, p1.y, p2.x, p2.y);
        g.lineStyle(2, C.rootGlow, 0.35);
        g.lineBetween(p1.x, p1.y, p2.x, p2.y);
      }
    }

    // Nodes
    for (const node of allNodes) {
      if (node.row < 0) continue;
      const pos    = this.roots.nodeWorldPos(node);
      const frozen = this.hazards.isFrozen(node.id);

      g.fillStyle(frozen ? C.frost : C.rootGlow, frozen ? 0.3 : 0.15);
      g.fillCircle(pos.x, pos.y, 8);
      g.fillStyle(frozen ? C.frost : C.rootNode, 1);
      g.fillCircle(pos.x, pos.y, 4);
      g.fillStyle(frozen ? 0xffffff : 0xfdf0d0, frozen ? 0.9 : 0.6);
      g.fillCircle(pos.x, pos.y, 2);

      // Frost snowflake indicator
      if (frozen) {
        g.lineStyle(1.5, 0xffffff, 0.7);
        g.lineBetween(pos.x - 5, pos.y, pos.x + 5, pos.y);
        g.lineBetween(pos.x, pos.y - 5, pos.x, pos.y + 5);
        g.lineBetween(pos.x - 3, pos.y - 3, pos.x + 3, pos.y + 3);
        g.lineBetween(pos.x + 3, pos.y - 3, pos.x - 3, pos.y + 3);
      }
    }

    // Anchor node
    const anchor = allNodes.find(n => n.id === this.roots.startId);
    if (anchor) {
      const pos = this.roots.nodeWorldPos(anchor);
      g.fillStyle(C.stem, 1);
      g.fillCircle(pos.x, pos.y, 6);
    }
  }

  _drawHazards(time) {
    const g = this.hazardGfx;
    g.clear();

    const t = time / 1000;
    for (const grub of this.hazards.grubs) {
      const cx     = GRID_LEFT + grub.col * CELL_W + CELL_W / 2;
      const cy     = SOIL_TOP_Y + grub.row * CELL_H + CELL_H / 2;
      const wobble = Math.sin(t * 5 + grub.animOffset) * 2;

      g.fillStyle(C.grubDark, 0.6);
      g.fillEllipse(cx + wobble, cy + wobble * 0.5, 20, 13);
      g.fillStyle(C.grub, 1);
      g.fillEllipse(cx + wobble, cy + wobble * 0.5, 18, 12);

      g.lineStyle(1, C.grubSeg, 0.6);
      for (let s = -5; s <= 5; s += 4) {
        g.lineBetween(cx + wobble + s, cy + wobble * 0.5 - 5, cx + wobble + s, cy + wobble * 0.5 + 5);
      }

      g.fillStyle(C.grubDark, 1);
      g.fillCircle(cx + wobble + 9, cy + wobble * 0.5, 5);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(cx + wobble + 10, cy + wobble * 0.5 - 2, 1.5);

      for (let h = 0; h < grub.hp; h++) {
        g.fillStyle(0xff4444, 1);
        g.fillCircle(cx - 7 + h * 5, cy - 12, 2.5);
      }

      // Tap indicator
      g.fillStyle(0xffb74d, 0.4);
      g.fillCircle(cx, cy - 16, 5);
    }

    // Growable cell highlights
    if (this._growableHints.length > 0) {
      const pulse = 0.25 + Math.sin(t * 3) * 0.1;
      const typeCfg = this.rootTypes.cfg;
      for (const { col, row } of this._growableHints) {
        const hx = GRID_LEFT + col * CELL_W;
        const hy = SOIL_TOP_Y + row * CELL_H;
        g.fillStyle(typeCfg.color, pulse * 0.4);
        g.fillRect(hx + 1, hy + 1, CELL_W - 2, CELL_H - 2);
        g.lineStyle(1.5, typeCfg.color, 0.7);
        g.strokeRect(hx + 1, hy + 1, CELL_W - 2, CELL_H - 2);
      }
    }
  }

  _drawPlant(time) {
    const g = this.plantGfx;
    g.clear();

    const t         = time / 1000;
    const cx        = GRID_LEFT + Math.floor(COLS / 2) * CELL_W + CELL_W / 2;
    const groundY   = SOIL_TOP_Y;
    const stemH     = 80;
    const sway      = Math.sin(t * 0.9) * 3;
    const health    = this.resources.healthRatio();
    const wiltOff   = health < 0.3 ? (0.3 - health) * 20 : 0;
    const tipX      = cx + sway;
    const tipY      = groundY - stemH + wiltOff;

    g.lineStyle(6, C.stem, 1);
    g.lineBetween(cx, groundY, tipX, tipY);
    g.lineStyle(2, C.stemLight, 0.4);
    g.lineBetween(cx, groundY, tipX, tipY);

    const la1 = -45 + sway * 1.5;
    const la2 =  45 + sway * 1.5;
    this._drawLeaf(g, tipX, tipY + stemH * 0.45, la1, health);
    this._drawLeaf(g, tipX, tipY + stemH * 0.45, la2, health);
    this._drawLeaf(g, tipX, tipY, -80 + sway, health, 0.8);
    this._drawLeaf(g, tipX, tipY, -100 + sway, health, 0.8);

    if (health > 0.6) {
      g.fillStyle(C.stemLight, 0.05 + Math.sin(t * 2) * 0.03);
      g.fillCircle(cx, groundY - stemH * 0.5, 30);
    } else if (health < 0.3) {
      g.fillStyle(0xff4444, 0.06 + Math.sin(t * 4) * 0.03);
      g.fillCircle(cx, groundY - stemH * 0.5, 28);
    }
  }

  _drawLeaf(g, x, y, angleDeg, healthRatio = 1, scale = 1) {
    const rad  = angleDeg * (Math.PI / 180);
    const len  = 32 * scale;
    const w    = 13 * scale;
    const wilt = healthRatio < 0.4 ? (0.4 - healthRatio) * 1.5 : 0;

    const tipX = x + Math.cos(rad) * len;
    const tipY = y + Math.sin(rad) * len + wilt * 8;
    const midX = x + Math.cos(rad) * len * 0.5 - Math.sin(rad) * w;
    const midY = y + Math.sin(rad) * len * 0.5 + Math.cos(rad) * w;

    const leafCol = healthRatio < 0.3 ? 0x7a9040 : C.leaf;
    g.fillStyle(leafCol, 1);
    g.fillTriangle(x, y, midX, midY, tipX, tipY);
    g.lineStyle(1.5, C.leafDark, 0.5);
    g.lineBetween(x, y, tipX, tipY);
  }

  _spawnResourcePop(col, row, type) {
    const cfg = RES[type];
    if (!cfg) return;

    const wx  = GRID_LEFT + col * CELL_W + CELL_W / 2;
    const wy  = SOIL_TOP_Y + row * CELL_H + CELL_H / 2;
    const txt = this.add.text(wx, wy, `+${cfg.icon}`, {
      fontFamily:      '"Inter", sans-serif',
      fontSize:        '16px',
      color:           `#${cfg.color.toString(16).padStart(6, '0')}`,
      stroke:          '#000000',
      strokeThickness: 2,
    }).setOrigin(0.5);

    this.tweens.add({
      targets:    txt,
      y:          wy - 40,
      alpha:      0,
      duration:   1000,
      ease:       'Power2.easeOut',
      onComplete: () => txt.destroy(),
    });
  }

  // ─── Main Update ─────────────────────────────────────────────────────────

  update(time, delta) {
    if (this._gameOver) return;

    // System updates
    const season = this.seasons.getSeason();
    this.seasons.update(delta);
    this.resources.update(delta, season);
    this.hazards.update(delta, this.soil, this.roots, this.resources, season, this.sfx);

    // Growable hint cells (coloured by current root type)
    const rootCells      = this.roots.getSoilNodes();
    this._growableHints  = this.soil.getAllGrowableTargets(rootCells);

    // Water low audio cue
    this._waterLowTimer += delta;
    if (this.resources.ratio('water') < 0.2 && this._waterLowTimer >= WATER_LOW_BEEP) {
      this._waterLowTimer = 0;
      this.sfx.waterLow();
    }

    // Win / lose check
    if (this.resources.isDead() || this.seasons.allComplete) {
      this._endGame();
      return;
    }

    // Redraws
    if (this._soilDirty) this._drawSoil();
    this._drawDrought(time);
    this._drawResources();
    this._drawRoots();
    this._drawHazards(time);
    this._drawPlant(time);
  }

  _endGame() {
    this._gameOver = true;
    const res = this.resources;
    const won = this.seasons.allComplete;

    if (won) this.sfx.victory();
    else     this.sfx.gameOver();

    this.cameras.main.fadeOut(600, 0, 0, 0);
    this.time.delayedCall(700, () => {
      this.rootBar?.unmount();
      this.scene.stop('UI');
      this.scene.stop('Game');
      this.scene.start('GameOver', {
        won,
        seasons:     this.seasons.totalSeasons,
        depth:       this.roots.deepestRow,
        waterTotal:  res.totalWaterCollected,
        nitroTotal:  res.totalNitrogenCollected,
        phosphTotal: res.totalPhosphorusCollected,
      });
    });
  }
}
