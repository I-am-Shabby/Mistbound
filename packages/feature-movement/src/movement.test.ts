import { createDefaultGameConfig, type InputFrame } from '@open-indie/contracts';
import { GameSimulation, createSeededRandom } from '@open-indie/simulation';
import { describe, expect, it } from 'vitest';
import { createMovementFeature, MOVEMENT_FEATURE_ID, type MovementState } from './movement';

const idle: InputFrame = {
  moveX: 0,
  moveY: 0,
  dashPressed: false,
  restartPressed: false,
};

describe('feature-movement', () => {
  it('moves in the requested direction', () => {
    const config = createDefaultGameConfig();
    const simulation = new GameSimulation(config, [createMovementFeature()], {
      rng: createSeededRandom(1),
    });
    const startX = simulation.getState().player.x;

    simulation.step({ ...idle, moveX: 1 }, 0.1);

    expect(simulation.getState().player.x).toBeGreaterThan(startX);
    expect(simulation.getFeatureState<MovementState>(MOVEMENT_FEATURE_ID).intentX).toBe(1);
  });

  it('normalises diagonal input so it is not faster', () => {
    const config = createDefaultGameConfig();
    const straight = new GameSimulation(config, [createMovementFeature()], {
      rng: createSeededRandom(1),
    });
    const diagonal = new GameSimulation(config, [createMovementFeature()], {
      rng: createSeededRandom(1),
    });
    const straightStart = { ...straight.getState().player };
    const diagonalStart = { ...diagonal.getState().player };

    straight.step({ ...idle, moveX: 1 }, 0.1);
    diagonal.step({ ...idle, moveX: 1, moveY: 1 }, 0.1);

    const straightDistance = Math.hypot(
      straight.getState().player.x - straightStart.x,
      straight.getState().player.y - straightStart.y,
    );
    const diagonalDistance = Math.hypot(
      diagonal.getState().player.x - diagonalStart.x,
      diagonal.getState().player.y - diagonalStart.y,
    );

    expect(diagonalDistance).toBeCloseTo(straightDistance, 8);
  });

  it('clamps the player to the arena', () => {
    const config = createDefaultGameConfig();
    const simulation = new GameSimulation(config, [createMovementFeature()], {
      rng: createSeededRandom(1),
    });

    simulation.step({ ...idle, moveX: 1, moveY: -1 }, 100);

    const player = simulation.getState().player;
    expect(player.x).toBe(config.arena.width - config.arena.padding - player.radius);
    expect(player.y).toBe(config.arena.padding + player.radius);
  });

  it('resets input intent when the simulation restarts', () => {
    const simulation = new GameSimulation(createDefaultGameConfig(), [createMovementFeature()], {
      rng: createSeededRandom(1),
    });
    simulation.step({ ...idle, moveX: 1 }, 0.1);
    simulation.reset();

    expect(simulation.getFeatureState<MovementState>(MOVEMENT_FEATURE_ID).intentX).toBe(0);
  });
});
