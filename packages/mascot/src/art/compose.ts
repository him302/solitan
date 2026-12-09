import type { PuffGroup, PuffNode, PuffPart, PuffScene, PuffShape } from './types';
import { puffColors, type PuffVariant } from './palette';

/* -------------------------------------------------------------------------------------
 * Puff geometry. viewBox 0 0 200 200. The figure is a round, fluffy puffball with a
 * pair of soft rounded ears, a wide light face patch, big glossy eyes with two highlights,
 * mitten hands and stubby feet. Being round, it reads the same from the front and the
 * side, which keeps the turnaround honest at any size.
 * ----------------------------------------------------------------------------------- */

const VIEW = 200;
const BODY = { cx: 100, cy: 114, rx: 68, ry: 62, bumps: 18, bump: 7 };
const EYE_Y = 108;
const MOUTH_Y = 136;
const OUTLINE = 3.5;
/** Shoulder pivots, used as animation origins for the arms. */
const SHOULDER_L: [number, number] = [46, 126];
const SHOULDER_R: [number, number] = [154, 126];

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Scalloped ellipse: the fur silhouette. Deterministic, computed once. */
function scallop(cx: number, cy: number, rx: number, ry: number, n: number, bump: number) {
  const pt = (a: number, ex: number, ey: number) =>
    `${r1(cx + ex * Math.cos(a))} ${r1(cy + ey * Math.sin(a))}`;
  const start = -Math.PI / 2;
  let d = `M${pt(start, rx, ry)}`;
  for (let i = 0; i < n; i += 1) {
    const a0 = start + (i * 2 * Math.PI) / n;
    const a1 = start + ((i + 1) * 2 * Math.PI) / n;
    const mid = (a0 + a1) / 2;
    d += ` Q${pt(mid, rx + bump, ry + bump)} ${pt(a1, rx, ry)}`;
  }
  return `${d} Z`;
}

const BODY_PATH = scallop(BODY.cx, BODY.cy, BODY.rx, BODY.ry, BODY.bumps, BODY.bump);

/* ----------------------------------- expressions ----------------------------------- */

export type PuffEyes = 'open' | 'happy' | 'closed' | 'wide' | 'wink' | 'confused' | 'small';
export type PuffBrows = 'none' | 'raised' | 'sad' | 'think' | 'confused';
export type PuffMouth = 'smile' | 'tiny' | 'open' | 'o' | 'flat' | 'frown' | 'wavy';

export interface PuffExpressionSpec {
  eyes: PuffEyes;
  /** Gaze offset in viewBox units (open/wide/small eyes only). */
  look?: [number, number];
  brows: PuffBrows;
  mouth: PuffMouth;
  cheeks: boolean;
}

export const PUFF_EXPRESSIONS = {
  neutral: { eyes: 'open', brows: 'none', mouth: 'smile', cheeks: true },
  happy: { eyes: 'happy', brows: 'none', mouth: 'smile', cheeks: true },
  joyful: { eyes: 'happy', brows: 'none', mouth: 'open', cheeks: true },
  excited: { eyes: 'wide', brows: 'raised', mouth: 'open', cheeks: true },
  surprised: { eyes: 'wide', brows: 'raised', mouth: 'o', cheeks: false },
  curious: { eyes: 'open', look: [4, -1], brows: 'none', mouth: 'tiny', cheeks: true },
  thinking: { eyes: 'open', look: [4, -4], brows: 'think', mouth: 'flat', cheeks: false },
  confused: { eyes: 'confused', brows: 'confused', mouth: 'wavy', cheeks: false },
  sad: { eyes: 'open', look: [0, 3], brows: 'sad', mouth: 'frown', cheeks: false },
  apologetic: { eyes: 'open', look: [0, 2], brows: 'sad', mouth: 'tiny', cheeks: true },
  worried: { eyes: 'open', brows: 'sad', mouth: 'flat', cheeks: false },
  sleepy: { eyes: 'closed', brows: 'none', mouth: 'tiny', cheeks: true },
  wink: { eyes: 'wink', brows: 'none', mouth: 'open', cheeks: true },
  content: { eyes: 'happy', brows: 'none', mouth: 'tiny', cheeks: true },
  alert: { eyes: 'wide', brows: 'raised', mouth: 'o', cheeks: true },
  /** Internal blink frame. */
  blink: { eyes: 'closed', brows: 'none', mouth: 'smile', cheeks: true },
} as const satisfies Record<string, PuffExpressionSpec>;

