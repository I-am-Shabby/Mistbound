import {
  createDefaultGameConfig,
  type FeatureContext,
  type GameFeature,
  type InputFrame,
} from '@open-indie/contracts';
import { describe, expect, it } from 'vitest';
import { InMemoryEventBus } from './event-bus';
import { createSeededRandom } from './rng';
import { GameSimulation } from './simulation';

const idle: InputFrame = {
  moveX: 0,
  moveY: 0,
  dashPressed: false,
  restartPressed: false,
};

function createStubFeature(
  id: string,
  order: number,
  fixedUpdate: (context: FeatureContext, deltaSeconds: number) => void = () => undefined,
): GameFeature {
  return {
    id,
    displayName: id,
    order,
    initialize(context) {
      context.setSlice(id, { initialized: true });
    },
    onInput(context, input) {
      if (input.dashPressed) {
        context.setSlice(`${id}:dash`, true);
      }
    },
    fixedUpdate,
  };
}

describe('GameSimulation', () => {
  it('sorts features by order and rejects duplicate ids', () => {
    const calls: string[] = [];
    const simulation = new GameSimulation(
      createDefaultGameConfig(),
      [
        createStubFeature('late', 20, () => calls.push('late')),
        createStubFeature('early', 10, () => calls.push('early')),
      ],
      { rng: createSeededRandom(1) },
    );

    simulation.step(idle);

    expect(simulation.getFeatures().map((feature) => feature.id)).toEqual(['early', 'late']);
    expect(calls).toEqual(['early', 'late']);
    expect(
      () =>
        new GameSimulation(createDefaultGameConfig(), [
          createStubFeature('same', 10),
          createStubFeature('same', 20),
        ]),
    ).toThrow('Duplicate feature id: same');
  });

  it('clears feature slices and state on reset', () => {
    const config = createDefaultGameConfig();
    const simulation = new GameSimulation(
      config,
      [createStubFeature('stub', 10, (context) => context.addScore(100))],
      { rng: createSeededRandom(1) },
    );

    simulation.step({ ...idle, dashPressed: true });
    expect(simulation.getState().score).toBe(100);
    expect(simulation.getFeatureState<{ initialized: boolean }>('stub')).toEqual({
      initialized: true,
    });

    simulation.reset();

    expect(simulation.getState().score).toBe(0);
    expect(simulation.getState().elapsed).toBe(0);
    expect(simulation.getState().status).toBe('playing');
  });

  it('uses fixed steps and only forwards discrete input to the first step', () => {
    let steps = 0;
    const simulation = new GameSimulation(
      createDefaultGameConfig(),
      [createStubFeature('stub', 10, () => (steps += 1))],
      { rng: createSeededRandom(1) },
    );

    const stepped = simulation.advance(0.05, { ...idle, dashPressed: true });

    expect(stepped).toBe(true);
    expect(steps).toBe(3);
    expect(simulation.getFeatureState<boolean>('stub:dash')).toBe(true);
  });

  it('does not step when the accumulated frame time is too small', () => {
    const simulation = new GameSimulation(createDefaultGameConfig(), [], {
      rng: createSeededRandom(1),
    });

    expect(simulation.advance(0.005, idle)).toBe(false);
    expect(simulation.getState().elapsed).toBe(0);
  });

  it('emits game over exactly once when the target score is reached', () => {
    const config = createDefaultGameConfig();
    const simulation = new GameSimulation(
      config,
      [createStubFeature('score', 10, (context) => context.addScore(250))],
      { rng: createSeededRandom(1) },
    );
    const results: string[] = [];
    simulation.events.on('game:over', (payload) => results.push(payload.result));

    for (let index = 0; index < 10; index += 1) {
      simulation.step(idle);
    }

    expect(simulation.getState().status).toBe('won');
    expect(simulation.getState().score).toBe(config.targetScore);
    expect(results).toEqual(['won']);
  });

  it('applies damage through the controlled helper with invulnerability', () => {
    const config = createDefaultGameConfig();
    let contextReference: FeatureContext | undefined;
    const simulation = new GameSimulation(
      config,
      [
        createStubFeature('damage', 10, (context) => {
          contextReference = context;
        }),
      ],
      { rng: createSeededRandom(1) },
    );
    simulation.step(idle);
    expect(contextReference).toBeDefined();

    contextReference?.damagePlayer(1);
    expect(simulation.getState().player.health).toBe(config.player.maxHealth - 1);
    contextReference?.damagePlayer(1);
    expect(simulation.getState().player.health).toBe(config.player.maxHealth - 1);
  });

  it('supports subscribing and unsubscribing from events', () => {
    const events = new InMemoryEventBus();
    const values: number[] = [];
    const unsubscribe = events.on('game:reset', () => values.push(1));

    events.emit('game:reset', { reason: 'restart' });
    unsubscribe();
    events.emit('game:reset', { reason: 'restart' });

    expect(values).toEqual([1]);
  });
});
