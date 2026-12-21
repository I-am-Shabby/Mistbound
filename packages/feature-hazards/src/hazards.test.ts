import { createDefaultGameConfig, type InputFrame } from '@open-indie/contracts';
import { GameSimulation, createSeededRandom } from '@open-indie/simulation';
import { describe, expect, it } from 'vitest';
import { createHazardsFeature, HAZARDS_FEATURE_ID, type HazardsState } from './hazards';

const idle: InputFrame = {
  moveX: 0,
  moveY: 0,
  dashPressed: false,
  restartPressed: false,
};

describe('feature-hazards', () => {
  it('spawns hazards away from the player and inside the arena', () => {
    const config = createDefaultGameConfig();
    const simulation = new GameSimulation(config, [createHazardsFeature()], {
      rng: createSeededRandom(99),
    });
    const state = simulation.getState();

    expect(state.hazards).toHaveLength(config.hazards.count);
    for (const hazard of state.hazards) {
      expect(hazard.x).toBeGreaterThanOrEqual(config.arena.padding + hazard.radius);
      expect(hazard.x).toBeLessThanOrEqual(
        config.arena.width - config.arena.padding - hazard.radius,
      );
      expect(hazard.y).toBeGreaterThanOrEqual(config.arena.padding + hazard.radius);
      expect(hazard.y).toBeLessThanOrEqual(
        config.arena.height - config.arena.padding - hazard.radius,
      );
      expect(
        Math.hypot(hazard.x - state.player.x, hazard.y - state.player.y),
      ).toBeGreaterThanOrEqual(config.hazards.spawnClearance);
    }
  });

  it('damages once and respects invulnerability time', () => {
    const config = createDefaultGameConfig();
    const simulation = new GameSimulation(config, [createHazardsFeature()], {
      rng: createSeededRandom(1),
    });
    const state = simulation.getState();
    const hazard = state.hazards[0];
    expect(hazard).toBeDefined();
    if (!hazard) {
      return;
    }
    hazard.x = state.player.x;
    hazard.y = state.player.y;
    hazard.velocityX = 0;
    hazard.velocityY = 0;
    const hits: Array<{ health: number }> = [];
    simulation.events.on('hazard:hit', (payload) => hits.push(payload));

    simulation.step(idle);

    expect(simulation.getState().player.health).toBe(
      config.player.maxHealth - config.hazards.damage,
    );
    expect(simulation.getState().player.invulnerableRemaining).toBeCloseTo(
      config.player.invulnerabilitySeconds,
      8,
    );
    expect(hits).toHaveLength(1);

    simulation.step(idle);
    expect(simulation.getState().player.health).toBe(
      config.player.maxHealth - config.hazards.damage,
    );
    expect(hits).toHaveLength(1);

    simulation.step(idle, config.player.invulnerabilitySeconds + 0.01);
    expect(simulation.getState().player.health).toBe(
      config.player.maxHealth - config.hazards.damage * 2,
    );
    expect(hits).toHaveLength(2);
  });

  it('bounces at arena bounds and ends the game at zero health', () => {
    const config = createDefaultGameConfig();
    const simulation = new GameSimulation(config, [createHazardsFeature()], {
      rng: createSeededRandom(2),
    });
    const state = simulation.getState();
    const hazard = state.hazards[0];
    expect(hazard).toBeDefined();
    if (!hazard) {
      return;
    }

    hazard.x = config.arena.width - config.arena.padding - hazard.radius - 0.5;
    hazard.y = state.player.y;
    hazard.velocityX = config.hazards.speed;
    hazard.velocityY = 0;
    simulation.step(idle, 0.1);
    expect(hazard.x).toBe(config.arena.width - config.arena.padding - hazard.radius);
    expect(hazard.velocityX).toBeLessThan(0);

    state.player.health = hazardsDamage(config);
    hazard.x = state.player.x;
    hazard.y = state.player.y;
    hazard.velocityX = 0;
    hazard.velocityY = 0;
    state.player.invulnerableRemaining = 0;
    const outcomes: string[] = [];
    simulation.events.on('game:over', (payload) => outcomes.push(payload.result));
    simulation.step(idle);

    expect(simulation.getState().status).toBe('lost');
    expect(outcomes).toEqual(['lost']);
    expect(simulation.getFeatureState<HazardsState>(HAZARDS_FEATURE_ID).nextId).toBe(
      config.hazards.count + 1,
    );
  });
});

function hazardsDamage(config: ReturnType<typeof createDefaultGameConfig>): number {
  return config.hazards.damage;
}