export type PuffExpression = keyof typeof PUFF_EXPRESSIONS;
export const PUFF_EXPRESSION_NAMES = Object.keys(PUFF_EXPRESSIONS).filter(
  (k) => k !== 'blink',
) as PuffExpression[];

/* -------------------------------------- poses -------------------------------------- */

interface Mitten {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  angle: number;
  hidden?: boolean;
}

export interface PuffPoseSpec {
  left: Mitten;
  right: Mitten;
}

const REST_L: Mitten = { cx: 38, cy: 142, rx: 11, ry: 15, angle: 28 };
const REST_R: Mitten = { cx: 162, cy: 142, rx: 11, ry: 15, angle: -28 };

export const PUFF_POSES = {
  standing: { left: REST_L, right: REST_R },
  low: {
    left: { cx: 42, cy: 152, rx: 10, ry: 14, angle: 12 },
    right: { cx: 158, cy: 152, rx: 10, ry: 14, angle: -12 },
  },
  waving: { left: REST_L, right: { cx: 170, cy: 96, rx: 11, ry: 15, angle: 22 } },
  celebrating: {
    left: { cx: 30, cy: 96, rx: 11, ry: 15, angle: -22 },
    right: { cx: 170, cy: 96, rx: 11, ry: 15, angle: 22 },
  },
  pointing: { left: REST_L, right: { cx: 176, cy: 118, rx: 17, ry: 10, angle: -12 } },
  thinking: { left: REST_L, right: { cx: 126, cy: 158, rx: 11, ry: 10, angle: 0 } },
  scratching: { left: REST_L, right: { cx: 152, cy: 68, rx: 10, ry: 13, angle: 32 } },
  searching: { left: REST_L, right: { cx: 160, cy: 118, rx: 11, ry: 14, angle: -18 } },
  helping: {
    left: { cx: 76, cy: 172, rx: 11, ry: 10, angle: 0 },
    right: { cx: 124, cy: 172, rx: 11, ry: 10, angle: 0 },
  },
} as const satisfies Record<string, PuffPoseSpec>;

export type PuffPose = keyof typeof PUFF_POSES;
export const PUFF_POSE_NAMES = Object.keys(PUFF_POSES) as PuffPose[];

/* -------------------------------------- props -------------------------------------- */

export type PuffProp =
  | 'none'
  | 'sparkles'
  | 'confetti'
  | 'zzz'
  | 'question'
  | 'exclaim'
  | 'clock'
  | 'magnifier'
  | 'offline'
  | 'sweat'
  | 'check'
  | 'chart'
  | 'thought'
  | 'heart';

export const PUFF_PROPS: readonly PuffProp[] = [
  'none',
  'sparkles',
  'confetti',
  'zzz',
  'question',
  'exclaim',
  'clock',
  'magnifier',
  'offline',
  'sweat',
  'check',
  'chart',
  'thought',
  'heart',
];

const star = (cx: number, cy: number, r: number): string =>
  `M${cx} ${cy - r} Q${cx} ${cy} ${cx + r} ${cy} Q${cx} ${cy} ${cx} ${cy + r} Q${cx} ${cy} ${cx - r} ${cy} Q${cx} ${cy} ${cx} ${cy - r} Z`;

const heart = (cx: number, cy: number, s: number): string =>
  `M${cx} ${cy + s * 0.9} C${cx - s * 1.6} ${cy - s * 0.2} ${cx - s * 0.6} ${cy - s * 1.3} ${cx} ${cy - s * 0.45} C${cx + s * 0.6} ${cy - s * 1.3} ${cx + s * 1.6} ${cy - s * 0.2} ${cx} ${cy + s * 0.9} Z`;

