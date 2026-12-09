import type { PuffPaint } from './types';

/** Puff brand palette. Use these exact values everywhere Puff appears. */
export const PUFF_PALETTE = {
  /** Face patch, highlights, light props. */
  light: '#C3D7FC',
  /** Fur. The colour people remember. */
  primary: '#2875FB',
  /** Feet, shading, accents. */
  royal: '#1E3FB2',
  /** Outline, eyes, mouth. */
  navy: '#030E50',
  white: '#FFFFFF',
} as const;

/**
 * Rendering variants.
 * - `color`: the full-colour character (default).
 * - `line`: navy line art on white, for print, sketches and the design sheet.
 * - `mono`: single-colour silhouette-safe version (white on a coloured app icon / dark UI).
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
        none: 'none',
      };
    case 'mono':
      return {
        light: P.primary,
        primary: P.white,
        royal: P.light,
        navy: P.navy,
        white: P.white,
        none: 'none',
      };
    default:
      return {
        light: P.light,
        primary: P.primary,
        royal: P.royal,
        navy: P.navy,
        white: P.white,
        none: 'none',
      };
  }
}
