import { GAME_W, GAME_H, C } from '../constants.js';

export class MainMenuScene extends Phaser.Scene {
  constructor() { super('MainMenu'); }

  create() {
    this.graphics = this.add.graphics();
    this.time_elapsed = 0;
    this.plantGrowth = 0;
    this._htmlButtons = [];

    this._buildBackground();
    this._buildPlant();
    this._buildUI();

    this.tweens.add({
      targets: this,
      plantGrowth: 1,
      duration: 1800,
      ease: 'Cubic.easeOut',
    });

    this.particles = [];
    for (let i = 0; i < 20; i++) {
      this.particles.push({
        x: Math.random() * GAME_W,
        y: Math.random() * GAME_H,
        vy: -0.3 - Math.random() * 0.4,
        vx: (Math.random() - 0.5) * 0.3,
        r: 1.5 + Math.random() * 2,
        alpha: 0.3 + Math.random() * 0.4,
      });
    }

    // Keyboard: Enter / Space to start
    this.input.keyboard.on('keydown-ENTER', this._startGame, this);
    this.input.keyboard.on('keydown-SPACE', this._startGame, this);

    // HTML overlay buttons — bypass Phaser's scaled-canvas input issues
    this._addHtmlBtn('BEGIN RUN', '78%', '#3a8048', () => this._startGame());
    this._addHtmlBtn('🌱 SEEDS', '86.5%', '#1a2f4e', () => this._openSeeds());

    this.events.on('shutdown', this._cleanupHTML, this);
    this.events.on('destroy',  this._cleanupHTML, this);
  }

  _startGame() {
    if (this._starting) return;
    this._starting = true;
    this.cameras.main.fadeOut(400, 0, 0, 0);
    this._cleanupHTML();
    this.time.delayedCall(400, () => {
      this.scene.stop('MainMenu');
      this.scene.start('Game');
      this.scene.launch('UI');
    });
  }

  _openSeeds() {
    if (this._starting) return;
    this._starting = true;
    this.cameras.main.fadeOut(300, 0, 0, 0);
    this._cleanupHTML();
    this.time.delayedCall(310, () => {
      this.scene.stop('MainMenu');
      this.scene.start('Upgrade', { from: 'MainMenu' });
    });
  }


  _cleanupHTML() {
    for (const el of this._htmlButtons) el.remove();
    this._htmlButtons = [];
  }

  _addHtmlBtn(label, topPct, bgColor, onClick, disabled = false) {
    const btn = document.createElement('button');
    btn.textContent = label;
    Object.assign(btn.style, {
      position:     'absolute',
      top:          topPct,
      left:         '50%',
      transform:    'translateX(-50%)',
      width:        '240px',
      height:        '52px',
      background:   disabled ? '#1a1530' : bgColor,
      color:        disabled ? '#4a4060' : '#f0e8d0',
      border:       '1px solid rgba(255,255,255,0.15)',
      borderRadius: '14px',
      fontFamily:   '"Inter", sans-serif',
      fontSize:     '18px',
      fontWeight:   '600',
      cursor:       disabled ? 'default' : 'pointer',
      zIndex:       '10',
      opacity:      disabled ? '0.5' : '1',
      transition:   'background 0.15s, transform 0.1s',
      letterSpacing: '0.5px',
    });

    if (!disabled && onClick) {
      btn.addEventListener('mouseenter', () => { btn.style.background = bgColor; btn.style.filter = 'brightness(1.2)'; });
      btn.addEventListener('mouseleave', () => { btn.style.filter = ''; });
      btn.addEventListener('click', onClick);
    }

    document.body.appendChild(btn);
    this._htmlButtons.push(btn);
    return btn;
  }

  _buildBackground() {
    const g = this.graphics;

    // Deep sky gradient (simulate with rects)
    for (let i = 0; i < 20; i++) {
      const t = i / 20;
      const r = Phaser.Display.Color.Interpolate.ColorWithColor(
        { r: 0x0d, g: 0x0a, b: 0x1a },
        { r: 0x27, g: 0x1b, b: 0x47 },
        20, i
      );
      const col = Phaser.Display.Color.GetColor(r.r, r.g, r.b);
      g.fillStyle(col, 1);
      g.fillRect(0, (i / 20) * GAME_H * 0.55, GAME_W, GAME_H * 0.55 / 20 + 1);
    }

    // Soil bands at bottom
    const soilY = GAME_H * 0.52;
    const bands = [
      { y: soilY,              h: 60,  col: 0x5c3a1e },
      { y: soilY + 60,         h: 80,  col: 0x4a2e10 },
      { y: soilY + 140,        h: 100, col: 0x7a5238 },
      { y: soilY + 240,        h: GAME_H, col: 0x3a3a4e },
    ];
    for (const b of bands) {
      g.fillStyle(b.col, 1);
      g.fillRect(0, b.y, GAME_W, b.h);
    }

    // Stars
    for (let i = 0; i < 60; i++) {
      const sx = Math.random() * GAME_W;
      const sy = Math.random() * GAME_H * 0.45;
      const sa = 0.3 + Math.random() * 0.7;
      g.fillStyle(0xffffff, sa);
      g.fillCircle(sx, sy, Math.random() < 0.1 ? 1.5 : 0.8);
    }
  }