const zed = (cx: number, cy: number, s: number): string =>
  `M${cx - s / 2} ${cy - s / 2} L${cx + s / 2} ${cy - s / 2} L${cx - s / 2} ${cy + s / 2} L${cx + s / 2} ${cy + s / 2}`;

function propShapes(prop: PuffProp): PuffShape[] {
  const line = { fill: 'none', stroke: 'navy', strokeWidth: 3 } as const;
  switch (prop) {
    case 'sparkles':
      return [
        { type: 'path', d: star(34, 50, 10), fill: 'gold' },
        { type: 'path', d: star(172, 42, 8), fill: 'gold' },
        { type: 'path', d: star(156, 18, 5), fill: 'gold' },
        {
          type: 'path',
          d: 'M150 30 L144 22 M162 28 L164 18 M174 34 L182 28',
          fill: 'none',
          stroke: 'gold',
          strokeWidth: 3.5,
        },
      ];
    case 'heart':
      return [
        { type: 'path', d: heart(170, 46, 11), fill: 'pink' },
        { type: 'path', d: heart(150, 22, 6), fill: 'pink', opacity: 0.8 },
      ];
    case 'confetti':
      return [
        {
          type: 'rect',
          x: 24,
          y: 56,
          width: 12,
          height: 6,
          rx: 2,
          fill: 'gold',
          stroke: 'none',
          strokeWidth: 1.5,
          rotate: { angle: 24, cx: 30, cy: 59 },
        },
        { type: 'circle', cx: 46, cy: 28, r: 4.5, fill: 'pink' },
        {
          type: 'rect',
          x: 150,
          y: 24,
          width: 12,
          height: 6,
          rx: 2,
          fill: 'royal',
          stroke: 'none',
          strokeWidth: 1.5,
          rotate: { angle: -30, cx: 156, cy: 27 },
        },
        {
          type: 'circle',
          cx: 180,
          cy: 62,
          r: 4.5,
          fill: 'gold',
        },
        { type: 'path', d: star(62, 16, 7), fill: 'gold' },
        {
          type: 'rect',
          x: 14,
          y: 96,
          width: 10,
          height: 5,
          rx: 2,
          fill: 'pink',
          stroke: 'none',
          strokeWidth: 1.5,
          rotate: { angle: -18, cx: 19, cy: 98 },
        },
      ];
    case 'zzz':
      return [
        { type: 'path', d: zed(150, 56, 14), fill: 'none', stroke: 'royal', strokeWidth: 3.5 },
        { type: 'path', d: zed(168, 34, 10), fill: 'none', stroke: 'royal', strokeWidth: 3 },
        { type: 'path', d: zed(182, 17, 7), fill: 'none', stroke: 'royal', strokeWidth: 2.5 },
      ];
    case 'question':
      return [
        {
          type: 'path',
          d: 'M160 40 Q160 26 171 26 Q182 26 182 37 Q182 45 172 49 L172 56',
          fill: 'none',
          stroke: 'royal',
          strokeWidth: 5,
        },
        { type: 'circle', cx: 172, cy: 66, r: 3.8, fill: 'royal' },
      ];
    case 'exclaim':
      return [
        { type: 'path', d: 'M170 20 L170 48', fill: 'none', stroke: 'royal', strokeWidth: 6 },
        { type: 'circle', cx: 170, cy: 60, r: 4.2, fill: 'royal' },
      ];
    case 'clock':
      return [
        {
          type: 'rect',
          x: 161,
          y: 28,
          width: 10,
          height: 6,
          rx: 2,
          fill: 'royal',
          stroke: 'navy',
          strokeWidth: 2,
        },
        { type: 'circle', cx: 166, cy: 52, r: 17, fill: 'white', stroke: 'navy', strokeWidth: 3.5 },
        { type: 'path', d: 'M166 52 L166 42 M166 52 L174 56', ...line, strokeWidth: 3 },
        { type: 'circle', cx: 166, cy: 52, r: 2.2, fill: 'navy' },
      ];
    case 'magnifier':
      return [
        { type: 'path', d: 'M165 103 L170 92', fill: 'none', stroke: 'navy', strokeWidth: 7 },
        { type: 'circle', cx: 174, cy: 78, r: 15, fill: 'light', stroke: 'navy', strokeWidth: 4 },
        {
          type: 'path',
          d: 'M166 74 Q168 68 174 67',
          fill: 'none',
          stroke: 'white',
          strokeWidth: 3,
        },
      ];
    case 'offline':
      return [
        {
          type: 'path',
          d: 'M144 52 Q164 34 184 52',
          fill: 'none',
          stroke: 'royal',
          strokeWidth: 4,
        },
        {
          type: 'path',
          d: 'M152 61 Q164 51 176 61',
          fill: 'none',
          stroke: 'royal',
          strokeWidth: 4,
        },
        { type: 'circle', cx: 164, cy: 70, r: 4, fill: 'royal' },
        { type: 'path', d: 'M148 34 L182 78', fill: 'none', stroke: 'navy', strokeWidth: 4 },
      ];
    case 'sweat':
      return [
        {
          type: 'path',
          d: 'M156 60 Q164 72 162 77 Q160 83 155 83 Q149 83 149 77 Q149 72 156 60 Z',
          fill: 'light',
          stroke: 'navy',
          strokeWidth: 2.5,
        },
      ];
    case 'check':
      return [
        {
          type: 'rect',
          x: 70,
          y: 146,
          width: 60,
          height: 32,
          rx: 10,
          fill: 'white',
          stroke: 'navy',
          strokeWidth: 3,
        },
        {
          type: 'path',
          d: 'M88 162 L96 169 L112 155',
          fill: 'none',
          stroke: 'primary',
          strokeWidth: 4.5,
        },
      ];
    case 'chart':
      return [
        {
          type: 'rect',
          x: 144,
          y: 18,
          width: 46,
          height: 38,
          rx: 9,
          fill: 'white',
          stroke: 'navy',
          strokeWidth: 3,
        },
        { type: 'rect', x: 153, y: 38, width: 7, height: 10, rx: 2, fill: 'royal' },
        { type: 'rect', x: 164, y: 32, width: 7, height: 16, rx: 2, fill: 'primary' },
        { type: 'rect', x: 175, y: 26, width: 7, height: 22, rx: 2, fill: 'royal' },
      ];
    case 'thought':
      return [
        { type: 'circle', cx: 150, cy: 46, r: 4, fill: 'white', stroke: 'navy', strokeWidth: 2.5 },
        { type: 'circle', cx: 162, cy: 32, r: 6, fill: 'white', stroke: 'navy', strokeWidth: 2.5 },
        { type: 'circle', cx: 179, cy: 16, r: 9, fill: 'white', stroke: 'navy', strokeWidth: 2.5 },
      ];
    default:
      return [];
  }
}

