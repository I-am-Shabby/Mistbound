import Phaser from 'phaser';
import type { GameSimulation } from '@open-indie/simulation';
import type { InputController } from '../input';

const COLORS = {
  background: 0x06131d,
  backgroundGlowA: 0x0d3442,
  backgroundGlowB: 0x243d37,
  grid: 0x1a3a48,
  border: 0x3a7985,
  borderBright: 0x83f5df,
  mote: 0x45f5d2,
  moteCore: 0xd9fff7,
  hazard: 0xff7168,
  hazardCore: 0xffd5c9,
  player: 0x83f5df,
  playerCore: 0x05232b,
  white: 0xeafffb,
} as const;

interface Pulse {
  x: number;
  y: number;
  color: number;
  age: number;
  duration: number;
  startRadius: number;
  endRadius: number;
}

interface TrailPoint {
  x: number;
  y: number;
}

export class GameScene extends Phaser.Scene {
  private graphics!: Phaser.GameObjects.Graphics;
  private readonly pulses: Pulse[] = [];
  private readonly trail: TrailPoint[] = [];
  private readonly unsubscribe: Array<() => void> = [];
  private lastElapsed = 0;

  constructor(
    private readonly simulation: GameSimulation,
    private readonly controls: InputController,
    private readonly onFrame: () => void,
  ) {
    super({ key: 'game' });
  }

