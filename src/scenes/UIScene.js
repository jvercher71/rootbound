import { GAME_W, GAME_H, C, RES, MAX_HEALTH, SEASONS } from '../constants.js';

const BAR_W = 88;
const BAR_H = 11;
const BAR_PAD = 4;
const COL_W = 118; // width per resource column

/**
 * UIScene — runs in parallel with GameScene as an overlay HUD.
 */
export class UIScene extends Phaser.Scene {
  constructor() { super({ key: 'UI', active: false }); }

  create() {
    this.gameScene = this.scene.get('Game');
    this._dirty = true;

    // Create a semi-transparent top bar panel
    const panelH = 82;
    this.panelBg = this.add.graphics();
    this.panelBg.fillStyle(C.uiBg, 0.92);
    this.panelBg.fillRect(0, 0, GAME_W, panelH);
    this.panelBg.lineStyle(1, C.uiBorder, 0.5);
    this.panelBg.lineBetween(0, panelH, GAME_W, panelH);

    // ── Resource bars (3 columns across full width) ───────────────────────
    this.barGraphics = this.add.graphics();

    const resKeys = ['water', 'nitrogen', 'phosphorus'];
    const shortLabels = { water: 'Water', nitrogen: 'Nitro', phosphorus: 'Phos' };
    const ICON_W = 18;
    const VAL_W = 24;

    this.barLabels = {};
    this.barValues = {};

    resKeys.forEach((key, i) => {
      const colX = 6 + i * COL_W;
      const cfg = RES[key];

      // Icon
      this.add.text(colX, 6, cfg.icon, {
        fontFamily: '"Inter", sans-serif',
        fontSize: '13px',
      }).setOrigin(0, 0);

      // Label
      this.barLabels[key] = this.add.text(colX + ICON_W, 7, shortLabels[key], {
        fontFamily: '"Inter", sans-serif',
        fontSize: '10px',
        color: '#9088a0',
      });

      // Value (right-aligned in column)
      this.barValues[key] = this.add.text(colX + COL_W - 4, 7, '', {
        fontFamily: '"Inter", sans-serif',
        fontSize: '10px',
        color: '#f0e8d0',
      }).setOrigin(1, 0);
    });

    // Health row
    this.healthGfx = this.add.graphics();
    this.healthLabel = this.add.text(6, 36, '❤ HP', {
      fontFamily: '"Inter", sans-serif',
      fontSize: '10px',
      color: '#9088a0',
    });
    this.healthValue = this.add.text(6 + 26, 36, '', {
      fontFamily: '"Inter", sans-serif',
      fontSize: '10px',
      color: '#f0e8d0',
    });

    // ── Season display ─────────────────────────────────────────────────────
    this.seasonBg = this.add.graphics();
    this.seasonText = this.add.text(GAME_W - 12, 8, '', {
      fontFamily: '"Inter", sans-serif',
      fontSize: '12px',
      fontStyle: '600',
      color: '#f0e8d0',
    }).setOrigin(1, 0);

    this.seasonTimer = this.add.text(GAME_W - 12, 26, '', {
      fontFamily: '"Inter", sans-serif',
      fontSize: '11px',
      color: '#9088a0',
    }).setOrigin(1, 0);

    this.seasonProgress = this.add.graphics();

    // Depth display
    this.depthText = this.add.text(GAME_W / 2, 8, '', {
      fontFamily: '"Inter Mono", monospace',
      fontSize: '12px',
      color: '#c8a96e',
    }).setOrigin(0.5, 0);

    // ── Season transition overlay (hidden by default) ──────────────────────
    this.transitionOverlay = this.add.graphics();
    this.transitionOverlay.setAlpha(0);
    this.transitionText = this.add.text(GAME_W / 2, GAME_H / 2 - 30, '', {
      fontFamily: '"Playfair Display", serif',
      fontSize: '42px',
      fontStyle: 'bold',
      color: '#f0e8d0',
      stroke: '#000000',
      strokeThickness: 4,
    }).setOrigin(0.5).setAlpha(0);
    this.transitionSub = this.add.text(GAME_W / 2, GAME_H / 2 + 20, '', {
      fontFamily: '"Inter", sans-serif',
      fontSize: '16px',
      color: '#c0b8d0',
    }).setOrigin(0.5).setAlpha(0);

    // Listen for season change from GameScene
    this.events.on('seasonChanged', this._doTransition, this);

    // nitrogen tap hint
    this.growHintText = this.add.text(GAME_W / 2, panelH + 10, '', {
      fontFamily: '"Inter", sans-serif',
      fontSize: '12px',
      color: '#c8a96e',
      alpha: 0,
    }).setOrigin(0.5, 0);

    // ── Mute toggle (HTML overlay) ──────────────────────────────────────────
    this._muteBtn = document.createElement('button');
    const gs = this.scene.get('Game');
    const isMuted = gs?.sfx?.muted ?? false;
    this._muteBtn.textContent = isMuted ? '🔇' : '🔊';
    Object.assign(this._muteBtn.style, {
      position:     'fixed',
      top:          'max(10px, env(safe-area-inset-top))',
      right:        'max(10px, env(safe-area-inset-right))',
      background:   'rgba(5, 3, 16, 0.7)',
      border:       '1px solid rgba(255,255,255,0.15)',
      borderRadius: '8px',
      color:        '#f0e8d0',
      fontSize:     '18px',
      padding:      '4px 8px',
      cursor:       'pointer',
      zIndex:       '25',
      lineHeight:   '1.4',
    });
    this._muteBtn.addEventListener('click', () => {
      const g = this.scene.get('Game');
      if (!g?.sfx) return;
      const nowMuted = g.sfx.toggleMute();
      this._muteBtn.textContent = nowMuted ? '🔇' : '🔊';
    });
    document.body.appendChild(this._muteBtn);

    this.events.on('shutdown', () => this._muteBtn?.remove(), this);
    this.events.on('destroy',  () => this._muteBtn?.remove(), this);
  }