/* ------------------------------------- compose ------------------------------------- */

/** 0 = front, 0.5 = three-quarter, 1 = side (facing right), 'back' = back view. */
export type PuffTurn = number | 'back';

export interface ComposePuffOptions {
  expression?: PuffExpression;
  pose?: PuffPose;
  prop?: PuffProp;
  turn?: PuffTurn;
  variant?: PuffVariant;
  /** Omit the floor shadow (e.g. for icons). */
  shadow?: boolean;
}

const g = (part: PuffPart, origin: [number, number], children: PuffNode[]): PuffGroup => ({
  type: 'g',
  part,
  origin,
  children,
});

function mitten(m: Mitten): PuffShape {
  return {
    type: 'ellipse',
    cx: m.cx,
    cy: m.cy,
    rx: m.rx,
    ry: m.ry,
    fill: 'primary',
    stroke: 'navy',
    strokeWidth: OUTLINE,
    rotate: m.angle ? { angle: m.angle, cx: m.cx, cy: m.cy } : undefined,
  };
}

function eyeShapes(
  spec: PuffExpressionSpec,
  side: 'left' | 'right',
  x: number,
  scaleX: number,
): PuffShape[] {
  const kind: PuffEyes =
    spec.eyes === 'wink'
      ? side === 'left'
        ? 'open'
        : 'happy'
      : spec.eyes === 'confused'
        ? side === 'left'
          ? 'open'
          : 'small'
        : spec.eyes;
  const [lx, ly] = spec.look ?? [0, 0];
  const arc = (d: string): PuffShape => ({
    type: 'path',
    d,
    fill: 'none',
    stroke: 'navy',
    strokeWidth: 5,
  });
  const w = 13 * scaleX;
  if (kind === 'happy')
    return [arc(`M${r1(x - w)} ${EYE_Y + 3} Q${r1(x)} ${EYE_Y - 13} ${r1(x + w)} ${EYE_Y + 3}`)];
  if (kind === 'closed')
    return [arc(`M${r1(x - w)} ${EYE_Y} Q${r1(x)} ${EYE_Y + 9} ${r1(x + w)} ${EYE_Y}`)];
  const size =
    kind === 'wide'
      ? { rx: 16.5, ry: 19.5 }
      : kind === 'small'
        ? { rx: 11, ry: 13 }
        : { rx: 15, ry: 17.5 };
  // White sclera stays put; the iris (and its highlights) carries the gaze.
  const cx = x + lx * scaleX;
  const cy = EYE_Y + 1.5 + ly;
  const hi = kind === 'small' ? 0.75 : kind === 'wide' ? 1.1 : 1;
  return [
    {
      type: 'ellipse',
      cx: r1(x),
      cy: EYE_Y,
      rx: r1(size.rx * scaleX),
      ry: size.ry,
      fill: 'white',
      stroke: 'navy',
      strokeWidth: 2.5,
    },
    {
      type: 'ellipse',
      cx: r1(cx),
      cy: r1(cy),
      rx: r1(size.rx * 0.8 * scaleX),
      ry: r1(size.ry * 0.84),
      fill: 'navy',
    },
    {
      type: 'circle',
      cx: r1(cx + 4.5 * scaleX),
      cy: r1(cy - 6.5 * hi),
      r: r1(5 * hi),
      fill: 'white',
    },
    {
      type: 'circle',
      cx: r1(cx - 4.5 * scaleX),
      cy: r1(cy + 6 * hi),
      r: r1(2.4 * hi),
      fill: 'white',
    },
  ];
}

