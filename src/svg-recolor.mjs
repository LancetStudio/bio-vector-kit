// Harmonize colors and strokes across heterogeneous SVG sources
// (Bioicons, TogoTV, Reactome, NIAID BioArt, Servier SMART) into a single
// cohesive journal aesthetic (BioRender / Nature Reviews / Cell / NSFC / Grayscale).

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
  black: [0, 0, 0],
  white: [255, 255, 255],
  red: [255, 0, 0],
  green: [0, 128, 0],
  blue: [0, 0, 255],
  yellow: [255, 255, 0],
  cyan: [0, 255, 255],
  magenta: [255, 0, 255],
  orange: [255, 165, 0],
  purple: [128, 0, 128],
  pink: [255, 192, 203],
  gray: [128, 128, 128],
  grey: [128, 128, 128],
  navy: [0, 0, 128],
  teal: [0, 128, 128],
  maroon: [128, 0, 0],
  olive: [128, 128, 0],
  lime: [0, 255, 0],
  silver: [192, 192, 192],
  brown: [165, 42, 42],
  coral: [255, 127, 80],
  gold: [255, 215, 0],
};

export function parseColor(str) {
  if (!str) return null;
  const s = String(str).trim().toLowerCase();
  if (s === 'none' || s === 'transparent' || s === 'currentcolor' || s.startsWith('url(')) {
    return null;
  }
  if (NAMED_COLORS[s]) return NAMED_COLORS[s];
  const hex = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (hex) {
    let h = hex[1];
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
    ];
  }
  const rgb = s.match(/^rgba?\(\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)/);
  if (rgb) {
    const conv = (v) => (v.endsWith('%') ? Math.round((parseFloat(v) / 100) * 255) : Math.round(parseFloat(v)));
    return [conv(rgb[1]), conv(rgb[2]), conv(rgb[3])];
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

export function hslToHex(h, s, l) {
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
  const hex = (v) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

function mapColorToTheme(rgb, theme, options = {}) {
  const [h, s, l] = rgbToHsl(rgb[0], rgb[1], rgb[2]);

  // Preserve pure white / near-white highlights and near-black outlines cleanly
  if (l > 0.96 && s < 0.15) return '#ffffff';
  if (l < 0.14 && s < 0.25) return theme.ink || '#2B3440';

  if (theme.grayscale) {
    const [lMin, lMax] = theme.lightRange || [0.22, 0.9];
    const nl = lMin + l * (lMax - lMin);
    return hslToHex(0, 0, nl);
  }

  // Optional monochrome tint: shift all chromatic colors to one target hue while preserving shading gradients!
  if (options.tint) {
    const tintRgb = parseColor(options.tint);
    if (tintRgb) {
      const [th, ts] = rgbToHsl(tintRgb[0], tintRgb[1], tintRgb[2]);
      if (s < 0.08) {
        // Keep neutral greys neutral, slightly warmed/cooled
        return hslToHex(th, Math.min(s, 0.08), l);
      }
      const ns = Math.min(ts * 1.1, Math.max(0.18, s * 0.85));
      return hslToHex(th, ns, Math.max(0.22, Math.min(0.92, l)));
    }
  }

  // Neutral grays: gently harmonize into theme slate
  if (s < 0.1) {
    return hslToHex(215, 0.08, Math.max(0.2, Math.min(0.94, l)));
  }

  // Hue-band harmonization: softly pull garish primary colors toward the journal theme
  // while preserving gradient luminance stops so 2.5D shading stays completely intact!
  const strength = options.strength ?? 0.65;
  const band = (theme.hueMap || []).find((b) => h >= b.from[0] && h <= b.from[1]);
  if (!band) return hslToHex(h, Math.min(s, theme.satCap ?? 0.55), l);

  const targetRgb = parseColor(band.to);
  if (!targetRgb) return hslToHex(h, Math.min(s, theme.satCap ?? 0.55), l);
  const [th, ts] = rgbToHsl(targetRgb[0], targetRgb[1], targetRgb[2]);

  // Shortest-arc hue blend
  let dh = th - h;
  if (dh > 180) dh -= 360;
  if (dh < -180) dh += 360;
  const nh = h + dh * strength;
  const ns = Math.min(theme.satCap ?? 0.55, s * (1 - strength) + ts * strength);
  const [lMin, lMax] = theme.lightRange || [0.28, 0.90];
  // Gently compress extreme lightness only slightly to preserve 3D highlight/shadow contrast
  const nl = Math.max(lMin * 0.8, Math.min(lMax * 1.05, l));
  return hslToHex(nh, ns, nl);
}

/**
 * Harmonize an SVG string to a named journal theme or custom tint.
 * Preserves linear/radial gradients (mapping each stop-color proportionally),
 * never destroys white specular highlights or crisp outlines.
 */
export function recolorSvg(svgText, options = {}) {
  const { palette, tint, strength = 0.65, strokeColor, colorMap } = options;
  if (!palette && !tint && !strokeColor && !colorMap) return svgText;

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
      if (parsed) return strokeColor;
    }
    const rgb = parseColor(trimmed);
    if (!rgb) return rawVal;
    return mapColorToTheme(rgb, theme, { tint, strength });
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
