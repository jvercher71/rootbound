import Phaser from 'phaser';
import { BootScene }     from './scenes/BootScene.js';
import { MainMenuScene } from './scenes/MainMenuScene.js';
import { GameScene }     from './scenes/GameScene.js';
import { UIScene }       from './scenes/UIScene.js';
import { GameOverScene } from './scenes/GameOverScene.js';
import { UpgradeScene }  from './scenes/UpgradeScene.js';
import { GAME_W, GAME_H } from './constants.js';

const config = {
  type: Phaser.AUTO,
  width: GAME_W,
  height: GAME_H,
  backgroundColor: '#0d0a1a',
  parent: document.body,

  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },

  render: {
    antialias: true,
    pixelArt: false,
    roundPixels: false,
    transparent: false,
  },

  input: {
    activePointers: 2,
  },

  scene: [
    BootScene,
    MainMenuScene,
    GameScene,
    UIScene,
    GameOverScene,
    UpgradeScene,
  ],
};

const game = new Phaser.Game(config);

// Prevent context menu on long press (mobile)
window.addEventListener('contextmenu', e => e.preventDefault());
