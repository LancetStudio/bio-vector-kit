// Browser-side ESM asset loader & true-vector SVG injector.
// Imported inside figure scripts as: import * as A from '/bio-kit/assets.js';
// Embeds local open-source SVGs as native, editable, ID/CSS-isolated <g> vector trees
// (never rasterized, never <image> linked, zero <feDropShadow> filters), preserving root
// presentation attributes, normalizing strokes via exact CTM scaling on request, and
// computing both bounding-box and tight visible content anchor ports.

const NS = 'http://www.w3.org/2000/svg';
const INHERITABLE_SVG_ATTRS = [
  'fill',
  'fill-rule',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-opacity',
  'clip-rule',
  'color',
];
const SHAPE_SELECTOR = 'path, circle, ellipse, rect, polygon, polyline, line';
const SKIP_ANCESTOR_SELECTOR = 'defs, clipPath, mask, pattern, marker';
let instanceCounter = 0;
let themesCachePromise = null;

function appendPureVectorGroundShadow(outer, cx, cy, rx, ry) {
  // Concentric pure-vector shadow ellipses (zero <filter> and zero gradient stop-opacity -> 0 PDF bitmaps on both macOS & Linux Chrome)
  const layers = [
    [1.0, 0.022],
    [0.76, 0.030],
    [0.54, 0.036],
    [0.32, 0.032],
  ];
  for (const [scale, op] of layers) {
    const sh = document.createElementNS(NS, 'ellipse');
    sh.setAttribute('cx', cx.toFixed(2));
    sh.setAttribute('cy', cy.toFixed(2));
    sh.setAttribute('rx', (rx * scale).toFixed(2));
    sh.setAttribute('ry', Math.max(1.2, ry * scale).toFixed(2));
    sh.setAttribute('fill', '#334155');
    sh.setAttribute('fill-opacity', String(op));
    sh.setAttribute('data-role', 'shadow');
    outer.appendChild(sh);
  }
}

function rotatePoint(cx, cy, dx, dy, deg) {
  if (!deg) return [cx + dx, cy + dy];
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [+(cx + dx * c - dy * s).toFixed(3), +(cy + dx * s + dy * c).toFixed(3)];
}

function isPureBlackStroke(str) {
  if (!str) return false;
  const s = String(str).trim().toLowerCase();
  if (s === '#000' || s === '#000000' || s === 'black') return true;
  const m = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/);
  if (m) {
    const r = Number(m[1]), g = Number(m[2]), b = Number(m[3]);
    return r <= 12 && g <= 12 && b <= 12;
  }
  return false;
}

function quantile(sorted, q) {
  if (!sorted.length) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  return sorted[base] + (sorted[Math.min(sorted.length - 1, base + 1)] - sorted[base]) * rest;
}

/**
 * Compute single uniform stroke multiplier via exact screen-CTM scale so primary outlines
 * converge cleanly to [0.65, 1.25] pt while preserving internal stroke-width hierarchy.
 * Never sets vector-effect="non-scaling-stroke".
 */