  _buildPlant() {
    // Plant graphics updated in update()
    this.plantGfx = this.add.graphics();
  }

  _buildUI() {
    const cx = GAME_W / 2;

    // Title
    this.titleText = this.add.text(cx, GAME_H * 0.18, 'ROOTBOUND', {
      fontFamily: '"Playfair Display", serif',
      fontSize: '52px',
      fontStyle: 'bold',
      color: '#f0e8d0',
      stroke: '#3a2010',
      strokeThickness: 4,
      shadow: { x: 0, y: 4, color: '#00000088', blur: 12, fill: true },
    }).setOrigin(0.5);

    this.subtitleText = this.add.text(cx, GAME_H * 0.18 + 60, 'a cozy survival roguelite', {
      fontFamily: '"Inter", sans-serif',
      fontSize: '16px',
      fontStyle: 'italic',
      color: '#9088a0',
    }).setOrigin(0.5);

    // Version tag
    this.add.text(cx, GAME_H - 20, 'v0.1 · Phase 1', {
      fontFamily: '"Inter", sans-serif',
      fontSize: '11px',
      color: '#4a4060',
    }).setOrigin(0.5);

    this.cameras.main.fadeIn(600, 0, 0, 0);
  }

  _makeButton(x, y, label, colNormal, colHover, callback, disabled = false) {
    const w = 240, h = 52, r = 14;
    const bg = this.add.graphics();
    const text = this.add.text(x, y, label, {
      fontFamily: '"Inter", sans-serif',
      fontSize: '18px',
      fontStyle: '600',
      color: disabled ? '#4a4060' : '#f0e8d0',
    }).setOrigin(0.5);

    const drawBg = (hover) => {
      bg.clear();
      bg.fillStyle(hover ? colHover : colNormal, disabled ? 0.5 : 1);
      bg.fillRoundedRect(x - w/2, y - h/2, w, h, r);
      bg.lineStyle(1.5, 0xffffff, disabled ? 0.05 : 0.15);
      bg.strokeRoundedRect(x - w/2, y - h/2, w, h, r);
    };
    drawBg(false);

    if (!disabled && callback) {
      // Use a Zone for reliable pointer hit detection with scaled canvas
      const zone = this.add.zone(x, y, w, h).setInteractive({ useHandCursor: true });
      zone.on('pointerover',  () => { drawBg(true);  text.setScale(1.03); });
      zone.on('pointerout',   () => { drawBg(false); text.setScale(1); });
      zone.on('pointerdown',  callback);
    }
  }

  update(time, delta) {
    this.time_elapsed += delta;
    const t = this.time_elapsed / 1000;

    // Redraw plant
    const g = this.plantGfx;
    g.clear();

    const cx = GAME_W / 2;
    const groundY = GAME_H * 0.52;
    const pg = this.plantGrowth;

    if (pg <= 0) return;

    // Stem
    const stemH = 120 * pg;
    const swayX = Math.sin(t * 1.1) * 4;
    g.lineStyle(5, C.stem, 1);
    g.lineBetween(cx, groundY, cx + swayX, groundY - stemH);

    // Leaves (appear at pg > 0.3)
    if (pg > 0.3) {
      const leafPg = (pg - 0.3) / 0.7;
      const lx = cx + swayX;
      const ly = groundY - stemH * 0.5;

      this._drawLeaf(g, lx, ly, -35, leafPg, Math.sin(t * 0.9 + 0.5) * 3);
      this._drawLeaf(g, lx, ly, 35, leafPg, Math.sin(t * 0.9) * 3);
    }

    // Roots (grow downward into soil, appear at pg > 0.5)
    if (pg > 0.5) {
      const rootPg = (pg - 0.5) / 0.5;
      g.lineStyle(3, C.rootBase, 0.8);
      g.lineBetween(cx, groundY, cx - 30, groundY + 50 * rootPg);
      g.lineBetween(cx, groundY, cx + 28, groundY + 42 * rootPg);
      g.lineBetween(cx, groundY, cx + 5, groundY + 65 * rootPg);
    }

    // Update particle pollen
    const pGraphics = this.graphics;
    // We don't clear the static background, just update on top
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.y < -5) { p.y = GAME_H + 5; p.x = Math.random() * GAME_W; }
    }
  }

  _drawLeaf(g, x, y, angle, progress, sway) {
    const len = 45 * progress;
    const w = 16 * progress;
    const rad = (angle + sway) * (Math.PI / 180);

    const tipX = x + Math.cos(rad) * len;
    const tipY = y + Math.sin(rad) * len;
    const midX = x + Math.cos(rad) * len * 0.5 - Math.sin(rad) * w;
    const midY = y + Math.sin(rad) * len * 0.5 + Math.cos(rad) * w;

    g.fillStyle(C.leaf, 1);
    g.fillTriangle(x, y, midX, midY, tipX, tipY);
    g.fillStyle(C.leafDark, 0.5);
    g.fillTriangle(x, y, x + Math.cos(rad) * len * 0.3, y + Math.sin(rad) * len * 0.3, midX, midY);
  }
}
