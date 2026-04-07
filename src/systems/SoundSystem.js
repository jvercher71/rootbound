/**
 * SoundSystem — Web Audio API synthesized game sounds + Capacitor haptic feedback.
 *
 * Sounds: procedurally synthesized (no audio files).
 * Haptics: @capacitor/haptics — gracefully no-ops on web/simulator, fires on physical iPhone.
 *
 * Usage:
 *   const sfx = new SoundSystem();
 *   sfx.unlock();   // call on first user gesture
 *   sfx.rootGrow();
 */

// Dynamically import Capacitor Haptics (no-op if not available)
let _Haptics = null;
let _ImpactStyle = null;
let _NotificationType = null;

import('@capacitor/haptics').then(mod => {
  _Haptics         = mod.Haptics;
  _ImpactStyle     = mod.ImpactStyle;
  _NotificationType = mod.NotificationType;
}).catch(() => { /* running in browser — haptics unavailable, that's fine */ });

export class SoundSystem {
  constructor() {
    this._ctx    = null;
    this._master = null;
    this._muted  = localStorage.getItem('rootbound_muted') === 'true';
  }

  /** Must be called from a user gesture the first time to unlock AudioContext */
  unlock() {
    if (this._ctx) return;
    try {
      this._ctx = new (window.AudioContext || window.webkitAudioContext)();
      this._master = this._ctx.createGain();
      this._master.gain.value = this._muted ? 0 : 0.55;
      this._master.connect(this._ctx.destination);
    } catch (e) {
      console.warn('[SoundSystem] Web Audio not available:', e.message);
    }
  }

  /** Returns true if currently muted */
  get muted() { return this._muted; }

  /** Toggle mute, persist preference, return new muted state */
  toggleMute() {
    this._muted = !this._muted;
    localStorage.setItem('rootbound_muted', String(this._muted));
    if (this._master) {
      const t = this._ctx.currentTime;
      this._master.gain.setTargetAtTime(this._muted ? 0 : 0.55, t, 0.06);
    }
    return this._muted;
  }

  // ──────────────────────────────── Internal helpers ────────────────────────

  _resume() {
    if (!this._ctx) return null;
    if (this._ctx.state === 'suspended') this._ctx.resume();
    return this._ctx;
  }

  /**
   * Single oscillator shot with envelope
   * @param {OscillatorType} type - 'sine'|'sawtooth'|'square'|'triangle'
   * @param {number} freq       - frequency in Hz
   * @param {number} when       - AudioContext time to start
   * @param {number} duration   - total duration in seconds
   * @param {number} gain       - peak gain
   * @param {number} [endGain]  - final gain (default approaches 0)
   */
  _osc(type, freq, when, duration, gain = 0.25, endGain = 0.001) {
    const ctx = this._resume();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);

