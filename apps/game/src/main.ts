import Phaser from 'phaser';
import { createDefaultGameConfig } from '@open-indie/contracts';
import { GameSimulation, createSeededRandom } from '@open-indie/simulation';
import { createEnabledFeatures, readFeatureFlags } from './features';
import { Hud } from './hud';
import { InputController } from './input';
import { GameScene } from './scenes/GameScene';
import './styles.css';

function readSeed(search: string): number | undefined {
  const rawSeed = new URLSearchParams(search).get('seed');
  if (rawSeed === null || rawSeed.trim() === '') {
    return undefined;
  }
  const parsed = Number(rawSeed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

const config = createDefaultGameConfig();
const flags = readFeatureFlags(window.location.search, import.meta.env.VITE_ENABLE_DASH);
const seed = readSeed(window.location.search);
const simulation = new GameSimulation(
  config,
  createEnabledFeatures(flags),
  seed === undefined ? {} : { rng: createSeededRandom(seed) },
);

const controls = new InputController(window, document);
const hud = new Hud(simulation, document);
const scene = new GameScene(simulation, controls, () => hud.render());

const phaserConfig: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-canvas',
  width: config.arena.width,
  height: config.arena.height,
  backgroundColor: '#06131d',
  antialias: true,
  pixelArt: false,
  roundPixels: false,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: config.arena.width,
    height: config.arena.height,
  },
  render: {
    antialias: true,
    pixelArt: false,
    roundPixels: false,
    powerPreference: 'high-performance',
  },
  scene: [scene],
};

const game = new Phaser.Game(phaserConfig);

function dispose(): void {
  controls.dispose();
  hud.destroy();
  game.destroy(true);
}

window.addEventListener('beforeunload', dispose, { once: true });
import.meta.hot?.dispose(dispose);