function browShapes(brows: PuffBrows, lx: number, rx: number, showLeft: boolean): PuffShape[] {
  const s = (d: string): PuffShape => ({
    type: 'path',
    d,
    fill: 'none',
    stroke: 'navy',
    strokeWidth: 4,
  });
  const raised = (x: number) => s(`M${r1(x - 11)} 84 Q${r1(x)} 75 ${r1(x + 11)} 84`);
  const out: PuffShape[] = [];
  switch (brows) {
    case 'raised':
      if (showLeft) out.push(raised(lx));
      out.push(raised(rx));
      break;
    case 'sad':
      if (showLeft) out.push(s(`M${r1(lx - 11)} 87 L${r1(lx + 10)} 80`));
      out.push(s(`M${r1(rx - 10)} 80 L${r1(rx + 11)} 87`));
      break;
    case 'think':
      if (showLeft) out.push(s(`M${r1(lx - 10)} 86 L${r1(lx + 10)} 86`));
      out.push(s(`M${r1(rx - 11)} 81 Q${r1(rx)} 72 ${r1(rx + 11)} 81`));
      break;
    case 'confused':
      if (showLeft) out.push(raised(lx));
      out.push(s(`M${r1(rx - 10)} 86 L${r1(rx + 11)} 82`));
      break;
    default:
      break;
  }
  return out;
}

