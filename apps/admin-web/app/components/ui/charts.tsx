'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Lightweight hand-rolled SVG charts (no chart library). Each chart:
 *  - renders at the container's real pixel width (labels never shrink to illegibility),
 *  - has a per-mark hover/focus tooltip,
 *  - ships a visually-hidden data table so screen-reader users get the same numbers,
 *  - colours series from the validated --sl-chart-* tokens in fixed order.
 */

export const SERIES = [
  'var(--sl-chart-1)',
  'var(--sl-chart-2)',
  'var(--sl-chart-3)',
  'var(--sl-chart-4)',
] as const;

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry!.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

function niceMax(value: number): number {
  if (value <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(value));
  const n = value / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  const max = step * pow;
  // Even maxima keep the half-way gridline on a whole number (counts are integers).
  return max % 2 === 0 ? max : max + 1;
}

function Tooltip({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return (
    <div
      role="presentation"
      style={{
        position: 'absolute',
        left: x,
        top: y,
        transform: 'translate(-50%, calc(-100% - 10px))',
        pointerEvents: 'none',
        background: 'var(--sl-color-cream)',
        color: 'var(--sl-color-ink-on-pastel)',
        borderRadius: 10,
        padding: '8px 10px',
        fontSize: 12,
        lineHeight: 1.35,
        boxShadow: 'var(--sl-shadow-md)',
        whiteSpace: 'nowrap',
        zIndex: 5,
      }}
    >
      {children}
    </div>
  );
}

export interface BarSeries {
  name: string;
  values: number[];
}

/** Grouped vertical bars over categories (e.g. days). One y-axis only. */
export function BarChart({
  title,
  categories,
  series,
  height = 220,
  formatValue = (v) => v.toLocaleString('en-IN'),
}: {
  title: string;
  categories: string[];
  series: BarSeries[];
  height?: number;
  formatValue?: (v: number) => string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<{ c: number; s: number } | null>(null);

  const pad = { top: 12, right: 8, bottom: 28, left: 34 };
  const innerW = Math.max(0, width - pad.left - pad.right);
  const innerH = height - pad.top - pad.bottom;
  const max = niceMax(Math.max(0, ...series.flatMap((s) => s.values)));
  const ticks = [0, max / 2, max];
  const groupW = categories.length ? innerW / categories.length : 0;
  const gap = 2;
  const barW = Math.max(
    3,
    Math.min(28, (groupW * 0.7 - gap * (series.length - 1)) / series.length),
  );
  const groupBarsW = barW * series.length + gap * (series.length - 1);
  // Show every label when there is room, otherwise thin them out.
  const labelEvery = Math.max(
    1,
    Math.ceil(categories.length / Math.max(1, Math.floor(innerW / 54))),
  );

  const bar = (ci: number, si: number) => {
    const v = series[si]!.values[ci] ?? 0;
    const h = (v / max) * innerH;
    const x = pad.left + ci * groupW + (groupW - groupBarsW) / 2 + si * (barW + gap);
    return { v, h, x, y: pad.top + innerH - h };
  };

  return (
    <figure style={{ margin: 0 }}>
      <div
        ref={ref}
        style={{ position: 'relative', width: '100%' }}
        onMouseLeave={() => setHover(null)}
      >
        {width > 0 ? (
          <svg className="chart" width={width} height={height} aria-hidden="true">
            {ticks.map((t) => {
              const y = pad.top + innerH - (t / max) * innerH;
              return (
                <g key={t}>
                  <line
                    className="chart__grid"
                    x1={pad.left}
                    x2={width - pad.right}
                    y1={y}
                    y2={y}
                  />
                  <text className="chart__axis" x={pad.left - 8} y={y + 4} textAnchor="end">
                    {formatValue(t)}
                  </text>
                </g>
              );
            })}
            {categories.map((cat, ci) => (
              <g key={cat}>
                {series.map((s, si) => {
                  const b = bar(ci, si);
                  const r = Math.min(4, barW / 2, b.h);
                  const active = hover?.c === ci && hover.s === si;
                  return (
                    <g key={s.name}>
                      {b.h > 0 ? (
                        <path
                          d={`M${b.x},${b.y + b.h} V${b.y + r} Q${b.x},${b.y} ${b.x + r},${b.y} H${b.x + barW - r} Q${b.x + barW},${b.y} ${b.x + barW},${b.y + r} V${b.y + b.h} Z`}
                          fill={SERIES[si % SERIES.length]}
                          opacity={hover && !active ? 0.55 : 1}
                        />
                      ) : null}
                      {/* oversized hit target */}
                      <rect
                        x={b.x - gap / 2}
                        y={pad.top}
                        width={barW + gap}
                        height={innerH}
                        fill="transparent"
                        onMouseEnter={() => setHover({ c: ci, s: si })}
                      />
                    </g>
                  );
                })}
                {ci % labelEvery === 0 ? (
                  <text
                    className="chart__axis"
                    x={pad.left + ci * groupW + groupW / 2}
                    y={height - 8}
                    textAnchor="middle"
                  >
                    {cat}
                  </text>
                ) : null}
              </g>
            ))}
            <line
              className="chart__grid"
              x1={pad.left}
              x2={width - pad.right}
              y1={pad.top + innerH}
              y2={pad.top + innerH}
              style={{ stroke: 'var(--sl-color-line-strong)' }}
            />
          </svg>
        ) : (
          <div style={{ height }} />
        )}
        {hover && width > 0 ? (
          <Tooltip x={bar(hover.c, hover.s).x + barW / 2} y={bar(hover.c, hover.s).y}>
            <strong>{categories[hover.c]}</strong>
            <br />
            {series[hover.s]!.name}:{' '}
            <strong className="num">{formatValue(bar(hover.c, hover.s).v)}</strong>
          </Tooltip>
        ) : null}
      </div>
      {series.length > 1 ? (
        <ul className="legend" aria-hidden="true">
          {series.map((s, i) => (
            <li key={s.name}>
              <span className="legend__swatch" style={{ background: SERIES[i % SERIES.length] }} />
              {s.name} <strong>{formatValue(s.values.reduce((a, b) => a + b, 0))}</strong>
            </li>
          ))}
        </ul>
      ) : null}
      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Period</th>
            {series.map((s) => (
              <th key={s.name} scope="col">
                {s.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {categories.map((c, ci) => (
            <tr key={c}>
              <th scope="row">{c}</th>
              {series.map((s) => (
                <td key={s.name}>{formatValue(s.values[ci] ?? 0)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Single-series line (e.g. cumulative salons). Crosshair + tooltip on hover. */
export function LineChart({
  title,
  points,
  height = 200,
  valueLabel,
}: {
  title: string;
  points: { label: string; value: number }[];
  height?: number;
  valueLabel: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { top: 14, right: 14, bottom: 28, left: 34 };
  const innerW = Math.max(0, width - pad.left - pad.right);
  const innerH = height - pad.top - pad.bottom;
  const max = niceMax(Math.max(0, ...points.map((p) => p.value)));
  const step = points.length > 1 ? innerW / (points.length - 1) : 0;
  const xy = (i: number) => ({
    x: pad.left + (points.length > 1 ? i * step : innerW / 2),
    y: pad.top + innerH - (points[i]!.value / max) * innerH,
  });
  const path = points.map((_, i) => `${i === 0 ? 'M' : 'L'}${xy(i).x},${xy(i).y}`).join(' ');
  const area = points.length
    ? `${path} L${xy(points.length - 1).x},${pad.top + innerH} L${xy(0).x},${pad.top + innerH} Z`
    : '';
  const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(1, Math.floor(innerW / 64))));

  return (
    <figure style={{ margin: 0 }}>
      <div
        ref={ref}
        style={{ position: 'relative', width: '100%' }}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          if (!points.length || width === 0) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const x = e.clientX - rect.left - pad.left;
          const i = points.length > 1 ? Math.round(x / step) : 0;
          setHover(Math.max(0, Math.min(points.length - 1, i)));
        }}
      >
        {width > 0 ? (
          <svg className="chart" width={width} height={height} aria-hidden="true">
            {[0, max / 2, max].map((t) => {
              const y = pad.top + innerH - (t / max) * innerH;
              return (
                <g key={t}>
                  <line
                    className="chart__grid"
                    x1={pad.left}
                    x2={width - pad.right}
                    y1={y}
                    y2={y}
                  />
                  <text className="chart__axis" x={pad.left - 8} y={y + 4} textAnchor="end">
                    {t}
                  </text>
                </g>
              );
            })}
            <path d={area} fill="var(--sl-chart-1)" opacity={0.16} />
            <path
              d={path}
              fill="none"
              stroke="var(--sl-chart-1)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {points.length <= 16
              ? points.map((p, i) => (
                  <circle
                    key={`m-${p.label}`}
                    cx={xy(i).x}
                    cy={xy(i).y}
                    r={4}
                    fill="var(--sl-chart-1)"
                    stroke="var(--sl-color-surface)"
                    strokeWidth={2}
                  />
                ))
              : null}
            {points.map((p, i) =>
              i % labelEvery === 0 || i === points.length - 1 ? (
                <text
                  key={p.label}
                  className="chart__axis"
                  x={xy(i).x}
                  y={height - 8}
                  textAnchor={
                    i === points.length - 1 && points.length > 1
                      ? 'end'
                      : i === 0 && points.length > 1
                        ? 'start'
                        : 'middle'
                  }
                >
                  {p.label}
                </text>
              ) : null,
            )}
            {hover !== null ? (
              <g>
                <line
                  x1={xy(hover).x}
                  x2={xy(hover).x}
                  y1={pad.top}
                  y2={pad.top + innerH}
                  stroke="var(--sl-color-line-strong)"
                />
                <circle
                  cx={xy(hover).x}
                  cy={xy(hover).y}
                  r={5}
                  fill="var(--sl-chart-1)"
                  stroke="var(--sl-color-surface)"
                  strokeWidth={2}
                />
              </g>
            ) : null}
          </svg>
        ) : (
          <div style={{ height }} />
        )}
        {hover !== null && width > 0 ? (
          <Tooltip x={xy(hover).x} y={xy(hover).y}>
            <strong>{points[hover]!.label}</strong>
            <br />
            {valueLabel}: <strong className="num">{points[hover]!.value}</strong>
          </Tooltip>
        ) : null}
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {points.map((p) => (
            <tr key={p.label}>
              <th scope="row">{p.label}</th>
              <td>{p.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Horizontal breakdown bars with visible labels and values (no legend needed). */
export function BreakdownBars({
  items,
  label,
}: {
  label: string;
  items: { label: string; value: number; color?: string }[];
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="hbar" role="list" aria-label={label}>
      {items.map((item, i) => (
        <div key={item.label} className="hbar__row" role="listitem">
          <span className="hbar__label">{item.label}</span>
          <span className="hbar__track" aria-hidden>
            <span
              className="hbar__fill"
              style={{
                display: 'block',
                width: `${(item.value / max) * 100}%`,
                minWidth: item.value > 0 ? 6 : 0,
                background: item.color ?? SERIES[i % SERIES.length],
              }}
            />
          </span>
          <span className="hbar__value">{item.value.toLocaleString('en-IN')}</span>
        </div>
      ))}
    </div>
  );
}