  showGrowHint(msg) {
    this.growHintText.setText(msg);
    this.tweens.add({
      targets: this.growHintText,
      alpha: 1,
      y: 105,
      duration: 200,
      onComplete: () => {
        this.time.delayedCall(1400, () => {
          this.tweens.add({ targets: this.growHintText, alpha: 0, duration: 300 });
        });
      }
    });
    this.growHintText.y = 100;
  }

  update() {
    const gs = this.gameScene;
    if (!gs || !gs.resources) return;

    const res = gs.resources;
    const season = gs.seasons?.getSeason();

    // ── Draw resource bars ─────────────────────────────────────────────────
    const g = this.barGraphics;
    g.clear();

    const resKeys = ['water', 'nitrogen', 'phosphorus'];

    resKeys.forEach((key, i) => {
      const colX = 6 + i * COL_W;
      const barX = colX + 18;  // after icon
      const barY = 20;          // below label
      const ratio = res.ratio(key);
      const cfg = RES[key];

      // Track bg
      g.fillStyle(0x1a1530, 1);
      g.fillRoundedRect(barX, barY, BAR_W, BAR_H, 4);

      // Fill
      const fillW = Math.max(0, BAR_W * ratio);
      if (fillW > 0) {
        const col = ratio < 0.25 ? 0xe74c3c : cfg.color;
        g.fillStyle(col, 1);
        g.fillRoundedRect(barX, barY, fillW, BAR_H, 4);
        // Shine
        g.fillStyle(0xffffff, 0.1);
        g.fillRoundedRect(barX, barY, fillW, BAR_H * 0.45, 4);
      }

      // Border
      g.lineStyle(1, 0xffffff, 0.08);
      g.strokeRoundedRect(barX, barY, BAR_W, BAR_H, 4);

      this.barValues[key].setText(Math.floor(res[key]).toString());
    });

    // ── Health bar ─────────────────────────────────────────────────────────
    const hg = this.healthGfx;
    hg.clear();
    const hbarX = 6 + 26, hbarY = 48, hbarW = GAME_W - 12 - 26 - 80;
    const hr = res.healthRatio();
    hg.fillStyle(0x1a1530, 1);
    hg.fillRoundedRect(hbarX, hbarY, hbarW, BAR_H, 4);
    if (hr > 0) {
      const hcol = hr < 0.3 ? 0xff3333 : hr < 0.6 ? 0xff8c42 : C.health;
      hg.fillStyle(hcol, 1);
      hg.fillRoundedRect(hbarX, hbarY, hbarW * hr, BAR_H, 4);
      hg.fillStyle(0xffffff, 0.1);
      hg.fillRoundedRect(hbarX, hbarY, hbarW * hr, BAR_H * 0.45, 4);
    }
    hg.lineStyle(1, 0xffffff, 0.08);
    hg.strokeRoundedRect(hbarX, hbarY, hbarW, BAR_H, 4);

    this.healthValue.setText(`${Math.ceil(res.health)} / ${MAX_HEALTH}`);
    this.healthValue.setX(hbarX + hbarW + 4);

    // ── Season display ─────────────────────────────────────────────────────
    if (season) {
      this.seasonText.setText(`${season.emoji} ${season.name}`);
      this.seasonText.setColor(`#${season.color.toString(16).padStart(6, '0')}`);
      this.seasonTimer.setText(`${gs.seasons.remainingSeconds()}s`);
    }

    // Depth
    const depth = gs.roots ? gs.roots.deepestRow : 0;
    this.depthText.setText(`↓ ${depth * 32}cm`);

  }

  _doTransition(season) {
    const ov = this.transitionOverlay;
    const txt = this.transitionText;
    const sub = this.transitionSub;

    txt.setText(`${season.emoji} ${season.name}`);
    sub.setText('A new season begins…');

    const col = season.color;
    ov.clear();
    ov.fillStyle(col, 0.3);
    ov.fillRect(0, 0, GAME_W, GAME_H);

    this.tweens.add({ targets: [ov, txt, sub], alpha: 1, duration: 400,
      onComplete: () => {
        this.tweens.add({ targets: [ov, txt, sub], alpha: 0, duration: 600, delay: 1200 });
      }
    });
  }
}
