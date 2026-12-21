import type { FeatureContext, GameFeature, HazardState } from '@open-indie/contracts';

export const HAZARDS_FEATURE_ID = 'hazards';

export interface HazardsState {
  nextId: number;
}

function randomBetween(context: FeatureContext, minimum: number, maximum: number): number {
  return minimum + context.rng() * (maximum - minimum);
}

function spawnHazard(context: FeatureContext): HazardState {
  const state = context.getSlice<HazardsState>(HAZARDS_FEATURE_ID);
  const { arena, hazards } = context.config;
  const player = context.state.player;
  const margin = arena.padding + hazards.radius;
  let x = margin;
  let y = margin;

  for (let attempt = 0; attempt < 16; attempt += 1) {
    x = randomBetween(context, margin, arena.width - margin);
    y = randomBetween(context, margin, arena.height - margin);
    if (Math.hypot(x - player.x, y - player.y) >= hazards.spawnClearance) {
      break;
    }
  }

  const angle = context.rng() * Math.PI * 2;
  const speed = hazards.speed * randomBetween(context, 0, 1) * 0.45 + hazards.speed * 0.775;
  const hazard: HazardState = {
    id: `hazard-${state.nextId}`,
    x,
    y,
    radius: hazards.radius,
    velocityX: Math.cos(angle) * speed,
    velocityY: Math.sin(angle) * speed,
  };
  state.nextId += 1;
  return hazard;
}

function updateHazard(context: FeatureContext, hazard: HazardState, deltaSeconds: number): void {
  const { arena, hazards } = context.config;
  const { player } = context.state;
  const minimumX = arena.padding + hazard.radius;
  const maximumX = arena.width - arena.padding - hazard.radius;
  const minimumY = arena.padding + hazard.radius;
  const maximumY = arena.height - arena.padding - hazard.radius;

  hazard.x += hazard.velocityX * deltaSeconds;
  hazard.y += hazard.velocityY * deltaSeconds;

  if (hazard.x <= minimumX) {
    hazard.x = minimumX;
    hazard.velocityX = Math.abs(hazard.velocityX);
  } else if (hazard.x >= maximumX) {
    hazard.x = maximumX;
    hazard.velocityX = -Math.abs(hazard.velocityX);
  }

  if (hazard.y <= minimumY) {
    hazard.y = minimumY;
    hazard.velocityY = Math.abs(hazard.velocityY);
  } else if (hazard.y >= maximumY) {
    hazard.y = maximumY;
    hazard.velocityY = -Math.abs(hazard.velocityY);
  }

  const deltaX = player.x - hazard.x;
  const deltaY = player.y - hazard.y;
  const collisionDistance = player.radius + hazard.radius;
  const colliding = deltaX * deltaX + deltaY * deltaY <= collisionDistance * collisionDistance;

  if (colliding && player.invulnerableRemaining <= 0 && context.state.status === 'playing') {
    context.damagePlayer(hazards.damage);
    context.events.emit('hazard:hit', {
      hazardId: hazard.id,
      x: hazard.x,
      y: hazard.y,
      damage: hazards.damage,
      health: context.state.player.health,
    });
  }
}

export function createHazardsFeature(): GameFeature {
  return {
    id: HAZARDS_FEATURE_ID,
    displayName: '巡逻体',
    order: 40,

    initialize(context) {
      context.state.hazards.length = 0;
      context.setSlice<HazardsState>(HAZARDS_FEATURE_ID, { nextId: 1 });

      for (let index = 0; index < context.config.hazards.count; index += 1) {
        context.state.hazards.push(spawnHazard(context));
      }
    },

    fixedUpdate(context, deltaSeconds) {
      for (const hazard of context.state.hazards) {
        updateHazard(context, hazard, deltaSeconds);
      }
    },
  };
}
