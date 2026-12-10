/**
 * Admin web tokens for the Soliton admin console: fresh green on white.
 *
 * A light page, white panels, soft green-tinted rows and one confident green for primary
 * actions (white text on it). Pastel cards stay as calm accents. Every value the admin app
 * styles with lives here and is emitted as CSS custom properties by
 * {@link generateAdminCss}, so components never hard-code colours, spacing, radii or shadows.
 */

export const adminColors = {
  /** Page background (very light green-grey). */
  bg: '#F4F6F5',
  /** Slightly deeper wash used behind the main column on wide screens. */
  bgDeep: '#EDF1EE',
  /** Panels (sidebar, header, tables). */
  surface: '#FFFFFF',
  /** Secondary panel / raised row. */
  surface2: '#F4F7F5',
  /** Tertiary panel / hover. */
  surface3: '#E9EFEB',
  /** Hairlines. */
  line: '#E2E8E4',
  lineStrong: '#C5D0C9',

  /** Primary text on panels and the page. */
  ink: '#18211C',
  /** Secondary text on panels. */
  inkMuted: '#5E6B63',
  /** Text that sits on pastel cards. */
  inkOnPastel: '#18211C',
  /** Secondary text on pastel cards. */
  inkOnPastelMuted: '#46534B',

  /** Brand green: primary buttons, active nav, selected segments (white text on it). */
  brand: '#2F7A4F',
  /** Darker green for green text and links on white. */
  brandStrong: '#25643F',
  /** Text and icons on a brand-green fill. */
  onBrand: '#FFFFFF',
  /** Pale green pastel (key kept as "lavender" so existing classes keep working). */
  lavender: '#E3F1E8',
  coral: '#FCE4DC',
  coralStrong: '#F7C9B9',
  cream: '#F6F4EC',
  sky: '#E1EDF7',
  butter: '#FBF0CF',
  /** Rating stars (graphic, not text). */
  star: '#D99A1E',

  /** Status colours, tuned for text on white panels (all >= 4.5:1 on `surface`). */
  success: '#1F7A38',
  warning: '#8A5300',
  danger: '#B3261E',
  info: '#1F56C4',
  neutral: '#5E6B63',

  /** Focus ring — high contrast against white panels, pastel cards and the green fill. */
  focus: '#1D5C39',
  focusOnPastel: '#18211C',

  /** Scrim behind dialogs and drawers. */
  scrim: 'rgba(16, 24, 20, 0.45)',
} as const;

export type AdminColorKey = keyof typeof adminColors;

/**
 * Categorical chart series, in fixed order (never cycled). Validated on the white panel
 * surface for lightness band, chroma, colour-vision-deficiency separation (adjacent
 * pairs, deltaE >= 8) and >= 3:1 contrast. Series 1 is always the primary measure.
 */
export const adminChartSeries = ['#2F7A4F', '#3B6FD4', '#C2780A', '#C2457E'] as const;

/**
 * Pastel card fills. Text on these always uses `inkOnPastel`. (The green `brand` card is
 * a solid fill instead, with `onBrand` text.)
 */
export const adminPastels = ['lavender', 'cream', 'coral', 'sky', 'butter'] as const;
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
  sm: '0 1px 2px rgba(16, 24, 20, 0.06), 0 2px 6px rgba(16, 24, 20, 0.05)',
  md: '0 4px 10px rgba(16, 24, 20, 0.06), 0 12px 28px rgba(16, 24, 20, 0.08)',
  lg: '0 10px 24px rgba(16, 24, 20, 0.08), 0 28px 60px rgba(16, 24, 20, 0.12)',
  /** Stacked "floating card" offset used behind hero cards. */
  float: '0 18px 40px rgba(16, 24, 20, 0.10), 0 2px 0 rgba(255, 255, 255, 0.6) inset',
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
