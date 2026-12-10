import type { PuffPaint } from './types';

/** Puff brand palette (fresh leaf green, matching the app). Use these exact values everywhere. */
export const PUFF_PALETTE = {
  /** Face patch, inner ears, fur sheen. */
  light: '#E2F5E8',
  /** Fur. The colour people remember. */
  primary: '#5DBB7E',
  /** Feet, shading, accents. */
  royal: '#2F7A4F',
  /** Outline, iris, mouth (deep forest green, never pure black). */
  navy: '#173B27',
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
 * - `line`: deep-green line art on white, for print, sketches and the design sheet.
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
