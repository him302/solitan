'use client';

import { resolveMascotView, type MascotState } from '@soliton/mascot';
import { adminColors as C } from '@soliton/design-tokens';
import { usePrefersReducedMotion } from '../../lib/hooks';

export interface PuffProps {
  state?: MascotState;
  size?: number;
  /** Overrides the default accessible label for the state. */
  label?: string;
  /** Purely decorative uses (next to text that already says the same thing). */
  decorative?: boolean;
}

/**
 * Puff, the Soliton mascot, drawn as inline SVG for the web admin. The state vocabulary,
 * labels and motion rules come from @soliton/mascot's view model; only the artwork is
 * web-specific. The mobile placeholder glyph is intentionally not used here.
 */
export function Puff({ state = 'idle', size = 96, label, decorative = false }: PuffProps) {
  const reducedMotion = usePrefersReducedMotion();
  const view = resolveMascotView(state, { reducedMotion, label });

  const happy = view.tone === 'positive' || view.state === 'greeting';
  const concerned = view.tone === 'attention' || view.tone === 'negative';
  const looking = view.state === 'searching' || view.state === 'waiting';

  return (
    <svg
      className="puff"
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : view.label}
      aria-hidden={decorative ? true : undefined}
      data-animated={view.animated}
      data-state={view.state}
    >
      {/* soft floor shadow */}
      <ellipse cx="60" cy="110" rx="30" ry="5" fill={C.inkOnPastel} opacity="0.22" />
      <g className="puff__body">
        {/* tuft */}
        <path
          d="M55 20c-2-8 4-12 7-9 1-5 8-4 7 2"
          fill="none"
          stroke={C.teal}
          strokeWidth="4"
          strokeLinecap="round"
        />
        {/* body */}
        <path
          d="M60 18c26 0 42 20 42 46 0 26-18 42-42 42S18 90 18 64c0-26 16-46 42-46z"
          fill={C.mint}
        />
        {/* belly */}
        <path
          d="M60 58c16 0 26 10 26 24 0 12-11 20-26 20S34 94 34 82c0-14 10-24 26-24z"
          fill={C.cream}
        />
        {/* wing */}
        <path className="puff__wing" d="M24 66c-8 2-12 10-9 16 5-1 11-5 14-10z" fill={C.teal} />
        <path d="M96 66c8 2 12 10 9 16-5-1-11-5-14-10z" fill={C.teal} />
        {/* cheeks */}
        <ellipse cx="38" cy="60" rx="6" ry="4" fill={C.coral} opacity="0.75" />
        <ellipse cx="82" cy="60" rx="6" ry="4" fill={C.coral} opacity="0.75" />
        {/* eyes */}
        {happy ? (
          <g fill="none" stroke={C.inkOnPastel} strokeWidth="3.4" strokeLinecap="round">
            <path d="M40 50q5-6 10 0" />
            <path d="M70 50q5-6 10 0" />
          </g>
        ) : (
          <g fill={C.inkOnPastel}>
            <circle cx={looking ? 48 : 45} cy="50" r="4.6" />
            <circle cx={looking ? 78 : 75} cy="50" r="4.6" />
            <circle cx={looking ? 49.5 : 46.5} cy="48.5" r="1.5" fill={C.ink} />
            <circle cx={looking ? 79.5 : 76.5} cy="48.5" r="1.5" fill={C.ink} />
          </g>
        )}
        {concerned ? (
          <g fill="none" stroke={C.inkOnPastel} strokeWidth="2.4" strokeLinecap="round">
            <path d="M39 40l9 3" />
            <path d="M81 40l-9 3" />
          </g>
        ) : null}
        {/* beak */}
        <path
          d="M54 58l6 7 6-7z"
          fill={C.coral}
          stroke={C.inkOnPastel}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
