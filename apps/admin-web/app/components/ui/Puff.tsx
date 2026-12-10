'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  composePuff,
  resolveMascotView,
  type MascotState,
  type PuffNode,
  type PuffScene,
  type PuffShape,
} from '@soliton/mascot';
import { usePrefersReducedMotion } from '../../lib/hooks';

export interface PuffProps {
  state?: MascotState;
  size?: number;
  /** Overrides the default accessible label for the state. */
  label?: string;
  /** Purely decorative uses (next to text that already says the same thing). */
  decorative?: boolean;
  /** Hide the state's prop (clock, sparkles...). Defaults to true below 56px. */
  hideProp?: boolean;
  /** Shown instead of Puff when the mascot is switched off (e.g. the brand mark). */
  fallback?: ReactNode;
}

/**
 * ENABLE_MASCOT feature flag for the admin console (NEXT_PUBLIC_ENABLE_MASCOT). On unless
 * set to "false"/"0"/"off"/"no"; inlined at build time by Next.
 */
export const MASCOT_ENABLED = !['false', '0', 'off', 'no'].includes(
  (process.env.NEXT_PUBLIC_ENABLE_MASCOT ?? '').trim().toLowerCase(),
);

const BLINK_EVERY_MS = 4200;
const BLINK_FOR_MS = 140;

function paint(s: PuffShape, colors: PuffScene['colors']) {
  const p: Record<string, string | number | undefined> = { fill: colors[s.fill ?? 'none'] };
  if (s.stroke && s.stroke !== 'none') {
    p.stroke = colors[s.stroke];
    p.strokeWidth = s.strokeWidth ?? 1;
    p.strokeLinecap = 'round';
    p.strokeLinejoin = 'round';
  }
  if (s.opacity !== undefined) p.opacity = s.opacity;
  if (s.rotate) p.transform = `rotate(${s.rotate.angle} ${s.rotate.cx} ${s.rotate.cy})`;
  return p;
}

function draw(n: PuffNode, colors: PuffScene['colors'], key: string): ReactNode {
  if (n.type === 'g') {
    return (
      <g
        key={key}
        className={`puff__part puff__part--${n.part}`}
        style={{ transformOrigin: `${n.origin[0]}px ${n.origin[1]}px` }}
      >
        {n.children.map((c, i) => draw(c, colors, `${key}.${i}`))}
      </g>
    );
  }
  const p = paint(n, colors);
  switch (n.type) {
    case 'path':
      return <path key={key} d={n.d} {...p} />;
    case 'ellipse':
      return <ellipse key={key} cx={n.cx} cy={n.cy} rx={n.rx} ry={n.ry} {...p} />;
    case 'circle':
      return <circle key={key} cx={n.cx} cy={n.cy} r={n.r} {...p} />;
    case 'rect':
      return <rect key={key} x={n.x} y={n.y} width={n.width} height={n.height} rx={n.rx} {...p} />;
  }
}

/**
 * Puff, the Soliton mascot, drawn from the shared artwork in @soliton/mascot (the same
 * data the mobile app renders). Motion is CSS-only (see styles/components.css) and
 * switches off under prefers-reduced-motion.
 */
export function Puff({
  state = 'idle',
  size = 96,
  label,
  decorative = false,
  hideProp,
  fallback = null,
}: PuffProps) {
  const reducedMotion = usePrefersReducedMotion();
  const view = resolveMascotView(state, { reducedMotion, label, hideProp: hideProp ?? size < 56 });

  const [blinking, setBlinking] = useState(false);
  useEffect(() => {
    if (!view.blinks) return undefined;
    let off: ReturnType<typeof setTimeout> | undefined;
    const id = setInterval(() => {
      setBlinking(true);
      off = setTimeout(() => setBlinking(false), BLINK_FOR_MS);
    }, BLINK_EVERY_MS);
    return () => {
      clearInterval(id);
      if (off) clearTimeout(off);
      setBlinking(false);
    };
  }, [view.blinks]);

  const scene = useMemo(
    () =>
      composePuff({
        pose: view.pose,
        expression: blinking ? 'blink' : view.expression,
        prop: view.prop,
      }),
    [view.pose, view.expression, view.prop, blinking],
  );

  if (!MASCOT_ENABLED) return <>{fallback}</>;

  return (
    <svg
      className="puff"
      width={size}
      height={size}
      viewBox={scene.viewBox}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : view.label}
      aria-hidden={decorative ? true : undefined}
      data-animated={view.animated}
      data-motion={view.motion}
      data-state={view.puffState}
    >
      {draw(scene.root, scene.colors, 'p')}
    </svg>
  );
}
