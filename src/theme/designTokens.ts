export const DESIGN_TOKENS = {
  colors: {
    background: '#0b1326',
    surface: '#131d36',
    primaryAccent: '#8ed5ff',
    primaryButton: '#38bdf8',
    success: '#56e5a9',
    error: '#ffb4ab',
    textPrimary: '#f8fafc',
    textMuted: '#cbd5e1',
  },
  typography: {
    headingFont: 'BricolageGrotesque',
    bodyFont: 'DMSans',
  },
  accessibility: {
    minTouchTargetDp: 48,
    minWcagAAContrast: 4.5,
  },
} as const;

function hexToLinear(channel: number): number {
  const srgb = channel / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

/** Computes relative luminance (0..1) per WCAG 2.1 specification. */
export function getRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return 0.2126 * hexToLinear(r) + 0.7152 * hexToLinear(g) + 0.0722 * hexToLinear(b);
}

/** Computes WCAG 2.1 contrast ratio between two hex colors. */
export function getContrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = getRelativeLuminance(foregroundHex);
  const l2 = getRelativeLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}
