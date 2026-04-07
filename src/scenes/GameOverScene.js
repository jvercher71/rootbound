import { GAME_W, GAME_H, C, RES, SEASONS } from '../constants.js';
import { ProgressionSystem } from '../systems/ProgressionSystem.js';

export class GameOverScene extends Phaser.Scene {
  constructor() { super('GameOver'); }

  init(data) {
    this.won         = data.won         ?? false;
    this.seasons     = data.seasons     ?? 0;
    this.depth       = data.depth       ?? 0;
    this.waterTotal  = data.waterTotal  ?? 0;
    this.nitroTotal  = data.nitroTotal  ?? 0;
    this.phosphTotal = data.phosphTotal ?? 0;
  }

  create() {
    this._prog = new ProgressionSystem();
    this._htmlBtns = [];
    const sunlight = this._calcSunlight();
    this._prog.addSunlight(sunlight);
    const cx = GAME_W / 2;

    // Dark overlay background
    const bg = this.add.graphics();
    bg.fillStyle(0x050310, 1);
    bg.fillRect(0, 0, GAME_W, GAME_H);

    // Subtle soil band at bottom
    bg.fillStyle(0x3a2010, 1);
    bg.fillRect(0, GAME_H * 0.75, GAME_W, GAME_H * 0.25);

    // Decorative root lines in background
    const rootGfx = this.add.graphics();
    rootGfx.lineStyle(2, C.rootBase, 0.12);
    for (let i = 0; i < 8; i++) {
      const sx = (i / 7) * GAME_W;
      rootGfx.lineBetween(sx, GAME_H * 0.75, sx + (Math.random()-0.5)*60, GAME_H);
    }

    // Result header
    const headerColor = this.won ? '#81c784' : '#e74c3c';
    const headerText  = this.won ? '🌻 YOU SURVIVED!' : '🥀 THE ROOTS WITHERED';

    this.add.text(cx, 80, headerText, {
      fontFamily: '"Playfair Display", serif',
      fontSize: this.won ? '32px' : '28px',
      fontStyle: 'bold',
      color: headerColor,
      stroke: '#000000',
      strokeThickness: 3,
      align: 'center',
      wordWrap: { width: 340 },
    }).setOrigin(0.5);

    const subtitle = this.won
      ? 'All four seasons endured.'
      : `Fell in ${SEASONS[Math.min(this.seasons, 3)]?.name ?? 'Season ' + this.seasons}`;

    this.add.text(cx, 140, subtitle, {
      fontFamily: '"Inter", sans-serif',
      fontSize: '16px',
      fontStyle: 'italic',
      color: '#9088a0',
    }).setOrigin(0.5);

    // Stats panel
    this._drawPanel(cx, 230, [
      { label: 'Seasons Survived',    val: `${this.seasons} / 4` },
      { label: 'Deepest Root',        val: `${this.depth * 32} cm` },
      { label: 'Water Collected',     val: Math.floor(this.waterTotal).toString() },
      { label: 'Nitrogen Collected',  val: Math.floor(this.nitroTotal).toString() },
      { label: 'Phosphorus Collected',val: Math.floor(this.phosphTotal).toString() },
    ]);

    this.add.text(cx, 430, `☀️  +${sunlight} Sunlight Earned`, {
      fontFamily: '"Inter", sans-serif',
      fontSize: '18px',
      fontStyle: '600',
      color: '#ffd54f',
    }).setOrigin(0.5);

    this.add.text(cx, 456, `Total: ☀️ ${this._prog.sunlight}`, {
      fontFamily: '"Inter", sans-serif',
      fontSize: '13px',
      color: '#b09040',
    }).setOrigin(0.5);

    // HTML Buttons (reliable with scaled canvas)
    this._addHtmlBtn('🌱 Try Again', '63%', '#3a6e40', () => {
      this.cameras.main.fadeOut(300, 0, 0, 0);
      this._cleanupHTML();
      this.time.delayedCall(310, () => {
        this.scene.stop('GameOver');
        this.scene.stop('UI');
        this.scene.start('Game');
        this.scene.launch('UI');
      });
    });

    this._addHtmlBtn('🌻 Seeds', '72%', '#1a2f4e', () => {
      this.cameras.main.fadeOut(300, 0, 0, 0);
      this._cleanupHTML();
      this.time.delayedCall(310, () => {
        this.scene.stop('GameOver');
        this.scene.stop('UI');
        this.scene.start('Upgrade', { from: 'MainMenu' });
      });
    });

    this._addHtmlBtn('← Main Menu', '81%', '#1a0f2e', () => {
      this.cameras.main.fadeOut(300, 0, 0, 0);
      this._cleanupHTML();
      this.time.delayedCall(310, () => {
        this.scene.stop('GameOver');
        this.scene.stop('UI');
        this.scene.start('MainMenu');
      });
    });

    this.cameras.main.fadeIn(500, 0, 0, 0);

    this.events.on('shutdown', this._cleanupHTML, this);
    this.events.on('destroy',  this._cleanupHTML, this);
  }