function processPlacedStrokes(svgRoot, inner, { normalize, targetStroke, tintBlackStrokes, inkColor }) {
  if (!svgRoot || !inner) return;
  let rootCtm = null;
  let rootInv = null;
  try {
    rootCtm = svgRoot.getScreenCTM();
    rootInv = rootCtm ? rootCtm.inverse() : null;
  } catch {
    rootInv = null;
  }

  const shapes = inner.querySelectorAll(SHAPE_SELECTOR);
  const eligible = [];
  const primaryRendered = [];

  for (const el of shapes) {
    if (el.closest(SKIP_ANCESTOR_SELECTOR)) continue;
    const cs = getComputedStyle(el);
    if (!cs || cs.display === 'none' || cs.visibility === 'hidden') continue;
    const stroke = (cs.stroke || '').trim().toLowerCase();
    if (!stroke || stroke === 'none' || stroke === 'transparent' || stroke.startsWith('url(')) continue;

    if (tintBlackStrokes && isPureBlackStroke(stroke)) {
      el.style.stroke = inkColor;
    }

    if (!normalize || !rootInv) continue;

    const vecEff = (el.getAttribute('vector-effect') || cs.vectorEffect || 'none').trim().toLowerCase();
    if (vecEff && vecEff !== 'none') continue;

    const strokeW = parseFloat(cs.strokeWidth || '0');
    if (!Number.isFinite(strokeW) || strokeW <= 0) continue;

    let elCtm = null;
    try {
      elCtm = el.getScreenCTM();
    } catch {
      continue;
    }
    if (!elCtm) continue;

    const M = rootInv.multiply(elCtm);
    const det = Math.abs(M.a * M.d - M.b * M.c);
    if (!Number.isFinite(det) || det <= 1e-10) continue;

    // Skip noticeably non-uniform scale or shear so anisotropic paths are never distorted
    const len1 = Math.hypot(M.a, M.b);
    const len2 = Math.hypot(M.c, M.d);
    if (len1 <= 1e-6 || len2 <= 1e-6) continue;
    const scaleRatio = Math.max(len1, len2) / Math.min(len1, len2);
    const shearCos = Math.abs((M.a * M.c + M.b * M.d) / (len1 * len2));
    if (scaleRatio > 1.25 || shearCos > 0.25) continue;

    const s = Math.sqrt(det);
    const renderedW = strokeW * s;
    if (!Number.isFinite(renderedW) || renderedW <= 0) continue;

    eligible.push({ el, strokeW, renderedW });
    if (renderedW >= 0.3) {
      primaryRendered.push(renderedW);
    }
  }

  if (!normalize || !eligible.length) return;
  const hasPrimary = primaryRendered.length > 0;
  const refSet = hasPrimary ? primaryRendered : eligible.map((e) => e.renderedW);
  refSet.sort((a, b) => a - b);
  const p75 = quantile(refSet, 0.75);
  if (!Number.isFinite(p75) || p75 <= 1e-5) return;

  const baseTarget = Number.isFinite(targetStroke) ? targetStroke : 0.9;
  // For assets whose strokes are exclusively fine hairlines (<0.3pt, e.g. double membranes),
  // gently lift toward ~0.42pt (max 2.4x) rather than inflating hairlines into thick dark borders.
  const desired = hasPrimary
    ? Math.max(0.65, Math.min(1.25, baseTarget))
    : Math.max(0.32, Math.min(0.52, baseTarget * 0.46));
  const rawK = desired / p75;
  const k = hasPrimary ? Math.max(0.25, Math.min(3.0, rawK)) : Math.max(0.5, Math.min(2.4, rawK));
  if (!Number.isFinite(k) || k <= 0) return;

  for (const item of eligible) {
    const nextW = item.strokeW * k;
    if (Number.isFinite(nextW) && nextW > 0) {
      item.el.style.strokeWidth = `${+nextW.toFixed(4)}`;
    }
  }
}

function computeContentBounds(svgRoot, inner, fallbackBbox, fallbackPorts) {
  try {
    const rootCtm = svgRoot?.getScreenCTM();
    const r = inner.getBoundingClientRect();
    if (!rootCtm || !r || r.width <= 0 || r.height <= 0) {
      return { contentBbox: { ...fallbackBbox }, contentPorts: { ...fallbackPorts } };
    }
    const inv = rootCtm.inverse();
    const pt = svgRoot.createSVGPoint();
    const mapPt = (sx, sy) => {
      pt.x = sx;
      pt.y = sy;
      const p = pt.matrixTransform(inv);
      return [p.x, p.y];
    };
    const p1 = mapPt(r.left, r.top);
    const p2 = mapPt(r.right, r.bottom);
    const minX = Math.min(p1[0], p2[0]);
    const maxX = Math.max(p1[0], p2[0]);
    const minY = Math.min(p1[1], p2[1]);
    const maxY = Math.max(p1[1], p2[1]);
    const w = +(maxX - minX).toFixed(3);
    const h = +(maxY - minY).toFixed(3);
    const cx = +((minX + maxX) / 2).toFixed(3);
    const cy = +((minY + maxY) / 2).toFixed(3);
    return {
      contentBbox: { x: +minX.toFixed(3), y: +minY.toFixed(3), w, h },
      contentPorts: {
        center: [cx, cy],
        left: [+minX.toFixed(3), cy],
        right: [+maxX.toFixed(3), cy],
        top: [cx, +minY.toFixed(3)],
        bottom: [cx, +maxY.toFixed(3)],
        topLeft: [+minX.toFixed(3), +minY.toFixed(3)],
        topRight: [+maxX.toFixed(3), +minY.toFixed(3)],
        bottomLeft: [+minX.toFixed(3), +maxY.toFixed(3)],
        bottomRight: [+maxX.toFixed(3), +maxY.toFixed(3)],
      },
    };
  } catch {
    return { contentBbox: { ...fallbackBbox }, contentPorts: { ...fallbackPorts } };
  }
}

