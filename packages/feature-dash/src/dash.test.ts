import { createDefaultGameConfig, type InputFrame } from '@open-indie/contracts';
import { GameSimulation, createSeededRandom } from '@open-indie/simulation';
import { describe, expect, it } from 'vitest';
import { createDashFeature, DASH_FEATURE_ID, type DashState } from './dash';

const idle: InputFrame = {
  moveX: 0,
  moveY: 0,
  dashPressed: false,
  restartPressed: false,
};

describe('feature-dash', () => {
  it('performs a short burst and then returns to normal', () => {
    const config = createDefaultGameConfig();
    const simulation = new GameSimulation(config, [createDashFeature()], {
      rng: createSeededRandom(1),
    });
    const startX = simulation.getState().player.x;
    const step = config.fixedStep;

    simulation.step({ ...idle, moveX: 1, dashPressed: true }, step);
    const afterFirstStep = simulation.getState().player.x;
    simulation.step({ ...idle, moveX: 1 }, step * 20);
    const afterBurst = simulation.getState().player.x;

    expect(afterFirstStep - startX).toBeCloseTo(config.dash.speed * step, 6);
    expect(afterBurst - afterFirstStep).toBeCloseTo(
      config.dash.speed * (config.dash.durationSeconds - step),
      5,
    );
    expect(simulation.getFeatureState<DashState>(DASH_FEATURE_ID).burstRemaining).toBe(0);
  });

  it('ignores a second dash while cooling down', () => {
    const config = createDefaultGameConfig();
    const simulation = new GameSimulation(config, [createDashFeature()], {
      rng: createSeededRandom(1),
    });
    const step = config.fixedStep;

    simulation.step({ ...idle, moveX: 1, dashPressed: true }, step * 12);
    const positionAfterFirstDash = simulation.getState().player.x;
    simulation.step({ ...idle, moveX: 1, dashPressed: true }, step);
    const positionAfterBlockedDash = simulation.getState().player.x;

    expect(positionAfterBlockedDash).toBe(positionAfterFirstDash);
    expect(
      simulation.getFeatureState<DashState>(DASH_FEATURE_ID).cooldownRemaining,
    ).toBeGreaterThan(0);
  });

  it('allows another dash after the cooldown expires', () => {
    const config = createDefaultGameConfig();
    const simulation = new GameSimulation(config, [createDashFeature()], {
      rng: createSeededRandom(1),
    });

    simulation.step({ ...idle, dashPressed: true }, config.dash.cooldownSeconds + 0.2);
    const beforeSecondDash = simulation.getState().player.x;
    simulation.step({ ...idle, dashPressed: true }, config.fixedStep);

    expect(simulation.getState().player.x).toBeGreaterThan(beforeSecondDash);
  });
});