  _addHtmlBtn(label, topPct, bgColor, onClick) {
    const btn = document.createElement('button');
    btn.textContent = label;
    Object.assign(btn.style, {
      position:     'absolute',
      top:          topPct,
      left:         '50%',
      transform:    'translateX(-50%)',
      width:        '260px',
      height:       '52px',
      background:   bgColor,
      color:        '#f0e8d0',
      border:       '1px solid rgba(255,255,255,0.15)',
      borderRadius: '14px',
      fontFamily:   '"Inter", sans-serif',
      fontSize:     '17px',
      fontWeight:   '600',
      cursor:       'pointer',
      zIndex:       '10',
      transition:   'filter 0.12s',
    });
    btn.addEventListener('mouseenter', () => { btn.style.filter = 'brightness(1.2)'; });
    btn.addEventListener('mouseleave', () => { btn.style.filter = ''; });
    btn.addEventListener('click', onClick);
    document.body.appendChild(btn);
    this._htmlBtns.push(btn);
  }

  _cleanupHTML() {
    for (const el of this._htmlBtns) el.remove();
    this._htmlBtns = [];
  }

  _drawPanel(cx, y, stats) {
    const panelW = 320, rowH = 34;
    const panelH = stats.length * rowH + 20;
    const gfx = this.add.graphics();

    gfx.fillStyle(C.uiPanel, 1);
    gfx.fillRoundedRect(cx - panelW/2, y, panelW, panelH, 12);
    gfx.lineStyle(1, C.uiBorder, 0.8);
    gfx.strokeRoundedRect(cx - panelW/2, y, panelW, panelH, 12);

    stats.forEach((s, i) => {
      const ry = y + 12 + i * rowH;
      this.add.text(cx - panelW/2 + 18, ry, s.label, {
        fontFamily: '"Inter", sans-serif',
        fontSize: '13px',
        color: '#9088a0',
      });
      this.add.text(cx + panelW/2 - 18, ry, s.val, {
        fontFamily: '"Inter", sans-serif',
        fontSize: '13px',
        fontStyle: '600',
        color: '#f0e8d0',
      }).setOrigin(1, 0);

      if (i < stats.length - 1) {
        gfx.lineStyle(1, C.uiBorder, 0.3);
        gfx.lineBetween(cx - panelW/2 + 10, ry + rowH - 1, cx + panelW/2 - 10, ry + rowH - 1);
      }
    });
  }

  _makeButton(x, y, label, color, callback) {
    const w = 260, h = 52, r = 14;
    const bg = this.add.graphics();

    const drawBg = (hover) => {
      bg.clear();
      const c = hover ? Phaser.Display.Color.ValueToColor(color).brighten(15).color : color;
      bg.fillStyle(c, 1);
      bg.fillRoundedRect(x - w/2, y - h/2, w, h, r);
      bg.lineStyle(1.5, 0xffffff, 0.15);
      bg.strokeRoundedRect(x - w/2, y - h/2, w, h, r);
    };
    drawBg(false);

    const text = this.add.text(x, y, label, {
      fontFamily: '"Inter", sans-serif',
      fontSize: '18px',
      color: '#f0e8d0',
    }).setOrigin(0.5);

    const zone = this.add.zone(x, y, w, h).setInteractive({ useHandCursor: true });
    zone.on('pointerover',  () => { drawBg(true);  text.setScale(1.03); });
    zone.on('pointerout',   () => { drawBg(false); text.setScale(1); });
    zone.on('pointerdown',  callback);
  }

  _calcSunlight() {
    return Math.floor(this.seasons * 40 + this.depth * 2 + this.waterTotal * 0.1 + this.nitroTotal * 0.15);
  }
}
