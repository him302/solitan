import { createColorTokens } from '@soliton/design-tokens';

const dark = createColorTokens().dark;

/**
 * Static purple-and-black palette for screens that style with module-level
 * StyleSheet objects. Values come from @soliton/design-tokens (dark scheme), so they stay
 * in step with the themed screens.
 */
export const P = {
  ...dark,
  /** Muted text / icons (≥ 4.5:1 on surface). */
  inkFaint: '#958EAD',
  /** Filled violet for buttons and chips; white text on it is 5.7:1. */
  accentFill: '#7C3AED',
  onAccent: '#FFFFFF',
  successSoft: 'rgba(85, 208, 126, 0.14)',
  warningSoft: 'rgba(245, 166, 35, 0.14)',
  dangerSoft: 'rgba(240, 112, 122, 0.14)',
  accentSoft: 'rgba(167, 139, 250, 0.16)',
  /** Rating stars / highlights (Puff gold). */
  warmYellow: '#F6C443',
} as const;
