import type { FeatureContext, GameFeature, MoteState } from '@open-indie/contracts';

export const MOTES_FEATURE_ID = 'motes';

export interface MotesState {
  nextId: number;
}

function createMote(context: FeatureContext): MoteState {
  const state = context.getSlice<MotesState>(MOTES_FEATURE_ID);
  const { arena, motes } = context.config;
  const halfSize = motes.radius + arena.padding;
  const minimumX = halfSize;
  const maximumX = arena.width - halfSize;
  const minimumY = halfSize;
  const maximumY = arena.height - halfSize;

  const mote: MoteState = {
    id: `mote-${state.nextId}`,
    x: minimumX + context.rng() * (maximumX - minimumX),
    y: minimumY + context.rng() * (maximumY - minimumY),
    radius: motes.radius,
    value: motes.value,
  };
  state.nextId += 1;
  return mote;
}

function respawnMote(context: FeatureContext, index: number): void {
  const replacement = createMote(context);
  context.state.motes[index] = replacement;
}

export function createMotesFeature(): GameFeature {
  return {
    id: MOTES_FEATURE_ID,
    displayName: '星芽收集',
    order: 30,

    initialize(context) {
      context.state.motes.length = 0;
      context.setSlice<MotesState>(MOTES_FEATURE_ID, { nextId: 1 });

      for (let index = 0; index < context.config.motes.count; index += 1) {
        context.state.motes.push(createMote(context));
      }
    },

    fixedUpdate(context) {
      const player = context.state.player;

      for (let index = 0; index < context.state.motes.length; index += 1) {
        const mote = context.state.motes[index];
        if (!mote) {
          continue;
        }

        const deltaX = player.x - mote.x;
        const deltaY = player.y - mote.y;
        const collisionDistance = player.radius + mote.radius;

        if (deltaX * deltaX + deltaY * deltaY > collisionDistance * collisionDistance) {
          continue;
        }

        context.addScore(mote.value);
        context.events.emit('mote:collected', {
          moteId: mote.id,
          x: mote.x,
          y: mote.y,
          value: mote.value,
          score: context.state.score,
        });
        respawnMote(context, index);
      }
    },
  };
}
