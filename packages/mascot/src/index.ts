// @soliton/mascot — Puff, the Soliton mascot (platform-neutral).
// State model, artwork-as-data, copy and message policy. Renderers live in each
// platform (admin-web: DOM SVG; @soliton/ui: react-native-svg).
export {
  PUFF_STATES,
  PUFF_STATE_SPECS,
  LEGACY_STATE_ALIASES,
  MASCOT_STATES,
  FALLBACK_MASCOT_STATE,
  isMascotState,
  toMascotState,
  toPuffState,
  mascotLabel,
  resolveMascotView,
  type PuffState,
  type PuffStateSpec,
  type PuffMotion,
  type LegacyMascotState,
  type MascotState,
  type MascotTone,
  type MascotView,
  type MascotViewOptions,
} from './states';

export { MASCOT_SIGNALS, mascotStateForSignal, type MascotSignal } from './mapping';

export { PUFF_MESSAGES_HI } from './messages.hi';

export {
  INITIAL_PUFF_MACHINE,
  PUFF_MOVED_UP_COOLDOWN_MS,
  PUFF_PRIORITY,
  PUFF_REACTION_MS,
  createPuffMachine,
  puffFrame,
  puffSettlesIn,
  puffTransition,
  type PuffFrame,
  type PuffMachine,
  type PuffMachineEvent,
  type PuffMachineEventType,
  type PuffQueueSnapshot,
} from './machine';

export {
  PUFF_MESSAGES,
  PUFF_EVENTS,
  puffMessage,
  puffText,
  toPuffLocale,
  ownerGreeting,
  type PuffLocale,
  type PuffAudience,
  type PuffEvent,
  type PuffMessageSpec,
} from './messages';

export {
  INITIAL_PUFF_POLICY_STATE,
  DEFAULT_PUFF_POLICY,
  decidePuffMessage,
  recordPuffShown,
  recordPuffDismissed,
  type PuffPolicyOptions,
  type PuffPolicyState,
  type PuffDecision,
} from './policy';

export {
  composePuff,
  puffShapes,
  PUFF_EXPRESSIONS,
  PUFF_EXPRESSION_NAMES,
  PUFF_POSES,
  PUFF_POSE_NAMES,
  PUFF_PROPS,
  type ComposePuffOptions,
  type PuffExpression,
  type PuffExpressionSpec,
  type PuffPose,
  type PuffProp,
  type PuffTurn,
} from './art/compose';
export { PUFF_PALETTE, PUFF_VARIANTS, puffColors, type PuffVariant } from './art/palette';
export { renderPuffSvg, type PuffSvgOptions } from './art/svg';
export type { PuffScene, PuffNode, PuffGroup, PuffShape, PuffPart, PuffPaint } from './art/types';

export { type MascotRenderProps, type MascotRenderer } from './renderer';