function mouthShapes(mouth: PuffMouth, mx: number): PuffShape[] {
  const y = MOUTH_Y;
  const s = (d: string): PuffShape => ({
    type: 'path',
    d,
    fill: 'none',
    stroke: 'navy',
    strokeWidth: 4,
  });
  const x = (n: number) => r1(mx + n);
  switch (mouth) {
    case 'tiny':
      return [s(`M${x(-5)} ${y} Q${x(0)} ${y + 4} ${x(5)} ${y}`)];
    case 'open':
      return [
        {
          type: 'path',
          d: `M${x(-11)} ${y - 4} Q${x(0)} ${y - 2} ${x(11)} ${y - 4} Q${x(9)} ${y + 12} ${x(0)} ${y + 12} Q${x(-9)} ${y + 12} ${x(-11)} ${y - 4} Z`,
          fill: 'navy',
          stroke: 'navy',
          strokeWidth: 2,
        },
        { type: 'ellipse', cx: x(0), cy: y + 7.5, rx: 5, ry: 3, fill: 'pink' },
      ];
    case 'o':
      return [{ type: 'ellipse', cx: x(0), cy: y + 2, rx: 4.5, ry: 5.5, fill: 'navy' }];
    case 'flat':
      return [s(`M${x(-6)} ${y + 1} L${x(6)} ${y + 1}`)];
    case 'frown':
      return [s(`M${x(-8)} ${y + 4} Q${x(0)} ${y - 3} ${x(8)} ${y + 4}`)];
    case 'wavy':
      return [
        s(
          `M${x(-10)} ${y + 2} Q${x(-5)} ${y - 3} ${x(0)} ${y + 2} Q${x(5)} ${y + 7} ${x(10)} ${y + 2}`,
        ),
      ];
    default:
      return [s(`M${x(-8)} ${y - 2} Q${x(0)} ${y + 7} ${x(8)} ${y - 2}`)];
  }
}

