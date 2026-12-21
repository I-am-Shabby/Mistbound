import type { FeatureContext, GameFeature, InputFrame } from '@open-indie/contracts';

export const MOVEMENT_FEATURE_ID = 'movement';

export interface MovementState {
  intentX: number;
  intentY: number;
}

function normaliseInput(input: InputFrame): [number, number] {
  const length = Math.hypot(input.moveX, input.moveY);
  if (length <= 1 || length === 0) {
    return [input.moveX, input.moveY];
  }
  return [input.moveX / length, input.moveY / length];
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}

function movePlayer(context: FeatureContext, deltaSeconds: number): void {
  const state = context.getSlice<MovementState>(MOVEMENT_FEATURE_ID);
  const { player, arena } = { player: context.state.player, arena: context.config.arena };
  const minimumX = arena.padding + player.radius;
  const maximumX = arena.width - arena.padding - player.radius;
  const minimumY = arena.padding + player.radius;
  const maximumY = arena.height - arena.padding - player.radius;
  const distance = context.config.player.speed * deltaSeconds;

  player.x = clamp(player.x + state.intentX * distance, minimumX, maximumX);
  player.y = clamp(player.y + state.intentY * distance, minimumY, maximumY);
}

export function createMovementFeature(): GameFeature {
  return {
    id: MOVEMENT_FEATURE_ID,
    displayName: '基础移动',
    order: 10,

    initialize(context) {
      context.setSlice<MovementState>(MOVEMENT_FEATURE_ID, { intentX: 0, intentY: 0 });
    },

    onInput(context, input) {
      const [intentX, intentY] = normaliseInput(input);
      context.setSlice<MovementState>(MOVEMENT_FEATURE_ID, { intentX, intentY });
    },

    fixedUpdate(context, deltaSeconds) {
      movePlayer(context, deltaSeconds);
    },
  };
}
