import { BRAND_GREEN, createColorTokens } from '@soliton/design-tokens';

const light = createColorTokens().light;

/**
 * Static green-on-white palette for screens that style with module-level StyleSheet
 * objects. Values come from @soliton/design-tokens (light scheme), so they stay in step
 * with the themed screens.
 */
export const P = {
  ...light,
  /** Muted text / icons (>= 4.5:1 on white and on surface). */
  inkFaint: '#656C66',
  /** Filled green for buttons and chips; white text on it is 5.2:1. */
  accentFill: BRAND_GREEN,
  onAccent: '#FFFFFF',
  successSoft: '#E6F4EA',
  warningSoft: '#FFF4DE',
  dangerSoft: '#FDECEC',
  accentSoft: '#EAF3ED',
  /** Rating stars / highlights. */
  warmYellow: '#E8A317',
} as const;
