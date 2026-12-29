import PlayScene from './PlayScene.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: 600,
  height: 800,
  backgroundColor: '#0d0d14',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [PlayScene],
};

new Phaser.Game(config);
