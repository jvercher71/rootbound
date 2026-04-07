export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    // No external assets — all art is drawn via Phaser Graphics
  }

  create() {
    this.scene.start('MainMenu');
  }
}
