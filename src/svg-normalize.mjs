// Pure-Node SVG sanitizer, viewBox normalizer, and CSS/ID namespace isolator.
// Guarantees that arbitrary open-source SVGs (Bioicons, TogoTV, Reactome, NIAID, Servier)
// can be safely embedded into a composite figure without ID collisions, CSS selector leaks,
// broken self-closing roots, script/foreignObject injection, or external resource SSRF.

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
 * Clean raw SVG markup for safe storage and embedding.
 * Preserves all vector paths, gradients, clips, and filters while stripping active content,
 * external URL references, and editor bloat.
 */
export function normalizeSvg(rawSvg) {
  let s = stripDefaultSvgPrefix(rawSvg);
  // Strip BOM, XML declaration, DOCTYPE (prevents DTD/entity tricks), comments, editor metadata
  s = s.replace(/^\uFEFF/, '');
  s = s.replace(/<\?xml[\s\S]*?\?>/gi, '');
  s = s.replace(/<!DOCTYPE[\s\S]*?(?:\[[\s\S]*?\]\s*)?>/gi, '');
  s = s.replace(/<!--[\s\S]*?-->/g, '');
  // Strip active / unsafe elements
  s = s.replace(/<(script|foreignObject|iframe|object|embed|applet)\b[\s\S]*?<\/\1>/gi, '');
  s = s.replace(/<(script|foreignObject|iframe|object|embed|applet)\b[^>]*\/>/gi, '');
  // Strip editor bloat
  s = s.replace(/<metadata\b[\s\S]*?<\/metadata>/gi, '');
  s = s.replace(/<sodipodi:namedview\b[\s\S]*?(?:\/>|<\/sodipodi:namedview>)/gi, '');
  s = s.replace(/<i:pgf\b[\s\S]*?<\/i:pgf>/gi, '');
  // Strip inline event handlers (quoted or unquoted)
  s = s.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // Strip javascript:/vbscript: URIs and external http(s):// image/href references
  s = s.replace(/\b((?:xlink:)?href)\s*=\s*(["'])\s*(?:javascript|vbscript|file):[^"']*\2/gi, '');
  s = s.replace(/<image\b[^>]*\b(?:xlink:)?href\s*=\s*["']\s*https?:\/\/[^"']*["'][^>]*\/?>(?:<\/image>)?/gi, '');
  // Strip CSS @import and external url(http...) inside <style> blocks
  s = s.replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi, (_full, attrs, css) => {
    const cleanCss = css
      .replace(/@import\b[^;]*;?/gi, '')
      .replace(/url\(\s*["']?\s*(?:https?:|javascript:|vbscript:|file:)[^)]*\)/gi, 'none');
    return `<style${attrs}>${cleanCss}</style>`;
  });

  const svgStart = s.search(/<svg\b/i);
  if (svgStart > 0) s = s.slice(svgStart);
  const svgEnd = s.search(/<\/svg>\s*$/i);
  if (svgEnd >= 0) s = s.slice(0, svgEnd + 6);

  const vb = extractViewBox(s);
  const vbStr = `${+vb.minX.toFixed(3)} ${+vb.minY.toFixed(3)} ${+vb.width.toFixed(3)} ${+vb.height.toFixed(3)}`;

  // Ensure root <svg> has viewBox and clean xmlns — safely expanding self-closing `<svg .../>` roots
  s = s.replace(/<svg\b([^>]*?)(\/?)>/i, (_full, attrs, selfClose) => {
    let a = attrs.trimEnd();
    if (!/\bxmlns\s*=/i.test(a)) a += ' xmlns="http://www.w3.org/2000/svg"';
    if (/\bviewBox\s*=/i.test(a)) {
      a = a.replace(/\bviewBox\s*=\s*["'][^"']*["']/i, `viewBox="${vbStr}"`);
    } else {
      a += ` viewBox="${vbStr}"`;
    }
    return selfClose ? `<svg${a}></svg>` : `<svg${a}>`;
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
    vectorStatus: hasRaster ? 'hybrid' : 'verified-vector',
    colors: [...colorSet],
    bytes: Buffer.byteLength(s.trim(), 'utf8'),
  };
}

function scopeCssSelectorList(selectorList, prefix, ids, classes) {
  const esc = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rootSel = `#${prefix}_root`;
  return selectorList
    .split(',')
    .map((rawSel) => {
      let sel = rawSel.trim();
      if (!sel) return sel;
      // Rewrite class selectors
      if (classes.size > 0) {
        const sortedCls = [...classes].sort((a, b) => b.length - a.length);
        for (const c of sortedCls) {
          sel = sel.replace(new RegExp(`\\.${esc(c)}(?![\\w-])`, 'g'), `.${prefix}_${c}`);
        }
      }
      // Rewrite #id selectors
      if (ids.size > 0) {
        const sortedIds = [...ids].sort((a, b) => b.length - a.length);
        for (const oldId of sortedIds) {
          sel = sel.replace(new RegExp(`#${esc(oldId)}(?![\\w-])`, 'g'), `#${prefix}_${oldId}`);
        }
      }
      // Prefix bare element / universal selectors (e.g. `path`, `rect`, `g`, `*`) with `#prefix_root`
      // so styles from one SVG never leak globally onto other icons or procedural arrows.
      if (!sel.startsWith(rootSel) && !sel.startsWith('@')) {
        // If selector already starts with a scoped class or scoped id, keep it lightweight;
        // otherwise scope under #prefix_root.
        const startsWithScoped = sel.startsWith(`.${prefix}_`) || sel.startsWith(`#${prefix}_`);
        if (!startsWithScoped) {
          sel = sel.replace(/^svg(?![\w-])/i, rootSel);
          if (!sel.startsWith(rootSel)) {
            sel = `${rootSel} ${sel}`;
          }
        }
      }
      return sel;
    })
    .join(', ');
}

/**
 * Prefix every `id`, `url(#id)`, `href="#id"`, `xlink:href="#id"`, CSS `#id` selector,
 * `<style>` CSS class (`.cls-1`, `.st0`), and bare element selector (`path`, `rect`, `g`)
 * inside an SVG so multiple Illustrator/Inkscape assets embedded in the same composite
 * document NEVER collide or leak styles.
 */
export function scopeSvgIds(svgText, prefix) {
  let out = svgText;
  const esc = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // 1. Collect all element IDs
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

  // 2. Scope CSS selectors inside <style> blocks (classes, #ids, and bare type selectors)
  const classes = new Set();
  const styleBlockRe = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  while ((m = styleBlockRe.exec(out))) {
    const css = m[1].replace(/\/\*[\s\S]*?\*\//g, '');
    // Extract class names only from selector sections (outside {...} declaration bodies)
    const ruleRe = /([^{}@]+)\{([^{}]*)\}/g;
    let rm;
    while ((rm = ruleRe.exec(css))) {
      const selPart = rm[1];
      const clsRe = /\.([a-zA-Z_-][\w-]*)/g;
      let cm;
      while ((cm = clsRe.exec(selPart))) {
        classes.add(cm[1]);
      }
    }
  }

  out = out.replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi, (_full, attrs, css) => {
    const cleanCss = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const rewritten = cleanCss.replace(/([^{}@]+)(\{[^{}]*\})/g, (_rm, selPart, declBlock) => {
      const scopedSel = scopeCssSelectorList(selPart, prefix, ids, classes);
      return `${scopedSel}${declBlock}`;
    });
    return `<style${attrs}>${rewritten}</style>`;
  });

  if (classes.size > 0) {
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
