import type { PuffPaint } from './types';

/** Puff brand palette (lavender-violet). Use these exact values everywhere Puff appears. */
export const PUFF_PALETTE = {
  /** Face patch, inner ears, fur sheen. */
  light: '#E7DEFF',
  /** Fur. The colour people remember. */
  primary: '#8C6BF0',
  /** Feet, shading, accents. */
  royal: '#6B4AD6',
  /** Outline, eyes, mouth (deep violet, never pure black). */
  navy: '#2C1A6E',
  white: '#FFFFFF',
  /** Cheek blush. */
  blush: '#F7A3C9',
  /** Sparkles and celebration accents (used sparingly). */
  gold: '#F6C443',
  /** Hearts and tongue. */
  pink: '#EF4F98',
} as const;

/**
 * Rendering variants.
 * - `color`: the full-colour character (default).
 * - `line`: deep-violet line art on white, for print, sketches and the design sheet.
 * - `mono`: for a coloured app icon / dark UI.
 */
export type PuffVariant = 'color' | 'line' | 'mono';

export const PUFF_VARIANTS: readonly PuffVariant[] = ['color', 'line', 'mono'];

export function puffColors(variant: PuffVariant): Record<PuffPaint, string> {
  const P = PUFF_PALETTE;
  switch (variant) {
    case 'line':
      return {
        light: P.white,
        primary: P.white,
        royal: P.white,
        navy: P.navy,
        white: P.white,
        blush: P.white,
        gold: P.white,
        pink: P.white,
        none: 'none',
      };
    case 'mono':
      return {
        light: P.primary,
        primary: P.white,
        royal: P.light,
        navy: P.navy,
        white: P.white,
        blush: P.light,
        gold: P.gold,
        pink: P.pink,
        none: 'none',
      };
    default:
      return {
        light: P.light,
        primary: P.primary,
        royal: P.royal,
        navy: P.navy,
        white: P.white,
        blush: P.blush,
        gold: P.gold,
        pink: P.pink,
        none: 'none',
      };
  }
}
