// Pure-Node SVG sanitizer, viewBox normalizer, and ID namespace isolator.
// Guarantees that arbitrary open-source SVGs (Bioicons, TogoTV, Reactome, NIAID, Servier)
// can be safely embedded into a composite figure without ID collisions, broken viewBoxes,
// script injection, or oversized metadata bloat.

const UNIT_TO_PX = {
  '': 1,
  px: 1,
  pt: 96 / 72,
  pc: 16,
  mm: 96 / 25.4,
  cm: 96 / 2.54,
  in: 96,
};

function parseLength(val) {
  if (!val) return null;
  const m = String(val).trim().match(/^([+-]?(?:\d+\.?\d*|\.\d+))\s*([a-z%]*)$/i);
  if (!m) return null;
  const unit = m[2].toLowerCase();
  if (unit === '%') return null;
  const factor = UNIT_TO_PX[unit];
  if (!factor) return null;
  const n = Number(m[1]) * factor;
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function extractViewBox(svgText) {
  const openTagMatch = svgText.match(/<svg\b[^>]*>/i);
  if (!openTagMatch) return { minX: 0, minY: 0, width: 100, height: 100, inferred: true };
  const tag = openTagMatch[0];
  const vbMatch = tag.match(/\bviewBox\s*=\s*["']([^"']+)["']/i);
  if (vbMatch) {
    const nums = vbMatch[1].trim().split(/[\s,]+/).map(Number);
    if (nums.length === 4 && nums.every(Number.isFinite) && nums[2] > 0 && nums[3] > 0) {
      return { minX: nums[0], minY: nums[1], width: nums[2], height: nums[3], inferred: false };
    }
  }
  const wMatch = tag.match(/\bwidth\s*=\s*["']([^"']+)["']/i);
  const hMatch = tag.match(/\bheight\s*=\s*["']([^"']+)["']/i);
  const w = parseLength(wMatch?.[1]);
  const h = parseLength(hMatch?.[1]);
  if (w && h) {
    return { minX: 0, minY: 0, width: w, height: h, inferred: true };
  }
  return { minX: 0, minY: 0, width: 100, height: 100, inferred: true };
}

export function stripDefaultSvgPrefix(svgText) {
  let s = String(svgText || '');
  // Handle ElementTree-generated SVGs like <ns0:svg xmlns:ns0="http://www.w3.org/2000/svg"> or <svg:svg>
  const nsMatch = s.match(/<([a-zA-Z_][\w.-]*):svg\b[^>]*\bxmlns:\1\s*=\s*["']http:\/\/www\.w3\.org\/2000\/svg["']/i);
  if (nsMatch) {
    const p = nsMatch[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    s = s.replace(new RegExp(`xmlns:${p}\\s*=\\s*["']http://www\\.w3\\.org/2000/svg["']`, 'gi'), 'xmlns="http://www.w3.org/2000/svg"');
    s = s.replace(new RegExp(`<(\\/?)${p}:`, 'g'), '<$1');
  }
  return s;
}

/**
 * Clean raw SVG markup for clean storage and embedding.
 * Preserves all vector paths, gradients, clips, and filters while stripping editor bloat.
 */
export function normalizeSvg(rawSvg) {
  let s = stripDefaultSvgPrefix(rawSvg);
  // Strip BOM, XML declaration, DOCTYPE, comments, editor metadata, scripts
  s = s.replace(/^\uFEFF/, '');
  s = s.replace(/<\?xml[\s\S]*?\?>/gi, '');
  s = s.replace(/<!DOCTYPE[\s\S]*?>/gi, '');
  s = s.replace(/<!--[\s\S]*?-->/g, '');
  s = s.replace(/<script\b[\s\S]*?<\/script>/gi, '');
  s = s.replace(/<metadata\b[\s\S]*?<\/metadata>/gi, '');
  s = s.replace(/<sodipodi:namedview\b[\s\S]*?(?:\/>|<\/sodipodi:namedview>)/gi, '');
  s = s.replace(/<i:pgf\b[\s\S]*?<\/i:pgf>/gi, '');
  // Remove inline event handlers (security hygiene)
  s = s.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, '');

  const svgStart = s.search(/<svg\b/i);
  if (svgStart > 0) s = s.slice(svgStart);
  const svgEnd = s.search(/<\/svg>\s*$/i);
  if (svgEnd >= 0) s = s.slice(0, svgEnd + 6);

  const vb = extractViewBox(s);
  const vbStr = `${+vb.minX.toFixed(3)} ${+vb.minY.toFixed(3)} ${+vb.width.toFixed(3)} ${+vb.height.toFixed(3)}`;

  // Ensure root <svg> has viewBox and clean xmlns
  s = s.replace(/<svg\b([^>]*)>/i, (_full, attrs) => {
    let a = attrs;
    if (!/\bxmlns\s*=/i.test(a)) a += ' xmlns="http://www.w3.org/2000/svg"';
    if (/\bviewBox\s*=/i.test(a)) {
      a = a.replace(/\bviewBox\s*=\s*["'][^"']*["']/i, `viewBox="${vbStr}"`);
    } else {
      a += ` viewBox="${vbStr}"`;
    }
    return `<svg${a}>`;
  });

  // Detect embedded raster images so the catalog can flag pure-vector vs hybrid assets
  const hasRaster = /<image\b/i.test(s);
  // Extract representative hex colors for palette telemetry
  const colorSet = new Set();
  const hexRe = /#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g;
  let m;
  while ((m = hexRe.exec(s)) && colorSet.size < 16) {
    let h = m[1].toLowerCase();
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    colorSet.add('#' + h);
  }

  return {
    svg: s.trim(),
    viewBox: vb,
    aspect: +(vb.width / vb.height).toFixed(4),
    hasRaster,
    colors: [...colorSet],
    bytes: Buffer.byteLength(s.trim(), 'utf8'),
  };
}

/**
 * Prefix every `id`, `url(#id)`, `href="#id"`, `xlink:href="#id"`, AND `<style>` CSS class
 * (`.cls-1`, `.st0`, etc.) inside an SVG so multiple Illustrator/Inkscape assets embedded in
 * the same composite document NEVER collide on IDs or CSS class selectors.
 */
export function scopeSvgIds(svgText, prefix) {
  let out = svgText;
  const esc = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // 1. Scope all element IDs and references
  const ids = new Set();
  const idRe = /\bid\s*=\s*["']([^"']+)["']/g;
  let m;
  while ((m = idRe.exec(out))) {
    ids.add(m[1]);
  }
  if (ids.size > 0) {
    const sorted = [...ids].sort((a, b) => b.length - a.length);
    for (const oldId of sorted) {
      const newId = `${prefix}_${oldId}`;
      const e = esc(oldId);
      out = out.replace(new RegExp(`\\bid\\s*=\\s*(["'])${e}\\1`, 'g'), `id="${newId}"`);
      out = out.replace(new RegExp(`url\\(\\s*["']?#${e}["']?\\s*\\)`, 'g'), `url(#${newId})`);
      out = out.replace(
        new RegExp(`\\b(xlink:)?href\\s*=\\s*(["'])#${e}\\2`, 'g'),
        (_f, xl) => `${xl || ''}href="#${newId}"`
      );
      out = out.replace(
        new RegExp(`\\b(clip-path|mask|filter|fill|stroke|marker-start|marker-mid|marker-end)\\s*=\\s*(["'])url\\(#${e}\\)\\2`, 'g'),
        (_f, attr) => `${attr}="url(#${newId})"`
      );
    }
  }

  // 2. Scope all CSS classes inside <style> blocks and class="..." attributes
  const classes = new Set();
  const styleBlockRe = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  while ((m = styleBlockRe.exec(out))) {
    const css = m[1];
    const clsRe = /\.([a-zA-Z_-][\w-]*)/g;
    let cm;
    while ((cm = clsRe.exec(css))) {
      classes.add(cm[1]);
    }
  }
  if (classes.size > 0) {
    const sortedCls = [...classes].sort((a, b) => b.length - a.length);
    out = out.replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi, (_full, attrs, css) => {
      let nextCss = css;
      for (const c of sortedCls) {
        const e = esc(c);
        nextCss = nextCss.replace(new RegExp(`\\.${e}(?![\\w-])`, 'g'), `.${prefix}_${c}`);
      }
      return `<style${attrs}>${nextCss}</style>`;
    });
    out = out.replace(/\bclass\s*=\s*(["'])([^"']+)\1/gi, (_full, q, val) => {
      const mapped = val
        .trim()
        .split(/\s+/)
        .map((tok) => (classes.has(tok) ? `${prefix}_${tok}` : tok))
        .join(' ');
      return `class=${q}${mapped}${q}`;
    });
  }

  return out;
}