/**
 * Place a normalized, harmonized true-vector SVG asset onto the live figure canvas.
 */
export async function place(parent, assetId, x, y, opts = {}) {
  const parentNode = (parent && parent.node) || parent;
  const svgRoot = parentNode.ownerSVGElement || (parentNode.tagName === 'svg' ? parentNode : document.querySelector('#host svg'));

  const prefix = `bvk${++instanceCounter}`;
  const q = new URLSearchParams();
  q.set('id', assetId);
  if (opts.palette) q.set('palette', String(opts.palette));
  if (opts.tint) q.set('tint', String(opts.tint));
  if (opts.strength !== undefined) q.set('strength', String(opts.strength));
  if (opts.strokeColor) q.set('strokeColor', String(opts.strokeColor));
  q.set('prefix', prefix);

  const strokeMode = opts.strokeMode ?? 'preserve';
  const tintBlackStrokes = opts.tintBlackStrokes ?? false;
  const needTheme = strokeMode === 'normalize' || Boolean(tintBlackStrokes);

  const [res, themes] = await Promise.all([
    fetch(`/bio-kit/svg?${q.toString()}`),
    needTheme ? getThemes().catch(() => null) : Promise.resolve(null),
  ]);
  if (!res.ok) {
    const msg = await res.text().catch(() => '');
    throw new Error(`Failed to load bio-vector asset "${assetId}": HTTP ${res.status} ${msg}`);
  }
  const svgText = await res.text();
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  const srcSvg = doc.documentElement;
  if (!srcSvg || srcSvg.tagName.toLowerCase() === 'parsererror') {
    throw new Error(`Invalid SVG XML for asset "${assetId}"`);
  }

  const vbRaw = (srcSvg.getAttribute('viewBox') || '0 0 100 100').trim().split(/[\s,]+/).map(Number);
  const [vbX, vbY, vbW, vbH] = vbRaw.length === 4 && vbRaw[2] > 0 && vbRaw[3] > 0 ? vbRaw : [0, 0, 100, 100];

  let targetW, targetH;
  if (opts.w && opts.h) {
    targetW = opts.w;
    targetH = opts.h;
  } else if (opts.w) {
    targetW = opts.w;
    targetH = opts.w * (vbH / vbW);
  } else if (opts.h) {
    targetH = opts.h;
    targetW = opts.h * (vbW / vbH);
  } else {
    const sc = opts.scale ?? 1;
    targetW = vbW * sc;
    targetH = vbH * sc;
  }

  const sx = (targetW / vbW) * (opts.flipX ? -1 : 1);
  const sy = (targetH / vbH) * (opts.flipY ? -1 : 1);

  const anchor = opts.anchor ?? 'center';
  let cx = x, cy = y;
  if (anchor === 'top-left') {
    cx = x + targetW / 2;
    cy = y + targetH / 2;
  } else if (anchor === 'bottom-center') {
    cx = x;
    cy = y - targetH / 2;
  }

  const outer = document.createElementNS(NS, 'g');
  outer.setAttribute('id', `${prefix}_root`);
  outer.setAttribute('data-bio-asset', assetId);
  if (opts.palette) outer.setAttribute('data-palette', String(opts.palette));
  if (opts.tint) outer.setAttribute('data-tint', String(opts.tint));
  if (opts.name) outer.setAttribute('data-name', opts.name);
  if (opts.opacity !== undefined) outer.setAttribute('opacity', String(opts.opacity));

  // Pure-vector concentric ground shadow (zero <feDropShadow> and zero stop-opacity -> 100% vector in Chrome PDF on macOS & Linux!)
  if (opts.shadow && svgRoot) {
    appendPureVectorGroundShadow(outer, cx, cy + targetH * 0.45, targetW * 0.38, Math.max(2.0, targetH * 0.075));
  }

  const rot = Number(opts.rotate || 0);
  const transforms = [`translate(${cx.toFixed(3)} ${cy.toFixed(3)})`];
  if (rot) transforms.push(`rotate(${rot})`);
  transforms.push(`scale(${sx.toFixed(5)} ${sy.toFixed(5)})`);
  transforms.push(`translate(${(-(vbX + vbW / 2)).toFixed(3)} ${(-(vbY + vbH / 2)).toFixed(3)})`);

  const inner = document.createElementNS(NS, 'g');
  inner.setAttribute('transform', transforms.join(' '));
  // Preserve inheritable root <svg> presentation attributes
  for (const attr of INHERITABLE_SVG_ATTRS) {
    const val = srcSvg.getAttribute(attr);
    if (val !== null) inner.setAttribute(attr, val);
  }

  // Move all children (defs + paths + groups) into the live DOM tree
  while (srcSvg.firstChild) {
    const child = srcSvg.firstChild;
    inner.appendChild(document.importNode(child, true));
    srcSvg.removeChild(child);
  }

  outer.appendChild(inner);
  parentNode.appendChild(outer);

  // Post-insertion CTM-aware stroke normalization & black-stroke softening
  if (strokeMode === 'normalize' || tintBlackStrokes) {
    const theme = themes ? (themes[opts.palette] || themes.biorender || null) : null;
    const strokeScale = theme?.strokeScale ?? 0.9;
    const targetStroke = opts.targetStroke !== undefined ? Number(opts.targetStroke) : 1.0 * strokeScale;
    const inkColor = typeof tintBlackStrokes === 'string' ? tintBlackStrokes : (theme?.stroke || '#334155');
    processPlacedStrokes(svgRoot, inner, {
      normalize: strokeMode === 'normalize',
      targetStroke,
      tintBlackStrokes: Boolean(tintBlackStrokes),
      inkColor,
    });
  }

  const hw = targetW / 2;
  const hh = targetH / 2;
  const topLeft = rotatePoint(cx, cy, -hw, -hh, rot);
  const topRight = rotatePoint(cx, cy, hw, -hh, rot);
  const bottomLeft = rotatePoint(cx, cy, -hw, hh, rot);
  const bottomRight = rotatePoint(cx, cy, hw, hh, rot);
  const xs = [topLeft[0], topRight[0], bottomLeft[0], bottomRight[0]];
  const ys = [topLeft[1], topRight[1], bottomLeft[1], bottomRight[1]];
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);

  const bbox = { x: minX, y: minY, w: +(maxX - minX).toFixed(3), h: +(maxY - minY).toFixed(3) };
  const ports = {
    center: [cx, cy],
    left: rotatePoint(cx, cy, -hw, 0, rot),
    right: rotatePoint(cx, cy, hw, 0, rot),
    top: rotatePoint(cx, cy, 0, -hh, rot),
    bottom: rotatePoint(cx, cy, 0, hh, rot),
    topLeft,
    topRight,
    bottomLeft,
    bottomRight,
  };

  const { contentBbox, contentPorts } = computeContentBounds(svgRoot, inner, bbox, ports);

  if (opts.F && opts.name && typeof opts.F.anchor === 'function') {
    for (const [k, pt] of Object.entries(ports)) {
      opts.F.anchor(`${opts.name}.${k}`, pt);
    }
  } else if (opts.F && opts.name && opts.F.anchors) {
    for (const [k, pt] of Object.entries(ports)) {
      opts.F.anchors[`${opts.name}.${k}`] = pt;
    }
  }

  return {
    node: outer,
    width: +(maxX - minX).toFixed(3),
    height: +(maxY - minY).toFixed(3),
    bbox,
    ports,
    contentBbox,
    contentPorts,
  };
}

/**
 * Fetch available journal palettes for reference inside figure scripts (cached per page).
 */
export async function getThemes() {
  if (!themesCachePromise) {
    themesCachePromise = fetch('/bio-kit/themes.json').then((res) => res.json());
  }
  return themesCachePromise;
}