    env.gain.setValueAtTime(0.001, when);
    env.gain.linearRampToValueAtTime(gain, when + 0.006);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0001, endGain), when + duration);

    osc.connect(env);
    env.connect(this._master);
    osc.start(when);
    osc.stop(when + duration + 0.02);
  }

  /**
   * Frequency-gliding oscillator
   */
  _oscSlide(type, freqStart, freqEnd, when, duration, gain = 0.2) {
    const ctx = this._resume();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, when);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, when + duration);

    env.gain.setValueAtTime(0.001, when);
    env.gain.linearRampToValueAtTime(gain, when + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    osc.connect(env);
    env.connect(this._master);
    osc.start(when);
    osc.stop(when + duration + 0.02);
  }

  /**
   * Filtered white-noise burst
   */
  _noise(when, duration, gain = 0.2, hipass = 200, lopass = 4000) {
    const ctx = this._resume();
    if (!ctx) return;

    const len    = Math.ceil(ctx.sampleRate * duration);
    const buf    = ctx.createBuffer(1, len, ctx.sampleRate);
    const data   = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = hipass;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = lopass;

    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, when);
    env.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    src.connect(hp);
    hp.connect(lp);
    lp.connect(env);
    env.connect(this._master);
    src.start(when);
    src.stop(when + duration + 0.02);
  }

  // ──────────────────────────────── Game sounds ─────────────────────────────

  /**
   * Fire a haptic pattern. Silently swallows errors on web/simulator.
   * @param {'light'|'medium'|'heavy'|'success'|'warning'|'error'} style
   * @param {number} [delayMs] optional ms delay before firing
   */
  _haptic(style, delayMs = 0) {
    if (!_Haptics) return;
    const fire = () => {
      try {
        if (style === 'success' || style === 'warning' || style === 'error') {
          const type = style === 'success' ? _NotificationType.Success
                     : style === 'warning' ? _NotificationType.Warning
                     : _NotificationType.Error;
          _Haptics.notification({ type }).catch(() => {});
        } else {
          const s = style === 'medium' ? _ImpactStyle.Medium
                  : style === 'heavy'  ? _ImpactStyle.Heavy
                  : _ImpactStyle.Light;
          _Haptics.impact({ style: s }).catch(() => {});
        }
      } catch (_) { /* ignore on web */ }
    };
    delayMs > 0 ? setTimeout(fire, delayMs) : fire();
  }

  /** Root growth — organic earthy crunch + light tap */
  rootGrow() {
    const ctx = this._resume();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._noise(t, 0.11, 0.18, 80, 700);
    this._osc('sine', 105, t, 0.12, 0.07);
    this._oscSlide('triangle', 95, 60, t, 0.14, 0.05);
    this._haptic('light');
  }

  /**
   * Resource collected — bright chime, pitch by type + selection tap
   * @param {'water'|'nitrogen'|'phosphorus'} type
   */
  resourceCollect(type) {
    const ctx = this._resume();
    if (!ctx) return;
    const t = ctx.currentTime;
    const freqs = {
      water:      [523, 784],
      nitrogen:   [659, 880],
      phosphorus: [740, 988],
    };
    const [f1, f2] = freqs[type] ?? [523, 784];
    this._osc('sine', f1, t,        0.18, 0.22);
    this._osc('sine', f2, t + 0.09, 0.16, 0.16);
    this._osc('triangle', f1 * 2, t, 0.08, 0.05);
    this._haptic('light');
  }

  /** Grub stomped — satisfying squish + medium thud */
  grubStomp() {
    const ctx = this._resume();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._noise(t, 0.09, 0.28, 40, 280);
    this._oscSlide('triangle', 180, 60, t, 0.10, 0.18);
    this._osc('sine', 90, t + 0.02, 0.08, 0.12);
    this._haptic('medium');
  }

  /** Grub reaches root — alarming buzz + heavy impact */
  grubAttack() {
    const ctx = this._resume();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._osc('sawtooth', 110, t,        0.28, 0.22);
    this._osc('sawtooth', 165, t + 0.06, 0.22, 0.14);
    this._noise(t, 0.08, 0.12, 300, 1200);
    this._haptic('heavy');
  }

  /**
   * Season changes — warmly arpeggiated chord + success notification
   * @param {number} seasonIndex 0=Spring, 1=Summer, 2=Autumn, 3=Winter
   */
  seasonChange(seasonIndex) {
    const ctx = this._resume();
    if (!ctx) return;
    const t = ctx.currentTime;
    const roots = [392, 261, 349, 293];
    const root  = roots[seasonIndex % 4];
    const third = root * 1.26;
    const fifth = root * 1.498;
    const oct   = root * 2;

    this._osc('sine', root,  t + 0.00, 0.70, 0.22);
    this._osc('sine', third, t + 0.10, 0.60, 0.18);
    this._osc('sine', fifth, t + 0.20, 0.60, 0.16);
    this._osc('sine', oct,   t + 0.32, 0.70, 0.14);
    this._osc('triangle', root * 0.5, t, 0.55, 0.08);
    this._haptic('success');
  }

  /** Frost spreads to new root node — icy tinkle + light tap */
  frostSpread() {
    const ctx = this._resume();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._osc('sine', 2600, t,        0.06, 0.08, 0.001);
    this._osc('sine', 3400, t + 0.04, 0.05, 0.06, 0.001);
    this._osc('triangle', 1800, t + 0.01, 0.05, 0.04);
    this._haptic('light');
  }

  /** Root thawed — warm whoosh up + medium release */
  frostThaw() {
    const ctx = this._resume();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._oscSlide('sine', 400, 900, t, 0.22, 0.18);
    this._noise(t, 0.14, 0.08, 600, 3000);
    this._haptic('medium');
  }

  /** Low water warning — gentle drip pulse */
  waterLow() {
    const ctx = this._resume();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._oscSlide('sine', 880, 660, t, 0.06, 0.12);
    // No haptic for warning beep — would be intrusive at repeat intervals
  }

  /** Plant died — descending minor chord + error notification */
  gameOver() {
    const ctx = this._resume();
    if (!ctx) return;
    const t = ctx.currentTime;
    [440, 330, 261, 220].forEach((freq, i) => {
      this._osc('sine', freq, t + i * 0.32, 0.55, 0.20);
      this._osc('triangle', freq * 0.5, t + i * 0.32, 0.50, 0.06);
    });
    this._haptic('error');
  }

  /** All seasons survived — ascending C major fanfare + triple success pulse */
  victory() {
    const ctx = this._resume();
    if (!ctx) return;
    const t = ctx.currentTime;
    [261, 330, 392, 523].forEach((freq, i) => {
      this._osc('sine', freq, t + i * 0.18, 0.80 - i * 0.04, 0.22);
    });
    this._osc('sine',     523, t + 0.54, 1.20, 0.20);
    this._osc('triangle', 784, t + 0.60, 0.90, 0.10);
    // Triple success pulse — 0ms, 300ms, 600ms delay
    this._haptic('success');
    this._haptic('success', 300);
    this._haptic('success', 600);
  }

  /** Root pruned — dry snap + light tap */
  rootPrune() {
    const ctx = this._resume();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._noise(t, 0.07, 0.16, 500, 2500);
    this._oscSlide('square', 200, 80, t, 0.06, 0.06);
    this._haptic('light');
  }
}
