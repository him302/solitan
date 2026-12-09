import { PUFF_MESSAGES, type PuffEvent } from './messages';

/**
 * Message policy: keeps Puff from nagging. Pure and clock-injected so it is testable and
 * shared by every platform.
 *
 * - Essential events (token called, errors, offline) always show.
 * - A non-essential event the user dismissed stays dismissed for the session.
 * - The same non-essential event does not repeat within `repeatCooldownMs`.
 * - Different non-essential events are spaced by at least `minGapMs`.
 */
export interface PuffPolicyOptions {
  repeatCooldownMs?: number;
  minGapMs?: number;
}

export interface PuffPolicyState {
  readonly lastShownAt: Readonly<Partial<Record<PuffEvent, number>>>;
  readonly lastNonEssentialAt: number | null;
  readonly dismissed: readonly PuffEvent[];
}

export const INITIAL_PUFF_POLICY_STATE: PuffPolicyState = {
  lastShownAt: {},
  lastNonEssentialAt: null,
  dismissed: [],
};

export const DEFAULT_PUFF_POLICY: Required<PuffPolicyOptions> = {
  repeatCooldownMs: 5 * 60_000,
  minGapMs: 20_000,
};

export type PuffDecision =
  { show: true } | { show: false; reason: 'dismissed' | 'cooldown' | 'too-soon' };

export function decidePuffMessage(
  state: PuffPolicyState,
  event: PuffEvent,
  now: number,
  options: PuffPolicyOptions = {},
): PuffDecision {
  const { repeatCooldownMs, minGapMs } = { ...DEFAULT_PUFF_POLICY, ...options };
  if (PUFF_MESSAGES[event].essential) return { show: true };
  if (state.dismissed.includes(event)) return { show: false, reason: 'dismissed' };
  const last = state.lastShownAt[event];
  if (last !== undefined && now - last < repeatCooldownMs)
    return { show: false, reason: 'cooldown' };
  if (state.lastNonEssentialAt !== null && now - state.lastNonEssentialAt < minGapMs) {
    return { show: false, reason: 'too-soon' };
  }
  return { show: true };
}

export function recordPuffShown(
  state: PuffPolicyState,
  event: PuffEvent,
  now: number,
): PuffPolicyState {
  return {
    ...state,
    lastShownAt: { ...state.lastShownAt, [event]: now },
    lastNonEssentialAt: PUFF_MESSAGES[event].essential ? state.lastNonEssentialAt : now,
  };
}

/** Dismissing only sticks for non-essential events. */
export function recordPuffDismissed(state: PuffPolicyState, event: PuffEvent): PuffPolicyState {
  if (PUFF_MESSAGES[event].essential || state.dismissed.includes(event)) return state;
  return { ...state, dismissed: [...state.dismissed, event] };
}
