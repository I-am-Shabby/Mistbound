import type { FeatureContext, GameFeature } from '@open-indie/contracts';
import { createDashFeature } from '@open-indie/feature-dash';
import { createHazardsFeature } from '@open-indie/feature-hazards';
import { createMotesFeature } from '@open-indie/feature-motes';
import { createMovementFeature } from '@open-indie/feature-movement';

export interface FeatureFlags {
  dash: boolean;
}

export function readFeatureFlags(search: string, envDashFlag: string | undefined): FeatureFlags {
  const queryFlag = new URLSearchParams(search).get('dash');
  const dashFromQuery = queryFlag === null ? undefined : queryFlag !== '0' && queryFlag !== 'false';
  const dashFromEnvironment =
    envDashFlag === undefined ? undefined : envDashFlag !== '0' && envDashFlag !== 'false';

  return {
    dash: dashFromQuery ?? dashFromEnvironment ?? true,
  };
}

export function createEnabledFeatures(flags: FeatureFlags): GameFeature[] {
  const features: GameFeature[] = [
    createMovementFeature(),
    createMotesFeature(),
    createHazardsFeature(),
  ];

  if (flags.dash) {
    features.push(createDashFeature());
  }

  return features;
}

export type { FeatureContext };