  create(): void {
    this.graphics = this.add.graphics();
    this.cameras.main.setBackgroundColor(COLORS.background);

    this.unsubscribe.push(
      this.simulation.events.on('mote:collected', (payload) => {
        this.pulses.push({
          x: payload.x,
          y: payload.y,
          color: COLORS.mote,
          age: 0,
          duration: 0.42,
          startRadius: 10,
          endRadius: 62,
        });
      }),
      this.simulation.events.on('hazard:hit', (payload) => {
        this.pulses.push({
          x: payload.x,
          y: payload.y,
          color: COLORS.hazard,
          age: 0,
          duration: 0.5,
          startRadius: 18,
          endRadius: 86,
        });
      }),
    );

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const stop of this.unsubscribe) {
        stop();
      }
      this.unsubscribe.length = 0;
    });
  }

  override update(_time: number, delta: number): void {
    const deltaSeconds = delta / 1000;
    this.expirePulses(deltaSeconds);

    if (this.controls.consumeRestart()) {
      this.simulation.reset();
      this.trail.length = 0;
      this.pulses.length = 0;
      this.lastElapsed = 0;
    }

    const axes = this.controls.axes();
    const dashPressed = this.controls.consumeDash();
    const stepped = this.simulation.advance(deltaSeconds, {
      moveX: axes.moveX,
      moveY: axes.moveY,
      dashPressed,
      restartPressed: false,
    });

    if (dashPressed && !stepped && this.simulation.getState().status === 'playing') {
      this.controls.requeueDash();
    }

    this.updateTrail();
    this.drawWorld();
    this.onFrame();
  }

  private expirePulses(deltaSeconds: number): void {
    for (let index = this.pulses.length - 1; index >= 0; index -= 1) {
      const pulse = this.pulses[index];
      if (!pulse) {
        continue;
      }
      pulse.age += deltaSeconds;
      if (pulse.age >= pulse.duration) {
        this.pulses.splice(index, 1);
      }
    }
  }

  private updateTrail(): void {
    const state = this.simulation.getState();
    if (state.elapsed + 0.0001 < this.lastElapsed || state.status === 'playing') {
      if (state.elapsed + 0.0001 < this.lastElapsed) {
        this.trail.length = 0;
      }
    }
    this.lastElapsed = state.elapsed;

    const player = state.player;
    const last = this.trail[0];
    if (!last || Math.hypot(last.x - player.x, last.y - player.y) >= 4) {
      this.trail.unshift({ x: player.x, y: player.y });
      this.trail.length = Math.min(this.trail.length, 11);
    }
  }

  private drawWorld(): void {
    const graphics = this.graphics;
    const state = this.simulation.getState();
    const { arena } = this.simulation.config;
    graphics.clear();

    graphics.fillStyle(COLORS.background, 1);
    graphics.fillRect(0, 0, arena.width, arena.height);

    graphics.fillStyle(COLORS.backgroundGlowA, 0.58);
    graphics.fillCircle(arena.width * 0.8, arena.height * 0.18, 245);
    graphics.fillStyle(COLORS.backgroundGlowB, 0.34);
    graphics.fillCircle(arena.width * 0.12, arena.height * 0.88, 210);

    graphics.lineStyle(1, COLORS.grid, 0.42);
    const gridSize = 48;
    for (let x = gridSize; x < arena.width; x += gridSize) {
      graphics.lineBetween(x, 0, x, arena.height);
    }
    for (let y = gridSize; y < arena.height; y += gridSize) {
      graphics.lineBetween(0, y, arena.width, y);
    }

    const frameInset = arena.padding - 8;
    graphics.lineStyle(2, COLORS.border, 0.72);
    graphics.strokeRoundedRect(
      frameInset,
      frameInset,
      arena.width - frameInset * 2,
      arena.height - frameInset * 2,
      24,
    );
    graphics.lineStyle(1, COLORS.borderBright, 0.14);
    graphics.strokeRoundedRect(
      frameInset + 8,
      frameInset + 8,
      arena.width - (frameInset + 8) * 2,
      arena.height - (frameInset + 8) * 2,
      18,
    );

    this.drawTrail(graphics);
    this.drawMotes(graphics);
    this.drawHazards(graphics, state.elapsed);
    this.drawPlayer(
      graphics,
      state.player.x,
      state.player.y,
      state.player.radius,
      state.player.invulnerableRemaining > 0,
    );
    this.drawPulses(graphics);
  }

  private drawTrail(graphics: Phaser.GameObjects.Graphics): void {
    const radius = this.simulation.getState().player.radius;

    for (let index = this.trail.length - 1; index >= 0; index -= 1) {
      const point = this.trail[index];
      if (!point) {
        continue;
      }
      const strength = 1 - index / Math.max(1, this.trail.length);
      graphics.fillStyle(COLORS.player, 0.025 + strength * 0.08);
      graphics.fillCircle(point.x, point.y, radius * (0.35 + strength * 0.32));
    }
  }

  private drawMotes(graphics: Phaser.GameObjects.Graphics): void {
    for (const mote of this.simulation.getState().motes) {
      graphics.fillStyle(COLORS.mote, 0.12);
      graphics.fillCircle(mote.x, mote.y, mote.radius * 3.4);
      graphics.fillStyle(COLORS.mote, 0.28);
      graphics.fillCircle(mote.x, mote.y, mote.radius * 1.9);
      graphics.fillStyle(COLORS.moteCore, 1);
      graphics.fillCircle(mote.x, mote.y, mote.radius * 0.72);

      graphics.lineStyle(1, COLORS.moteCore, 0.78);
      graphics.lineBetween(mote.x - mote.radius * 1.7, mote.y, mote.x + mote.radius * 1.7, mote.y);
      graphics.lineBetween(mote.x, mote.y - mote.radius * 1.7, mote.x, mote.y + mote.radius * 1.7);
    }
  }

  private drawHazards(graphics: Phaser.GameObjects.Graphics, elapsed: number): void {
    const hazards = this.simulation.getState().hazards;

    hazards.forEach((hazard, index) => {
      const pulse = 1 + Math.sin(elapsed * 5.2 + index * 1.7) * 0.075;
      const radius = hazard.radius * pulse;

      graphics.fillStyle(COLORS.hazard, 0.16);
      graphics.fillCircle(hazard.x, hazard.y, radius * 2.1);
      graphics.fillStyle(COLORS.hazard, 0.92);
      graphics.beginPath();
      graphics.moveTo(hazard.x, hazard.y - radius);
      graphics.lineTo(hazard.x + radius, hazard.y);
      graphics.lineTo(hazard.x, hazard.y + radius);
      graphics.lineTo(hazard.x - radius, hazard.y);
      graphics.closePath();
      graphics.fillPath();

      graphics.lineStyle(1.5, COLORS.white, 0.5);
      graphics.strokePath();

      graphics.fillStyle(COLORS.hazardCore, 1);
      graphics.fillCircle(hazard.x, hazard.y, radius * 0.24);
    });
  }

  private drawPlayer(
    graphics: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    radius: number,
    invulnerable: boolean,
  ): void {
    const blink = invulnerable && Math.floor(this.simulation.getState().elapsed * 20) % 2 === 0;
    const alpha = blink ? 0.42 : 1;

    graphics.fillStyle(COLORS.player, 0.15 * alpha);
    graphics.fillCircle(x, y, radius * 2.15);
    graphics.fillStyle(COLORS.player, 0.95 * alpha);
    graphics.fillCircle(x, y, radius);
    graphics.fillStyle(COLORS.playerCore, 0.95);
    graphics.fillCircle(x, y, radius * 0.54);
    graphics.lineStyle(2, COLORS.white, 0.82 * alpha);
    graphics.strokeCircle(x, y, radius * 0.76);
  }

  private drawPulses(graphics: Phaser.GameObjects.Graphics): void {
    for (const pulse of this.pulses) {
      const progress = Math.min(1, pulse.age / pulse.duration);
      const eased = 1 - (1 - progress) * (1 - progress);
      const radius = pulse.startRadius + (pulse.endRadius - pulse.startRadius) * eased;
      graphics.lineStyle(3 - progress * 2, pulse.color, (1 - progress) * 0.82);
      graphics.strokeCircle(pulse.x, pulse.y, radius);
    }
  }
}