/** Builds a Puff scene. Pure and deterministic: same options → same scene. */
export function composePuff(options: ComposePuffOptions = {}): PuffScene {
  const {
    expression = 'neutral',
    pose = 'standing',
    prop = 'none',
    turn = 0,
    variant = 'color',
    shadow = true,
  } = options;
  const spec: PuffExpressionSpec = PUFF_EXPRESSIONS[expression] ?? PUFF_EXPRESSIONS.neutral;
  const poseSpec: PuffPoseSpec = PUFF_POSES[pose] ?? PUFF_POSES.standing;
  const back = turn === 'back';
  const t = back ? 0 : Math.max(0, Math.min(1, turn));

  // Turn: the face slides toward the viewer's right and the far side compresses.
  const faceX = 100 + 30 * t;
  const leftEyeX = 80 + 40 * t;
  const rightEyeX = 120 + 24 * t;
  const showLeftEye = t < 0.85;
  const mouthX = 100 + 31 * t;
  const earShift = 8 * t;
  const ear = (side: 1 | -1): PuffShape[] => {
    const X = (n: number) => r1(100 + side * (n - 100) + earShift);
    return [
      {
        type: 'path',
        d: `M${X(44)} 86 Q${X(36)} 40 ${X(62)} 34 Q${X(80)} 36 ${X(92)} 60 Z`,
        fill: 'primary',
        stroke: 'navy',
        strokeWidth: OUTLINE,
      },
      {
        type: 'path',
        d: `M${X(54)} 74 Q${X(50)} 50 ${X(64)} 46 Q${X(74)} 48 ${X(80)} 60 Z`,
        fill: 'light',
      },
    ];
  };

  const nodes: PuffNode[] = [];
  if (shadow) {
    nodes.push(
      g(
        'shadow',
        [100, 190],
        [{ type: 'ellipse', cx: 100, cy: 190, rx: 50, ry: 6, fill: 'navy', opacity: 0.12 }],
      ),
    );
  }

  const figure: PuffNode[] = [];
  figure.push(
    g(
      'feet',
      [100, 178],
      [
        {
          type: 'ellipse',
          cx: 80,
          cy: 178,
          rx: 15,
          ry: 9,
          fill: 'royal',
          stroke: 'navy',
          strokeWidth: OUTLINE,
        },
        {
          type: 'ellipse',
          cx: 120,
          cy: 178,
          rx: 15,
          ry: 9,
          fill: 'royal',
          stroke: 'navy',
          strokeWidth: OUTLINE,
        },
      ],
    ),
  );
  figure.push(g('crown', [100 + earShift, 52], [...ear(-1), ...ear(1)]));
  const bodyChildren: PuffShape[] = [
    { type: 'path', d: BODY_PATH, fill: 'primary', stroke: 'navy', strokeWidth: OUTLINE },
  ];
  if (!back) {
    // Fur sheen: two soft strokes, the only "texture" (kept minimal so it survives small sizes).
    bodyChildren.push(
      {
        type: 'path',
        d: 'M54 92 Q60 76 74 66',
        fill: 'none',
        stroke: 'light',
        strokeWidth: 4,
        opacity: 0.85,
      },
      {
        type: 'path',
        d: 'M50 106 Q52 100 56 96',
        fill: 'none',
        stroke: 'light',
        strokeWidth: 3.5,
        opacity: 0.85,
      },
    );
  } else {
    bodyChildren.push(
      {
        type: 'path',
        d: 'M146 92 Q140 76 126 66',
        fill: 'none',
        stroke: 'light',
        strokeWidth: 4,
        opacity: 0.85,
      },
      {
        type: 'circle',
        cx: 100,
        cy: 156,
        r: 12,
        fill: 'royal',
        stroke: 'navy',
        strokeWidth: OUTLINE,
      },
    );
  }
  figure.push(g('body', [100, 176], bodyChildren));

  if (!back) {
    const face: PuffNode[] = [
      {
        type: 'ellipse',
        cx: r1(faceX),
        cy: 118,
        rx: r1(48 * (1 - 0.38 * t)),
        ry: 38,
        fill: 'light',
      },
    ];
    if (spec.cheeks) {
      if (showLeftEye) {
        face.push({
          type: 'ellipse',
          cx: r1(66 + 44 * t),
          cy: 130,
          rx: r1(8 * (1 - 0.5 * t)),
          ry: 5,
          fill: 'blush',
          opacity: 0.8,
        });
      }
      face.push({
        type: 'ellipse',
        cx: r1(134 + 14 * t),
        cy: 130,
        rx: 8,
        ry: 5,
        fill: 'blush',
        opacity: 0.8,
      });
    }
    const eyes: PuffNode[] = [];
    if (showLeftEye) eyes.push(...eyeShapes(spec, 'left', leftEyeX, 1 - 0.55 * t));
    eyes.push(...eyeShapes(spec, 'right', rightEyeX, 1 - 0.15 * t));
    face.push(g('eyes', [r1((leftEyeX + rightEyeX) / 2), EYE_Y], [g('gaze', [100, EYE_Y], eyes)]));
    const brows = browShapes(spec.brows, leftEyeX, rightEyeX, showLeftEye);
    if (brows.length) face.push(g('brows', [100, 84], brows));
    face.push(g('mouth', [r1(mouthX), MOUTH_Y], mouthShapes(spec.mouth, mouthX)));
    figure.push(g('face', [r1(faceX), 118], face));
  }

  const leftHidden = !back && t >= 0.85;
  const props = propShapes(prop);
  // The "help" card sits between the hands, so it is drawn before them.
  const propInFront = prop === 'check' || prop === 'magnifier';
  if (props.length && propInFront) figure.push(g('prop', [150, 60], props));
  if (!leftHidden) figure.push(g('arm-left', SHOULDER_L, [mitten(poseSpec.left)]));
  figure.push(g('arm-right', SHOULDER_R, [mitten(poseSpec.right)]));
  if (props.length && !propInFront) figure.push(g('prop', [160, 50], props));

  nodes.push(g('figure', [100, 186], figure));

  return {
    viewBox: `0 0 ${VIEW} ${VIEW}`,
    width: VIEW,
    height: VIEW,
    root: g('root', [100, 186], nodes),
    colors: puffColors(variant),
  };
}

/** Depth-first list of every shape in a scene (handy for tests and exporters). */
export function puffShapes(scene: PuffScene): PuffShape[] {
  const out: PuffShape[] = [];
  const walk = (n: PuffNode) => {
    if (n.type === 'g') n.children.forEach(walk);
    else out.push(n);
  };
  walk(scene.root);
  return out;
}
