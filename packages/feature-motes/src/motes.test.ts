import { createDefaultGameConfig, type InputFrame } from '@open-indie/contracts';
import { GameSimulation, createSeededRandom } from '@open-indie/simulation';
import { describe, expect, it } from 'vitest';
import { createMotesFeature, MOTES_FEATURE_ID, type MotesState } from './motes';

const idle: InputFrame = {
  moveX: 0,
  moveY: 0,
  dashPressed: false,
  restartPressed: false,
};

describe('feature-motes', () => {
  it('creates motes inside the arena and resets private state', () => {
    const config = createDefaultGameConfig();
    const simulation = new GameSimulation(config, [createMotesFeature()], {
      rng: createSeededRandom(42),
    });

    const firstRun = simulation.getState().motes.map((mote) => ({ ...mote }));
    expect(firstRun).toHaveLength(config.motes.count);
    for (const mote of firstRun) {
      expect(mote.x).toBeGreaterThanOrEqual(config.arena.padding + mote.radius);
      expect(mote.x).toBeLessThanOrEqual(config.arena.width - config.arena.padding - mote.radius);
      expect(mote.y).toBeGreaterThanOrEqual(config.arena.padding + mote.radius);
      expect(mote.y).toBeLessThanOrEqual(config.arena.height - config.arena.padding - mote.radius);
    }

    simulation.reset();
    expect(simulation.getState().motes[0]?.id).toBe('mote-1');
    expect(simulation.getFeatureState<MotesState>(MOTES_FEATURE_ID).nextId).toBe(
      config.motes.count + 1,
    );
  });

  it('scores a collected mote, emits an event and respawns it', () => {
    const config = createDefaultGameConfig();
    const simulation = new GameSimulation(config, [createMotesFeature()], {
      rng: createSeededRandom(7),
    });
    const collected: Array<{ moteId: string; score: number }> = [];
    simulation.events.on('mote:collected', (payload) => collected.push(payload));

    const state = simulation.getState();
    const target = state.motes[0];
    expect(target).toBeDefined();
    if (!target) {
      return;
    }
    target.x = state.player.x;
    target.y = state.player.y;
    const oldId = target.id;

    simulation.step(idle);

    expect(simulation.getState().score).toBe(config.motes.value);
    expect(collected).toHaveLength(1);
    expect(collected[0]?.moteId).toBe(oldId);
    expect(collected[0]?.score).toBe(config.motes.value);
    expect(simulation.getState().motes[0]?.id).not.toBe(oldId);
  });

  it('is deterministic with the same RNG seed', () => {
    const config = createDefaultGameConfig();
    const left = new GameSimulation(config, [createMotesFeature()], {
      rng: createSeededRandom(1234),
    });
    const right = new GameSimulation(config, [createMotesFeature()], {
      rng: createSeededRandom(1234),
    });

    expect(left.getState().motes).toEqual(right.getState().motes);
  });
});
