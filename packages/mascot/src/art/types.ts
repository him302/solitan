/**
 * Puff artwork as data. One platform-neutral scene description is rendered by every
 * platform (React DOM SVG on the web, react-native-svg on mobile, plain SVG strings for
 * exported assets), so Puff looks identical everywhere.
 */

/** Semantic paint keys. Resolved to real colours per variant (see palette.ts). */
export type PuffPaint =
  'light' | 'primary' | 'royal' | 'navy' | 'white' | 'blush' | 'gold' | 'pink' | 'none';

export interface PuffPaintProps {
  fill?: PuffPaint;
  stroke?: PuffPaint;
  strokeWidth?: number;
  opacity?: number;
  /** Rotation in degrees around (cx, cy), applied to the single shape. */
  rotate?: { angle: number; cx: number; cy: number };
}

export type PuffShape =
  | ({ type: 'path'; d: string } & PuffPaintProps)
  | ({ type: 'ellipse'; cx: number; cy: number; rx: number; ry: number } & PuffPaintProps)
  | ({ type: 'circle'; cx: number; cy: number; r: number } & PuffPaintProps)
  | ({
      type: 'rect';
      x: number;
      y: number;
      width: number;
      height: number;
      rx?: number;
    } & PuffPaintProps);

/**
 * Named parts. Renderers may animate a part around its origin (web CSS does; React Native
 * animates the whole figure only). Part names are stable API for the animation layer.
 */
export type PuffPart =
  | 'root'
  | 'shadow'
  | 'figure'
  | 'feet'
  | 'crown'
  | 'body'
  | 'face'
  | 'eyes'
  | 'gaze'
  | 'brows'
  | 'mouth'
  | 'arm-left'
  | 'arm-right'
  | 'prop';

export interface PuffGroup {
  type: 'g';
  part: PuffPart;
  /** Transform origin (viewBox units) for animating this part. */
  origin: [number, number];
  children: PuffNode[];
}

export type PuffNode = PuffShape | PuffGroup;

/** Concrete colour after the variant is applied. */
export type ResolvedPaint = string;

export interface PuffScene {
  viewBox: string;
  width: number;
  height: number;
  root: PuffGroup;
  /** Paint key → colour for this scene's variant. */
  colors: Record<PuffPaint, ResolvedPaint>;
}
