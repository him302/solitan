import { adminColors, adminPastels, generateAdminCss } from './admin';
import { contrastRatio } from './index';

describe('admin tokens', () => {
  it('meets WCAG AA for body text on every panel and the page', () => {
    for (const bg of [adminColors.surface, adminColors.surface2, adminColors.bg]) {
      expect(contrastRatio(adminColors.ink, bg)).toBeGreaterThanOrEqual(4.5);
    }
    for (const bg of [adminColors.surface, adminColors.surface2]) {
      expect(contrastRatio(adminColors.inkMuted, bg)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('meets WCAG AA for dark ink on every pastel card fill', () => {
    for (const pastel of adminPastels) {
      expect(contrastRatio(adminColors.inkOnPastel, adminColors[pastel])).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(
        contrastRatio(adminColors.inkOnPastelMuted, adminColors[pastel]),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps white text readable on the green brand fill, and green text on white', () => {
    expect(contrastRatio(adminColors.onBrand, adminColors.brand)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(adminColors.brandStrong, adminColors.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(adminColors.focus, adminColors.surface)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(adminColors.focus, adminColors.lavender)).toBeGreaterThanOrEqual(3);
  });

  it('keeps status colours readable on panels', () => {
    for (const key of [
      'success',
      'warning',
      'danger',
      'info',
      'neutral',
      'brand',
      'brandStrong',
    ] as const) {
      expect(contrastRatio(adminColors[key], adminColors.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(adminColors[key], adminColors.surface2)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('emits CSS variables and a reduced-motion override', () => {
    const css = generateAdminCss();
    expect(css).toContain('--sl-color-bg: #F4F6F5;');
    expect(css).toContain('--sl-color-ink-on-pastel: #18211C;');
    expect(css).toContain('--sl-color-on-brand: #FFFFFF;');
    expect(css).toContain('--sl-space-4: 16px;');
    expect(css).toContain('--sl-radius-lg: 22px;');
    expect(css).toContain('--sl-shadow-md:');
    expect(css).toContain('prefers-reduced-motion: reduce');
  });
});
