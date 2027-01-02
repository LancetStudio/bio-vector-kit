// Harmonize colors and strokes across heterogeneous SVG sources
// (Bioicons, TogoTV, Reactome, NIAID BioArt, Servier SMART) into a single
// cohesive journal aesthetic (BioRender / Nature Reviews / Cell / NSFC / Grayscale).
// Preserves alpha transparency (rgba/hsla/#rrggbbaa), respects strength=0, and isolates strokeColor.

import { readFileSync } from 'node:fs';
import { getThemesPath } from './paths.mjs';

let cachedThemes = null;
export function loadThemes() {
  if (!cachedThemes) {
    cachedThemes = JSON.parse(readFileSync(getThemesPath(), 'utf8'));
  }
  return cachedThemes;
}

const NAMED_COLORS = {
  black: [0, 0, 0, 1],
  white: [255, 255, 255, 1],
  red: [255, 0, 0, 1],
  green: [0, 128, 0, 1],
  blue: [0, 0, 255, 1],
  yellow: [255, 255, 0, 1],
  cyan: [0, 255, 255, 1],
  magenta: [255, 0, 255, 1],
  orange: [255, 165, 0, 1],
  purple: [128, 0, 128, 1],
  pink: [255, 192, 203, 1],
  gray: [128, 128, 128, 1],
  grey: [128, 128, 128, 1],
  navy: [0, 0, 128, 1],
  teal: [0, 128, 128, 1],
  maroon: [128, 0, 0, 1],
  olive: [128, 128, 0, 1],
  lime: [0, 255, 0, 1],
  silver: [192, 192, 192, 1],
  brown: [165, 42, 42, 1],
  coral: [255, 127, 80, 1],
  gold: [255, 215, 0, 1],
};

function parseAlpha(val) {
  if (val === undefined || val === null || val === '') return 1;
  const s = String(val).trim();
  const n = s.endsWith('%') ? parseFloat(s) / 100 : parseFloat(s);
  if (!Number.isFinite(n)) return 1;
  return Math.max(0, Math.min(1, n));
}

export function parseColor(str) {
  if (!str) return null;
  const s = String(str).trim().toLowerCase();
  if (s === 'none' || s === 'transparent' || s === 'currentcolor' || s.startsWith('url(')) {
    return null;
  }
  if (NAMED_COLORS[s]) return [...NAMED_COLORS[s]];
  const hex = s.match(/^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (hex) {
    let h = hex[1];
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2] + 'ff';
    else if (h.length === 4) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
    else if (h.length === 6) h = h + 'ff';
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
      parseInt(h.slice(6, 8), 16) / 255,
    ];
  }
  const rgb = s.match(/^rgba?\(\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (rgb) {
    const conv = (v) => Math.max(0, Math.min(255, v.endsWith('%') ? Math.round((parseFloat(v) / 100) * 255) : Math.round(parseFloat(v))));
    return [conv(rgb[1]), conv(rgb[2]), conv(rgb[3]), parseAlpha(rgb[4])];
  }
  return null;
}

export function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h *= 60;
  }
  return [h, s, l];
}

function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(1, s));
  l = Math.max(0, Math.min(1, l));
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

