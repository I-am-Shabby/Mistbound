import type { FeatureContext, GameFeature, InputFrame } from '@open-indie/contracts';

export const DASH_FEATURE_ID = 'dash';

export interface DashState {
  cooldownRemaining: number;
  burstRemaining: number;
  directionX: number;
  directionY: number;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}

function normaliseDirection(input: InputFrame, state: DashState): [number, number] {
  const length = Math.hypot(input.moveX, input.moveY);
  if (length === 0) {
    return [state.directionX, state.directionY];
  }
  return [input.moveX / length, input.moveY / length];
}

function moveDuringBurst(context: FeatureContext, state: DashState, deltaSeconds: number): void {
  if (state.burstRemaining <= 0) {
    return;
  }

  const activeSeconds = Math.min(deltaSeconds, state.burstRemaining);
  const { player } = context.state;
  const { arena } = context.config;
  const minimumX = arena.padding + player.radius;
  const maximumX = arena.width - arena.padding - player.radius;
  const minimumY = arena.padding + player.radius;
  const maximumY = arena.height - arena.padding - player.radius;
  const distance = context.config.dash.speed * activeSeconds;

  player.x = clamp(player.x + state.directionX * distance, minimumX, maximumX);
  player.y = clamp(player.y + state.directionY * distance, minimumY, maximumY);
  state.burstRemaining = Math.max(0, state.burstRemaining - activeSeconds);
}

export function createDashFeature(): GameFeature {
  return {
    id: DASH_FEATURE_ID,
    displayName: '短距冲刺',
    order: 20,

    initialize(context) {
      context.setSlice<DashState>(DASH_FEATURE_ID, {
        cooldownRemaining: 0,
        burstRemaining: 0,
        directionX: 1,
        directionY: 0,
      });
    },

    onInput(context, input) {
      if (!input.dashPressed) {
        return;
      }

      const state = context.getSlice<DashState>(DASH_FEATURE_ID);
      if (state.cooldownRemaining > 0 || state.burstRemaining > 0) {
        return;
      }

      const [directionX, directionY] = normaliseDirection(input, state);
      context.setSlice<DashState>(DASH_FEATURE_ID, {
        cooldownRemaining: context.config.dash.cooldownSeconds,
        burstRemaining: context.config.dash.durationSeconds,
        directionX,
        directionY,
      });
    },

    fixedUpdate(context, deltaSeconds) {
      const state = context.getSlice<DashState>(DASH_FEATURE_ID);

      if (state.cooldownRemaining > 0) {
        state.cooldownRemaining = Math.max(0, state.cooldownRemaining - deltaSeconds);
      }

      moveDuringBurst(context, state, deltaSeconds);
    },
  };
}
