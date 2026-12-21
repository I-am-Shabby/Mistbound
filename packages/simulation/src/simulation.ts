import {
  createDefaultGameConfig,
  type FeatureContext,
  type GameConfig,
  type GameFeature,
  type GameResult,
  type InputFrame,
  type SimulationState,
} from '@open-indie/contracts';
import { InMemoryEventBus } from './event-bus';
import { createSeededRandom } from './rng';

export interface GameSimulationOptions {
  rng?: () => number;
}

export interface FeatureSummary {
  id: string;
  displayName: string;
  order: number;
}

function createInitialState(config: Readonly<GameConfig>): SimulationState {
  return {
    elapsed: 0,
    status: 'playing',
    score: 0,
    player: {
      x: config.arena.width / 2,
      y: config.arena.height / 2,
      radius: config.player.radius,
      health: config.player.maxHealth,
      maxHealth: config.player.maxHealth,
      invulnerableRemaining: 0,
    },
    motes: [],
    hazards: [],
  };
}

export class GameSimulation {
  readonly events = new InMemoryEventBus();

  private readonly features: readonly GameFeature[];
  private readonly context: FeatureContext;
  private readonly slices = new Map<string, unknown>();
  private state: SimulationState;
  private accumulator = 0;

  constructor(
    readonly config: Readonly<GameConfig> = createDefaultGameConfig(),
    features: readonly GameFeature[] = [],
    options: GameSimulationOptions = {},
  ) {
    const ids = new Set<string>();
    for (const feature of features) {
      if (!feature.id.trim()) {
        throw new Error('Feature id must not be empty.');
      }
      if (ids.has(feature.id)) {
        throw new Error(`Duplicate feature id: ${feature.id}`);
      }
      ids.add(feature.id);
    }

    this.features = [...features].sort((left, right) => left.order - right.order);
    this.state = createInitialState(this.config);
    const rng = options.rng ?? createSeededRandom((Date.now() ^ 0xa5a5a5a5) >>> 0);
    const readState = (): Readonly<SimulationState> => this.state;

    this.context = {
      config: this.config,
      events: this.events,
      rng,
      get state() {
        return readState();
      },
      getSlice: <T>(featureId: string) => this.readSlice<T>(featureId),
      setSlice: <T>(featureId: string, value: T) => {
        this.slices.set(featureId, value);
      },
      addScore: (amount: number) => this.addScore(amount),
      damagePlayer: (amount: number) => this.damagePlayer(amount),
    };

    this.reset();
  }

  getState(): Readonly<SimulationState> {
    return this.state;
  }

  getFeatures(): readonly FeatureSummary[] {
    return this.features.map(({ id, displayName, order }) => ({ id, displayName, order }));
  }

  hasFeature(featureId: string): boolean {
    return this.features.some((feature) => feature.id === featureId);
  }

  getFeatureState<T>(featureId: string): T {
    if (!this.slices.has(featureId)) {
      throw new Error(`Feature state not found: ${featureId}`);
    }
    return this.slices.get(featureId) as T;
  }

  reset(): void {
    this.state = createInitialState(this.config);
    this.accumulator = 0;
    this.slices.clear();

    for (const feature of this.features) {
      feature.initialize(this.context);
    }

    this.events.emit('game:reset', { reason: 'initial' });
  }

  advance(deltaSeconds: number, input: InputFrame): boolean {
    const clampedDelta = Math.min(Math.max(deltaSeconds, 0), 0.25);
    this.accumulator += clampedDelta;
    let stepped = false;
    let firstStep = true;

    while (this.accumulator + 1e-9 >= this.config.fixedStep) {
      const frame = firstStep ? input : { ...input, dashPressed: false, restartPressed: false };

      this.step(frame, this.config.fixedStep);
      this.accumulator = Math.max(0, this.accumulator - this.config.fixedStep);
      stepped = true;
      firstStep = false;

      if (this.state.status !== 'playing') {
        this.accumulator = 0;
        break;
      }
    }

    return stepped;
  }

  step(input: InputFrame, deltaSeconds = this.config.fixedStep): void {
    if (this.state.status !== 'playing') {
      return;
    }

    const delta = Math.max(0, deltaSeconds);
    this.state.elapsed += delta;
    this.state.player.invulnerableRemaining = Math.max(
      0,
      this.state.player.invulnerableRemaining - delta,
    );

    for (const feature of this.features) {
      feature.onInput?.(this.context, input);
    }

    for (const feature of this.features) {
      feature.fixedUpdate(this.context, delta);
    }

    if (this.state.score >= this.config.targetScore) {
      this.finish('won');
    } else if (this.state.player.health <= 0) {
      this.finish('lost');
    }
  }

  addScore(amount: number): void {
    if (!Number.isFinite(amount) || amount <= 0) {
      return;
    }
    this.state.score = Math.min(this.config.targetScore, this.state.score + Math.floor(amount));
  }

  damagePlayer(amount: number): void {
    if (
      this.state.status !== 'playing' ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      this.state.player.invulnerableRemaining > 0
    ) {
      return;
    }

    this.state.player.health = Math.max(0, this.state.player.health - amount);
    this.state.player.invulnerableRemaining = this.config.player.invulnerabilitySeconds;
  }

  private readSlice<T>(featureId: string): T {
    if (!this.slices.has(featureId)) {
      throw new Error(`Feature state not found: ${featureId}`);
    }
    return this.slices.get(featureId) as T;
  }

  private finish(result: GameResult): void {
    this.state.status = result;
    this.events.emit('game:over', {
      result,
      score: this.state.score,
      elapsed: this.state.elapsed,
    });
  }
}