export function hslToHex(h, s, l) {
  const [r, g, b] = hslToRgb(h, s, l);
  const hex = (v) => v.toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

function formatWithAlpha(hexColor, alpha) {
  if (alpha === undefined || alpha >= 0.999) return hexColor;
  const parsed = parseColor(hexColor);
  if (!parsed) return hexColor;
  const a = +Math.max(0, Math.min(1, alpha)).toFixed(3);
  return `rgba(${parsed[0]},${parsed[1]},${parsed[2]},${a})`;
}

function mapColorToTheme(rgba, theme, options = {}) {
  const alpha = rgba.length >= 4 ? rgba[3] : 1;
  const [h, s, l] = rgbToHsl(rgba[0], rgba[1], rgba[2]);

  // Preserve pure white / near-white highlights and near-black outlines cleanly (keeping alpha!)
  if (l > 0.96 && s < 0.15) return formatWithAlpha('#ffffff', alpha);
  if (l < 0.14 && s < 0.25) return formatWithAlpha(theme.ink || '#2B3440', alpha);

  if (theme.grayscale) {
    const [lMin, lMax] = theme.lightRange || [0.22, 0.9];
    const nl = lMin + l * (lMax - lMin);
    return formatWithAlpha(hslToHex(0, 0, nl), alpha);
  }

  // Optional monochrome tint: shift all chromatic colors to one target hue while preserving shading gradients!
  if (options.tint) {
    const tintRgb = parseColor(options.tint);
    if (tintRgb) {
      const [th, ts] = rgbToHsl(tintRgb[0], tintRgb[1], tintRgb[2]);
      if (s < 0.08) {
        return formatWithAlpha(hslToHex(th, Math.min(s, 0.08), l), alpha);
      }
      const ns = Math.min(ts * 1.1, Math.max(0.18, s * 0.85));
      return formatWithAlpha(hslToHex(th, ns, Math.max(0.22, Math.min(0.92, l))), alpha);
    }
  }

  const strength = options.strength ?? 0.65;
  if (strength <= 0) {
    const origHex = `#${rgba[0].toString(16).padStart(2, '0')}${rgba[1].toString(16).padStart(2, '0')}${rgba[2].toString(16).padStart(2, '0')}`;
    return formatWithAlpha(origHex, alpha);
  }

  // Neutral grays: gently harmonize into theme slate
  if (s < 0.1) {
    return formatWithAlpha(hslToHex(215, 0.08, Math.max(0.2, Math.min(0.94, l))), alpha);
  }

  // Hue-band harmonization: softly pull garish primary colors toward the journal theme
  // while preserving gradient luminance stops so 2.5D shading stays completely intact!
  const band = (theme.hueMap || []).find((b) => h >= b.from[0] && h <= b.from[1]);
  if (!band) return formatWithAlpha(hslToHex(h, Math.min(s, theme.satCap ?? 0.55), l), alpha);

  const targetRgb = parseColor(band.to);
  if (!targetRgb) return formatWithAlpha(hslToHex(h, Math.min(s, theme.satCap ?? 0.55), l), alpha);
  const [th, ts] = rgbToHsl(targetRgb[0], targetRgb[1], targetRgb[2]);

  // Shortest-arc hue blend
  let dh = th - h;
  if (dh > 180) dh -= 360;
  if (dh < -180) dh += 360;
  const nh = h + dh * strength;
  const ns = Math.min(theme.satCap ?? 0.55, s * (1 - strength) + ts * strength);
  const [lMin, lMax] = theme.lightRange || [0.28, 0.90];
  const nl = Math.max(lMin * 0.8, Math.min(lMax * 1.05, l));
  return formatWithAlpha(hslToHex(nh, ns, nl), alpha);
}

/**
 * Harmonize an SVG string to a named journal theme, custom tint, or stroke override.
 * Preserves linear/radial gradients AND alpha transparency (`rgba()` / `#rrggbbaa`).
 * Setting only `strokeColor` (without `palette` or `tint`) modifies strokes only and preserves fills.
 */
export function recolorSvg(svgText, options = {}) {
  const { palette, tint, strength = 0.65, strokeColor, colorMap } = options;
  if (!palette && !tint && !strokeColor && !colorMap) return svgText;

  const hasPaletteOrTint = Boolean(palette || tint);
  const themes = loadThemes();
  const theme = typeof palette === 'string'
    ? themes[palette] || themes.biorender
    : (palette && typeof palette === 'object' ? palette : themes.biorender);

  const convert = (rawVal, attrName) => {
    const trimmed = String(rawVal).trim();
    if (colorMap) {
      const low = trimmed.toLowerCase();
      for (const [k, v] of Object.entries(colorMap)) {
        if (k.toLowerCase() === low) return v;
      }
    }
    if (strokeColor && attrName === 'stroke') {
      const parsed = parseColor(trimmed);
      if (parsed) return formatWithAlpha(strokeColor, parsed[3]);
    }
    // If caller ONLY passed strokeColor (or colorMap) without palette/tint, leave non-matching colors untouched
    if (!hasPaletteOrTint) return rawVal;
    const rgba = parseColor(trimmed);
    if (!rgba) return rawVal;
    return mapColorToTheme(rgba, theme, { tint, strength });
  };

  let out = svgText;

  // 1. XML presentation attributes: fill, stroke, stop-color
  out = out.replace(
    /\b(fill|stroke|stop-color)\s*=\s*(["'])([^"']+)\2/gi,
    (_m, attr, q, val) => `${attr}=${q}${convert(val, attr.toLowerCase())}${q}`
  );

  // 2. Inline style="..." and <style> blocks
  out = out.replace(
    /\b(fill|stroke|stop-color)\s*:\s*([^;}"']+)/gi,
    (_m, prop, val) => `${prop}:${convert(val, prop.toLowerCase())}`
  );

  return out;
}
