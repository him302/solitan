/**
 * Puff mascot state model (platform-neutral). No feature/business logic lives here —
 * only the state vocabulary, labels, the state → artwork/motion mapping and a
 * renderer-agnostic view model.
 */
import type { PuffExpression, PuffPose, PuffProp } from './art/compose';

/** Canonical Puff states (the component vocabulary). */
export type PuffState =
  | 'welcome'
  | 'idle'
  | 'happy'
  | 'excited'
  | 'thinking'
  | 'searching'
  | 'waiting'
  | 'alert'
  | 'sad'
  | 'confused'
  | 'sleeping'
  | 'celebrating'
  | 'error'
  | 'offline'
  | 'pointing'
  | 'helping';

export const PUFF_STATES: readonly PuffState[] = [
  'welcome',
  'idle',
  'happy',
  'excited',
  'thinking',
  'searching',
  'waiting',
  'alert',
  'sad',
  'confused',
  'sleeping',
  'celebrating',
  'error',
  'offline',
  'pointing',
  'helping',
];

/**
 * Earlier journey-specific names. Still accepted everywhere so existing callers keep
 * working; each one renders as a canonical Puff state.
 */
export type LegacyMascotState =
  | 'greeting'
  | 'finding'
  | 'queue_moving'
  | 'delayed'
  | 'leave_now'
  | 'checked_in'
  | 'service_started'
  | 'completed'
  | 'success'
  | 'warning'
  | 'celebration';

export const LEGACY_STATE_ALIASES: Readonly<Record<LegacyMascotState, PuffState>> = {
  greeting: 'welcome',
  finding: 'happy',
  queue_moving: 'happy',
  delayed: 'thinking',
  leave_now: 'pointing',
  checked_in: 'happy',
  service_started: 'helping',
  completed: 'celebrating',
  success: 'happy',
  warning: 'alert',
  celebration: 'celebrating',
};

export type MascotState = PuffState | LegacyMascotState;

export const MASCOT_STATES: readonly MascotState[] = [
  ...PUFF_STATES,
  ...(Object.keys(LEGACY_STATE_ALIASES) as LegacyMascotState[]),
];

/** Used when an unknown/invalid state is provided. */
export const FALLBACK_MASCOT_STATE: PuffState = 'idle';

export function isMascotState(value: unknown): value is MascotState {
  return typeof value === 'string' && (MASCOT_STATES as readonly string[]).includes(value);
}

/** Coerces any input to a valid MascotState, using the fallback when invalid. */
export function toMascotState(
  value: unknown,
  fallback: MascotState = FALLBACK_MASCOT_STATE,
): MascotState {
  return isMascotState(value) ? value : fallback;
}

/** Normalises any state (including legacy names and invalid input) to a canonical one. */
export function toPuffState(value: unknown): PuffState {
  const s = toMascotState(value);
  return (LEGACY_STATE_ALIASES as Record<string, PuffState>)[s] ?? (s as PuffState);
}

export type MascotTone = 'neutral' | 'positive' | 'attention' | 'negative';

/**
 * Motion vocabulary. Renderers implement these with lightweight transforms; all of them
 * are replaced by a still frame under reduced motion or quiet mode.
 */
export type PuffMotion =
  'breathe' | 'bounce' | 'wave' | 'look' | 'celebrate' | 'think' | 'point' | 'sleep' | 'sway';

export interface PuffStateSpec {
  pose: PuffPose;
  expression: PuffExpression;
  prop: PuffProp;
  motion: PuffMotion;
  tone: MascotTone;
  /** Whether Puff blinks in this state (only when eyes are open). */
  blinks: boolean;
  label: string;
}

