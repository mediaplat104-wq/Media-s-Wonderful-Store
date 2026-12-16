import { BrowserSettings, ColorHarmonyMode } from '../types/browser';
import { PAGE_STYLE_CONFIGS } from '../data/presets';

export function normalizeHexColor(raw: string): string | null {
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((ch) => ch + ch)
      .join('');
    return `#${expanded.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  return null;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const norm = normalizeHexColor(hex) || '#2563EB';
  const num = parseInt(norm.slice(1), 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const { r, g, b } = hexToRgb(hex);
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const lig = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;

  let rp = 0;
  let gp = 0;
  let bp = 0;

  if (hue < 60) {
    rp = c;
    gp = x;
  } else if (hue < 120) {
    rp = x;
    gp = c;
  } else if (hue < 180) {
    gp = c;
    bp = x;
  } else if (hue < 240) {
    gp = x;
    bp = c;
  } else if (hue < 300) {
    rp = x;
    bp = c;
  } else {
    rp = c;
    bp = x;
  }

  return rgbToHex((rp + m) * 255, (gp + m) * 255, (bp + m) * 255);
}

export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export function isColorDark(hex: string): boolean {
  return getRelativeLuminance(hex) < 0.34;
}

export function adjustAccentForContrast(
  hex: string,
  againstHex = '#FFFFFF',
  minRatio = 4.5
): string {
  const norm = normalizeHexColor(hex) || '#2563EB';
  if (getContrastRatio(norm, againstHex) >= minRatio) return norm;
  const { h, s, l } = hexToHsl(norm);
  const targetDarker = getRelativeLuminance(againstHex) > 0.5;
  for (let step = 1; step <= 45; step += 1) {
    const candidateL = targetDarker ? Math.max(8, l - step * 2) : Math.min(92, l + step * 2);
    const candidate = hslToHex(h, Math.min(95, Math.max(s, 35)), candidateL);
    if (getContrastRatio(candidate, againstHex) >= minRatio) {
      return candidate;
    }
  }
  return targetDarker ? hslToHex(h, s, 26) : hslToHex(h, s, 78);
}

export interface GeneratedAccentSwatch {
  role: string;
  hex: string;
}

export function buildAccentPalette(
  baseHex: string,
  harmony: ColorHarmonyMode
): {
  primary: string;
  swatches: GeneratedAccentSwatch[];
  companion: string;
} {
  const primary = normalizeHexColor(baseHex) || '#2563EB';
  const { h, s, l } = hexToHsl(primary);

  const tint = hslToHex(h, Math.max(24, Math.round(s * 0.65)), Math.min(94, Math.max(86, l + 36)));
  const soft = hslToHex(h, Math.max(30, Math.round(s * 0.85)), Math.min(76, l + 16));
  const deep = hslToHex(h, Math.min(96, s + 6), Math.max(18, l - 14));

  let companion = hslToHex(h + 24, s, l);
  let companionLabel = 'Shift';
  if (harmony === 'monochrome') {
    companion = hslToHex(h, Math.max(18, s - 28), l > 50 ? l - 22 : l + 22);
    companionLabel = 'Muted';
  } else if (harmony === 'analogous') {
    companion = hslToHex(h + 32, Math.min(92, Math.max(45, s)), Math.min(62, Math.max(38, l)));
    companionLabel = 'Analogous';
  } else if (harmony === 'complementary') {
    companion = hslToHex(h + 180, Math.min(92, Math.max(48, s)), Math.min(58, Math.max(38, l)));
    companionLabel = 'Complement';
  } else if (harmony === 'triadic') {
    companion = hslToHex(h + 120, Math.min(92, Math.max(48, s)), Math.min(58, Math.max(38, l)));
    companionLabel = 'Triadic';
  }

  return {
    primary,
    companion,
    swatches: [
      { role: 'Tint', hex: tint },
      { role: 'Soft', hex: soft },
      { role: 'Primary', hex: primary },
      { role: 'Deep', hex: deep },
      { role: companionLabel, hex: companion },
    ],
  };
}

export function isSettingsDark(settings: Pick<BrowserSettings, 'pageStyle' | 'customTextColor'>): boolean {
  const cfg = PAGE_STYLE_CONFIGS[settings.pageStyle];
  return cfg.isDark || (settings.pageStyle === 'custom' && settings.customTextColor === '#FFFFFF');
}
