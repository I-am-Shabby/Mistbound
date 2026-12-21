export const CONTRACT_VERSION = 1 as const;

export interface Vec2 {
  x: number;
  y: number;
}

export type GameStatus = 'playing' | 'won' | 'lost';
export type GameResult = Exclude<GameStatus, 'playing'>;

export interface PlayerState extends Vec2 {
  radius: number;
  health: number;
  maxHealth: number;
  invulnerableRemaining: number;
}

export interface MoteState extends Vec2 {
  id: string;
  radius: number;
  value: number;
}

export interface HazardState extends Vec2 {
  id: string;
  radius: number;
  velocityX: number;
  velocityY: number;
}

export interface SimulationState {
  elapsed: number;
  status: GameStatus;
  score: number;
  player: PlayerState;
  motes: MoteState[];
  hazards: HazardState[];
}

export interface GameConfig {
  fixedStep: number;
  targetScore: number;
  arena: {
    width: number;
    height: number;
    padding: number;
  };
  player: {
    radius: number;
    speed: number;
    maxHealth: number;
    invulnerabilitySeconds: number;
  };
  motes: {
    count: number;
    radius: number;
    value: number;
  };
  hazards: {
    count: number;
    radius: number;
    speed: number;
    damage: number;
    spawnClearance: number;
  };
  dash: {
    speed: number;
    durationSeconds: number;
    cooldownSeconds: number;
  };
}

export function createDefaultGameConfig(): GameConfig {
  return {
    fixedStep: 1 / 60,
    targetScore: 600,
    arena: {
      width: 960,
      height: 600,
      padding: 28,
    },
    player: {
      radius: 16,
      speed: 245,
      maxHealth: 3,
      invulnerabilitySeconds: 1.2,
    },
    motes: {
      count: 8,
      radius: 7,
      value: 100,
    },
    hazards: {
      count: 4,
      radius: 13,
      speed: 125,
      damage: 1,
      spawnClearance: 180,
    },
    dash: {
      speed: 760,
      durationSeconds: 0.14,
      cooldownSeconds: 1.15,
    },
  };
}

export interface InputFrame {
  moveX: number;
  moveY: number;
  dashPressed: boolean;
  restartPressed: boolean;
}

export interface GameEventMap {
  'game:reset': { reason: 'initial' | 'restart' };
  'mote:collected': {
    moteId: string;
    x: number;
    y: number;
    value: number;
    score: number;
  };
  'hazard:hit': {
    hazardId: string;
    x: number;
    y: number;
    damage: number;
    health: number;
  };
  'game:over': {
    result: GameResult;
    score: number;
    elapsed: number;
  };
}

export interface GameEventBus {
  emit<K extends keyof GameEventMap>(type: K, payload: GameEventMap[K]): void;
  on<K extends keyof GameEventMap>(
    type: K,
    listener: (payload: GameEventMap[K]) => void,
  ): () => void;
}

export interface FeatureContext {
  readonly config: Readonly<GameConfig>;
  readonly state: SimulationState;
  readonly events: GameEventBus;
  readonly rng: () => number;
  getSlice<T>(featureId: string): T;
  setSlice<T>(featureId: string, value: T): void;
  addScore(amount: number): void;
  damagePlayer(amount: number): void;
}

export interface GameFeature {
  readonly id: string;
  readonly displayName: string;
  readonly order: number;
  initialize(context: FeatureContext): void;
  onInput?(context: FeatureContext, input: InputFrame): void;
  fixedUpdate(context: FeatureContext, deltaSeconds: number): void;
}
