/**
 * Admin web tokens — "Calm Momentum" for the Soliton admin console.
 *
 * The mobile apps keep the warm light palette in `./index`. The admin console uses a
 * calmer, darker system: a near-black page, violet-tinted panels and soft pastel cards that
 * float on top. Every value the admin app styles with lives here and is emitted as CSS
 * custom properties by {@link generateAdminCss}, so components never hard-code colours,
 * spacing, radii or shadows.
 */

export const adminColors = {
  /** Page background (near-black with a violet cast). */
  bg: '#0B0912',
  /** Slightly deeper wash used behind the main column on wide screens. */
  bgDeep: '#07060C',
  /** Panels (sidebar, header, tables). */
  surface: '#15111F',
  /** Secondary panel / raised row. */
  surface2: '#1D1829',
  /** Tertiary panel / hover. */
  surface3: '#282138',
  /** Hairlines on dark surfaces. */
  line: '#2E2742',
  lineStrong: '#4B3F6B',

  /** Primary text on dark surfaces and on the page. */
  ink: '#F6F3FF',
  /** Secondary text on dark surfaces. */
  inkMuted: '#B8AFD3',
  /** Text that sits on pastel cards and filled buttons. */
  inkOnPastel: '#140E24',
  /** Secondary text on pastel cards. */
  inkOnPastelMuted: '#3A2E5A',

  /** Brand violet: primary buttons, active nav, focus accents. */
  brand: '#A98BFA',
  brandStrong: '#C3B2FD',
  lavender: '#DCD0FF',
  coral: '#F49AC1',
  coralStrong: '#F7B4D2',
  cream: '#EFE9FF',
  sky: '#BAC8FF',
  butter: '#F6D37A',

  /** Status colours, tuned for text on dark surfaces (all >= 4.5:1 on `surface`). */
  success: '#86E0A8',
  warning: '#F4C66B',
  danger: '#F79AAE',
  info: '#B3C2FF',
  neutral: '#B8AFD3',

  /** Focus ring — high contrast against both dark panels and pastel cards. */
  focus: '#E9DEFF',
  focusOnPastel: '#140E24',

  /** Scrim behind dialogs and drawers. */
  scrim: 'rgba(5, 3, 10, 0.76)',
} as const;

export type AdminColorKey = keyof typeof adminColors;

/**
 * Categorical chart series, in fixed order (never cycled). Validated on the dark panel
 * surface for lightness band, chroma, colour-vision-deficiency separation (adjacent
 * pairs, deltaE >= 8) and >= 3:1 contrast. Series 1 is always the primary measure.
 */
export const adminChartSeries = ['#8B5CF6', '#2AA39D', '#C29028', '#E0628F'] as const;

/** Pastel card fills. Text on these always uses `inkOnPastel`. */
export const adminPastels = ['lavender', 'cream', 'coral', 'sky', 'butter', 'brand'] as const;
export type AdminPastel = (typeof adminPastels)[number];

/** 4px spacing scale. */
export const adminSpacing = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  7: 32,
  8: 40,
  9: 48,
  10: 64,
} as const;

/** Corner radii — generous and rounded. */
export const adminRadius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
} as const;

/** Layered, soft shadows for the floating-card look. */
export const adminShadow = {
  none: 'none',
  sm: '0 1px 2px rgba(3, 14, 17, 0.28), 0 2px 6px rgba(3, 14, 17, 0.18)',
  md: '0 4px 10px rgba(3, 14, 17, 0.26), 0 12px 28px rgba(3, 14, 17, 0.22)',
  lg: '0 10px 24px rgba(3, 14, 17, 0.30), 0 28px 60px rgba(3, 14, 17, 0.30)',
  /** Stacked "floating card" offset used behind hero cards. */
  float: '0 18px 40px rgba(3, 14, 17, 0.34), 0 2px 0 rgba(255, 255, 255, 0.04) inset',
} as const;

