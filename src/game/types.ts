export type GamePhase = 'menu' | 'playing' | 'paused' | 'celebrating' | 'victory' | 'defeat' | 'locked';

export type EggStatus = 'unfound' | 'stolen';

export interface HudSnapshot {
  phase: GamePhase;
  health: number;
  maxHealth: number;
  stamina: number;
  speed: number;
  altitude: number;
  eggStatus: EggStatus;
  eggDistance: number;
  finishDistance: number;
  dragonDistance: number;
  dragonDanger: number;
  dragonEnraged: boolean;
  dragonChargingFire: boolean;
  canGrabEgg: boolean;
  elapsedTime: number;
  score: number;
  dodges: number;
  damageFlash: number;
  celebrationFade: number;
  attemptsLeft: number;
  maxAttempts: number;
  bannerMessage: string | null;
  defeatReason: string;
  rankLabel: string;
  bestTime: number | null;
  bestScore: number;
}

export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  boost: boolean;
  interact: boolean;
  joyX: number;
  joyY: number;
}

export type HouseKey = 'gryffindor' | 'slytherin' | 'ravenclaw' | 'hufflepuff';