export const PUFF_STATE_SPECS: Readonly<Record<PuffState, PuffStateSpec>> = {
  welcome: {
    pose: 'waving',
    expression: 'joyful',
    prop: 'none',
    motion: 'wave',
    tone: 'positive',
    blinks: false,
    label: 'Puff is waving hello',
  },
  idle: {
    pose: 'standing',
    expression: 'neutral',
    prop: 'none',
    motion: 'breathe',
    tone: 'neutral',
    blinks: true,
    label: 'Puff is resting',
  },
  happy: {
    pose: 'standing',
    expression: 'happy',
    prop: 'heart',
    motion: 'bounce',
    tone: 'positive',
    blinks: false,
    label: 'Puff is happy',
  },
  excited: {
    pose: 'celebrating',
    expression: 'excited',
    prop: 'sparkles',
    motion: 'bounce',
    tone: 'positive',
    blinks: true,
    label: 'Puff is excited',
  },
  thinking: {
    pose: 'thinking',
    expression: 'thinking',
    prop: 'thought',
    motion: 'think',
    tone: 'neutral',
    blinks: true,
    label: 'Puff is thinking',
  },
  searching: {
    pose: 'searching',
    expression: 'curious',
    prop: 'magnifier',
    motion: 'look',
    tone: 'neutral',
    blinks: true,
    label: 'Puff is looking around',
  },
  waiting: {
    pose: 'standing',
    expression: 'content',
    prop: 'clock',
    motion: 'breathe',
    tone: 'neutral',
    blinks: false,
    label: 'Puff is waiting calmly with you',
  },
  alert: {
    pose: 'waving',
    expression: 'alert',
    prop: 'exclaim',
    motion: 'bounce',
    tone: 'attention',
    blinks: true,
    label: 'Puff wants your attention',
  },
  sad: {
    pose: 'low',
    expression: 'sad',
    prop: 'none',
    motion: 'breathe',
    tone: 'negative',
    blinks: true,
    label: 'Puff is a little sad',
  },
  confused: {
    pose: 'scratching',
    expression: 'confused',
    prop: 'question',
    motion: 'think',
    tone: 'attention',
    blinks: true,
    label: 'Puff is puzzled',
  },
  sleeping: {
    pose: 'low',
    expression: 'sleepy',
    prop: 'zzz',
    motion: 'sleep',
    tone: 'neutral',
    blinks: false,
    label: 'Puff is sleeping',
  },
  celebrating: {
    pose: 'celebrating',
    expression: 'joyful',
    prop: 'confetti',
    motion: 'celebrate',
    tone: 'positive',
    blinks: false,
    label: 'Puff is celebrating',
  },
  error: {
    pose: 'low',
    expression: 'apologetic',
    prop: 'sweat',
    motion: 'sway',
    tone: 'negative',
    blinks: true,
    label: 'Puff is sorry, something went wrong',
  },
  offline: {
    pose: 'standing',
    expression: 'worried',
    prop: 'offline',
    motion: 'breathe',
    tone: 'attention',
    blinks: true,
    label: 'Puff is looking at a lost connection',
  },
  pointing: {
    pose: 'pointing',
    expression: 'happy',
    prop: 'none',
    motion: 'point',
    tone: 'attention',
    blinks: false,
    label: 'Puff is pointing the way',
  },
  helping: {
    pose: 'helping',
    expression: 'happy',
    prop: 'check',
    motion: 'breathe',
    tone: 'positive',
    blinks: false,
    label: 'Puff is helping',
  },
};

const LEGACY_LABELS: Readonly<Record<LegacyMascotState, string>> = {
  greeting: 'Puff is greeting you',
  finding: 'Puff found options nearby',
  queue_moving: 'Puff says the line is moving',
  delayed: 'Puff says things are a little slower',
  leave_now: 'Puff says it is time to head over',
  checked_in: 'Puff says you are checked in',
  service_started: 'Puff says your service has started',
  completed: 'Puff says your service is complete',
  success: 'Puff is pleased',
  warning: 'Puff has a heads-up',
  celebration: 'Puff is celebrating',
};

/** Accessible label for a state (also the components' default accessible label). */
export function mascotLabel(state: MascotState): string {
  if (state in LEGACY_LABELS) return LEGACY_LABELS[state as LegacyMascotState];
  return PUFF_STATE_SPECS[toPuffState(state)].label;
}

/** Renderer-agnostic view model. Consuming apps render this; they never see the
 * underlying drawing or animation technology. */
export interface MascotView {
  /** The state as requested (after validation). */
  readonly state: MascotState;
  /** The canonical state that is drawn. */
  readonly puffState: PuffState;
  readonly label: string;
  readonly tone: MascotTone;
  readonly pose: PuffPose;
  readonly expression: PuffExpression;
  readonly prop: PuffProp;
  readonly motion: PuffMotion;
  readonly blinks: boolean;
  /** False under reduced motion or quiet mode: render the still frame only. */
  readonly animated: boolean;
}

export interface MascotViewOptions {
  reducedMotion?: boolean;
  quietMode?: boolean;
  /** Overrides the default accessible label. */
  label?: string;
  /** Draw without the state's prop (for very small sizes such as avatars). */
  hideProp?: boolean;
}

/** Resolves a state (+ options) into a renderer-agnostic view model. */
export function resolveMascotView(input: unknown, options: MascotViewOptions = {}): MascotView {
  const state = toMascotState(input);
  const puffState = toPuffState(state);
  const spec = PUFF_STATE_SPECS[puffState];
  const animated = !(options.reducedMotion || options.quietMode);
  return {
    state,
    puffState,
    label: options.label ?? mascotLabel(state),
    tone: spec.tone,
    pose: spec.pose,
    expression: spec.expression,
    prop: options.hideProp ? 'none' : spec.prop,
    motion: spec.motion,
    blinks: animated && spec.blinks,
    animated,
  };
}
