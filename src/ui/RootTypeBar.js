import { ROOT_TYPES } from '../constants.js';

/**
 * RootTypeBar — HTML overlay button strip at the bottom of the screen.
 * Lets the player cycle between Tap Root / Fibrous / Lateral root types.
 *
 * Uses the same HTML-overlay pattern as MainMenuScene to avoid Phaser's
 * scaled-canvas pointer-event issues.
 */
export class RootTypeBar {
  /**
   * @param {RootTypeSystem} rootTypeSystem
   * @param {SoundSystem}    sfx
   */
  constructor(rootTypeSystem, sfx) {
    this._rts     = rootTypeSystem;
    this._sfx     = sfx;
    this._els     = [];       // HTML button elements
    this._strip   = null;     // container div
    this._visible = true;
  }

  /** Insert the HTML strip into the DOM */
  mount() {
    const strip = document.createElement('div');
    strip.id = 'root-type-bar';
    Object.assign(strip.style, {
      position:        'fixed',
      bottom:          'env(safe-area-inset-bottom, 0px)',
      left:            '50%',
      transform:       'translateX(-50%)',
      width:           '390px',
      maxWidth:        '100vw',
      height:          '72px',
      background:      'rgba(5, 3, 16, 0.94)',
      borderTop:       '1px solid rgba(255,255,255,0.12)',
      display:         'flex',
      alignItems:      'center',
      justifyContent:  'center',
      gap:             '10px',
      zIndex:          '20',
      backdropFilter:  'blur(6px)',
      padding:         '0 16px',
      boxSizing:       'border-box',
    });

    const types = ['tap', 'fibrous', 'lateral'];
    for (const typeId of types) {
      const cfg = ROOT_TYPES[typeId];
      const btn = document.createElement('button');
      btn.dataset.typeId = typeId;

      Object.assign(btn.style, {
        flex:         '1',
        height:       '50px',
        borderRadius: '12px',
        border:       '2px solid rgba(255,255,255,0.10)',
        background:   typeId === this._rts.selected
          ? this._hexColor(cfg.color, 0.25)
          : 'rgba(255,255,255,0.04)',
        color:        typeId === this._rts.selected ? '#f0e8d0' : '#7a7090',
        fontFamily:   '"Inter", sans-serif',
        fontSize:     '11px',
        fontWeight:   '600',
        cursor:       'pointer',
        display:      'flex',
        flexDirection: 'column',
        alignItems:   'center',
        justifyContent: 'center',
        gap:          '2px',
        transition:   'all 0.15s',
        outline:      'none',
        userSelect:   'none',
        webkitUserSelect: 'none',
      });

      btn.innerHTML = `<span style="font-size:18px;line-height:1">${cfg.icon}</span><span>${cfg.label}</span>`;

      btn.addEventListener('click', () => {
        this._rts.select(typeId);
        if (this._sfx) this._sfx.rootGrow();
        this._refresh();
      });

      strip.appendChild(btn);
      this._els.push(btn);
    }

    document.body.appendChild(strip);
    this._strip = strip;
  }

  /** Remove from DOM */
  unmount() {
    if (this._strip) {
      this._strip.remove();
      this._strip = null;
      this._els = [];
    }
  }

  /** Refresh button styles to reflect current selection */
  _refresh() {
    const types = ['tap', 'fibrous', 'lateral'];
    this._els.forEach((btn, i) => {
      const typeId = types[i];
      const cfg    = ROOT_TYPES[typeId];
      const sel    = typeId === this._rts.selected;

      btn.style.background  = sel ? this._hexColor(cfg.color, 0.22) : 'rgba(255,255,255,0.04)';
      btn.style.borderColor = sel ? this._hexColor(cfg.color, 0.6)  : 'rgba(255,255,255,0.10)';
      btn.style.color       = sel ? '#f0e8d0' : '#7a7090';
      btn.style.transform   = sel ? 'scale(1.04)' : 'scale(1)';
    });
  }

  /** Convert a Phaser hex color int to a rgba() CSS string */
  _hexColor(hex, alpha = 1) {
    const r = (hex >> 16) & 0xff;
    const g = (hex >>  8) & 0xff;
    const b =  hex        & 0xff;
    return `rgba(${r},${g},${b},${alpha})`;
  }
}