export interface AdminTypeStyle {
  readonly size: number;
  readonly line: number;
  readonly weight: 400 | 500 | 600 | 700 | 800;
  readonly tracking?: number;
}

/** Type scale (px). */
export const adminType = {
  display: { size: 34, line: 40, weight: 700, tracking: -0.4 },
  h1: { size: 28, line: 34, weight: 700, tracking: -0.3 },
  h2: { size: 20, line: 26, weight: 600, tracking: -0.1 },
  h3: { size: 16, line: 22, weight: 600 },
  body: { size: 15, line: 22, weight: 400 },
  small: { size: 13, line: 18, weight: 500 },
  micro: { size: 12, line: 16, weight: 600, tracking: 0.3 },
  metric: { size: 32, line: 36, weight: 700, tracking: -0.5 },
} as const satisfies Record<string, AdminTypeStyle>;

export const adminFont = {
  ui: "Inter, 'Segoe UI', system-ui, -apple-system, Roboto, 'Helvetica Neue', Arial, sans-serif",
  mono: "'JetBrains Mono', 'Cascadia Code', Consolas, 'SFMono-Regular', Menlo, monospace",
} as const;

/** Motion (ms). Collapsed to 0 by the generated CSS under prefers-reduced-motion. */
export const adminMotion = {
  fast: 120,
  base: 200,
  slow: 320,
  easing: 'cubic-bezier(0.2, 0, 0, 1)',
} as const;

/** Layout breakpoints (px, min-width). */
export const adminBreakpoints = {
  /** Tablet: collapsible rail navigation. */
  md: 768,
  /** Desktop: full sidebar. */
  lg: 1100,
  xl: 1440,
} as const;

export const adminLayout = {
  sidebarWidth: 248,
  railWidth: 84,
  headerHeight: 72,
  bottomNavHeight: 68,
  contentMaxWidth: 1320,
  touchTarget: 44,
} as const;

function kebab(key: string): string {
  return key.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

/** Builds the admin stylesheet of CSS custom properties. */
export function generateAdminCss(): string {
  const lines: string[] = [];
  for (const [k, v] of Object.entries(adminColors)) lines.push(`  --sl-color-${kebab(k)}: ${v};`);
  adminChartSeries.forEach((v, i) => lines.push(`  --sl-chart-${i + 1}: ${v};`));
  for (const [k, v] of Object.entries(adminSpacing)) lines.push(`  --sl-space-${k}: ${v}px;`);
  for (const [k, v] of Object.entries(adminRadius)) lines.push(`  --sl-radius-${k}: ${v}px;`);
  for (const [k, v] of Object.entries(adminShadow)) lines.push(`  --sl-shadow-${k}: ${v};`);
  for (const [k, v] of Object.entries(adminType)) {
    const style = v as AdminTypeStyle;
    lines.push(`  --sl-text-${k}-size: ${style.size}px;`);
    lines.push(`  --sl-text-${k}-line: ${style.line}px;`);
    lines.push(`  --sl-text-${k}-weight: ${style.weight};`);
    lines.push(`  --sl-text-${k}-tracking: ${style.tracking ?? 0}px;`);
  }
  lines.push(`  --sl-font-ui: ${adminFont.ui};`);
  lines.push(`  --sl-font-mono: ${adminFont.mono};`);
  lines.push(`  --sl-motion-fast: ${adminMotion.fast}ms;`);
  lines.push(`  --sl-motion-base: ${adminMotion.base}ms;`);
  lines.push(`  --sl-motion-slow: ${adminMotion.slow}ms;`);
  lines.push(`  --sl-motion-easing: ${adminMotion.easing};`);
  for (const [k, v] of Object.entries(adminLayout))
    lines.push(`  --sl-layout-${kebab(k)}: ${v}px;`);

  return `/* Generated by @soliton/design-tokens (admin) — do not edit by hand. */
:root {
  color-scheme: dark;
${lines.join('\n')}
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --sl-motion-fast: 0ms;
    --sl-motion-base: 0ms;
    --sl-motion-slow: 0ms;
  }
}
`;
}
