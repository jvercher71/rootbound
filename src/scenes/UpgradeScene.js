import { GAME_W, GAME_H, SEEDS_DATA } from '../constants.js';
import { ProgressionSystem } from '../systems/ProgressionSystem.js';

/**
 * UpgradeScene — Seeds meta-progression shop.
 * Rendered primarily as an HTML overlay for native scrolling + button support.
 * Phaser is used only for the dark background and fade transitions.
 */
export class UpgradeScene extends Phaser.Scene {
  constructor() { super('Upgrade'); }

  init(data) {
    this._fromScene = data?.from ?? 'MainMenu';
  }

  create() {
    this._progression = new ProgressionSystem();
    this._overlay = null;

    // Dark Phaser background
    this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x050310, 1);

    this._buildHTML();
    this.cameras.main.fadeIn(300, 0, 0, 0);

    this.events.on('shutdown', this._cleanupHTML, this);
    this.events.on('destroy',  this._cleanupHTML, this);
  }

  _buildHTML() {
    const prog = this._progression;

    // ── Outer overlay ────────────────────────────────────────────────────────
    const overlay = document.createElement('div');
    overlay.id = 'upgrade-overlay';
    Object.assign(overlay.style, {
      position:    'fixed',
      inset:       '0',
      display:     'flex',
      flexDirection: 'column',
      alignItems:  'center',
      background:  'rgba(5, 3, 16, 0.97)',
      zIndex:      '30',
      fontFamily:  '"Inter", sans-serif',
      overflowY:   'auto',
      WebkitOverflowScrolling: 'touch',
    });

    // ── Header ───────────────────────────────────────────────────────────────
    const header = document.createElement('div');
    Object.assign(header.style, {
      position:    'sticky',
      top:         '0',
      width:       '100%',
      maxWidth:    '390px',
      background:  'rgba(5, 3, 16, 0.97)',
      borderBottom: '1px solid rgba(255,255,255,0.08)',
      padding:     '18px 20px 14px',
      boxSizing:   'border-box',
      zIndex:      '10',
      display:     'flex',
      alignItems:  'center',
      justifyContent: 'space-between',
    });

    const backBtn = document.createElement('button');
    backBtn.textContent = '← Back';
    Object.assign(backBtn.style, {
      background:   'transparent',
      border:       '1px solid rgba(255,255,255,0.15)',
      color:        '#9088a0',
      borderRadius: '8px',
      padding:      '6px 14px',
      fontSize:     '14px',
      cursor:       'pointer',
      fontFamily:   'inherit',
    });
    backBtn.addEventListener('click', () => this._goBack());

    const titleEl = document.createElement('div');
    Object.assign(titleEl.style, { color: '#f0e8d0', fontSize: '18px', fontWeight: '700' });
    titleEl.textContent = '🌱 Seeds';

    this._sunlightEl = document.createElement('div');
    Object.assign(this._sunlightEl.style, {
      color: '#f0c040',
      fontSize: '15px',
      fontWeight: '600',
    });
    this._updateSunlightDisplay();

    header.append(backBtn, titleEl, this._sunlightEl);

    // ── Card grid ────────────────────────────────────────────────────────────
    const grid = document.createElement('div');
    Object.assign(grid.style, {
      width:      '100%',
      maxWidth:   '390px',
      padding:    '12px 16px 100px',
      boxSizing:  'border-box',
      display:    'flex',
      flexDirection: 'column',
      gap:        '10px',
    });

    this._cardEls = {};
    for (const seed of SEEDS_DATA) {
      const card = this._buildCard(seed, prog);
      this._cardEls[seed.id] = card;
      grid.appendChild(card.el);
    }

    overlay.append(header, grid);
    document.body.appendChild(overlay);
    this._overlay = overlay;
  }

  _buildCard(seed, prog) {
    const level = prog.getSeedLevel(seed.id);
    const maxed = level >= 3;
    const nextCost = maxed ? null : seed.costs[level];
    const canAfford = !maxed && prog.sunlight >= nextCost;

    // ── Card container ───────────────────────────────────────────────────────
    const el = document.createElement('div');
    Object.assign(el.style, {
      background:   'rgba(255,255,255,0.04)',
      border:       `1px solid ${maxed ? 'rgba(240,192,64,0.3)' : 'rgba(255,255,255,0.08)'}`,
      borderRadius: '14px',
      padding:      '14px',
      display:      'flex',
      gap:          '14px',
      alignItems:   'flex-start',
    });

    // Icon
    const iconEl = document.createElement('div');
    Object.assign(iconEl.style, {
      fontSize:   '32px',
      lineHeight: '1',
      flexShrink: '0',
      marginTop:  '2px',
    });
    iconEl.textContent = seed.icon;

    // Info col
    const info = document.createElement('div');
    Object.assign(info.style, { flex: '1', minWidth: '0' });

    const nameEl = document.createElement('div');
    Object.assign(nameEl.style, {
      color: maxed ? '#f0c040' : '#f0e8d0',
      fontSize: '15px',
      fontWeight: '600',
      marginBottom: '3px',
    });
    nameEl.textContent = seed.name + (maxed ? ' ✓' : '');

    const descEl = document.createElement('div');
    Object.assign(descEl.style, { color: '#9088a0', fontSize: '12px', marginBottom: '8px' });
    descEl.textContent = seed.desc;

    // Level dots
    const dotsEl = document.createElement('div');
    Object.assign(dotsEl.style, { display: 'flex', gap: '6px', marginBottom: '10px' });
    for (let i = 0; i < 3; i++) {
      const dot = document.createElement('div');
      Object.assign(dot.style, {
        width:        '10px',
        height:       '10px',
        borderRadius: '50%',
        background:   i < level ? '#f0c040' : 'rgba(255,255,255,0.12)',
        border:       '1px solid rgba(255,255,255,0.2)',
      });
      dotsEl.appendChild(dot);
    }

    // Buy row
    const buyRow = document.createElement('div');
    Object.assign(buyRow.style, { display: 'flex', alignItems: 'center', gap: '10px' });

    const costEl = document.createElement('div');
    Object.assign(costEl.style, { color: '#f0c040', fontSize: '13px', fontWeight: '600' });
    costEl.textContent = maxed ? 'MAX LEVEL' : `☀️ ${nextCost}`;

    const buyBtn = document.createElement('button');
    buyBtn.textContent = maxed ? '✓ Maxed' : (canAfford ? 'Unlock' : 'Need more ☀️');
    Object.assign(buyBtn.style, {
      background:   canAfford ? '#3a6e40' : 'rgba(255,255,255,0.06)',
      color:        canAfford ? '#d0f0d8' : '#5a5070',
      border:       '1px solid rgba(255,255,255,0.1)',
      borderRadius: '8px',
      padding:      '5px 14px',
      fontSize:     '12px',
      fontWeight:   '600',
      cursor:       canAfford ? 'pointer' : 'default',
      fontFamily:   'inherit',
      transition:   'background 0.15s',
    });

    if (canAfford) {
      buyBtn.addEventListener('click', () => {
        const result = this._progression.buySeed(seed.id);
        if (result.ok) {
          this._updateSunlightDisplay();
          this._refreshCard(seed);
        }
      });
    }

    buyRow.append(costEl, buyBtn);
    info.append(nameEl, descEl, dotsEl, buyRow);
    el.append(iconEl, info);

    return { el, seed };
  }

  _refreshCard(seed) {
    const card = this._cardEls[seed.id];
    if (!card) return;
    const parent = card.el.parentElement;
    const newCard = this._buildCard(seed, this._progression);
    parent.replaceChild(newCard.el, card.el);
    this._cardEls[seed.id] = newCard;
  }

  _updateSunlightDisplay() {
    if (this._sunlightEl) {
      this._sunlightEl.textContent = `☀️ ${this._progression.sunlight}`;
    }
  }

  _goBack() {
    this.cameras.main.fadeOut(250, 0, 0, 0);
    this._cleanupHTML();
    this.time.delayedCall(260, () => {
      this.scene.stop('Upgrade');
      this.scene.start(this._fromScene);
    });
  }

  _cleanupHTML() {
    if (this._overlay) {
      this._overlay.remove();
      this._overlay = null;
    }
  }
}
