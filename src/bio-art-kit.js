// Unified 2.5D BioRender-grade pure-vector biological illustration kernel for bio-vector-kit.
// Architecture:
// - Strictly unidirectional import from './standalone-engine.js' (zero circular dependencies).
// - 100% pure SVG vector: ZERO <filter>, ZERO feDropShadow, ZERO mix-blend-mode, ZERO #000000 strokes.
// - Per-svgRoot WeakMap shared <defs> gradient registry (prefix `bvk-bio-g-*`) for lean SVG/PDF output.
// - Exact parametric boundary docking (`boundaryAt(angleDeg)` and `pointAt(t)`) eliminates floating receptors.

import {
  el,
  group,
  rect,
  circle,
  line,
  text,
  badge,
  curveArrow,
  sampleSmooth,
  sampleCurve,
  drawMicroParticle,
  getSvgNamespace,
} from './standalone-engine.js';

// ── SEMANTIC 2.5D BIORENDER MATERIAL PALETTE ─────────────────────────────────
export const BIO_MATERIALS = {
  tumor: {
    base: '#F3B3BE',
    light: '#FCE6EA',
    shade: '#DF8E9E',
    stroke: '#A34B5D',
    nucleus: '#C96B7D',
    nucleusLight: '#E59BA9',
    nucleusStroke: '#8A3849',
    accent: '#B85469',
  },
  osteoblast: {
    base: '#BBD8EE',
    light: '#E9F4FC',
    shade: '#92BCDE',
    stroke: '#4B7294',
    nucleus: '#7AA2C7',
    nucleusLight: '#AECBE4',
    nucleusStroke: '#3B5E7E',
    accent: '#5B88B3',
  },
  tcell: {
    base: '#AEE0C7',
    light: '#E4F8EE',
    shade: '#7EC6A2',
    stroke: '#38785B',
    nucleus: '#5FA886',
    nucleusLight: '#97D0B5',
    nucleusStroke: '#2B6249',
    accent: '#489370',
  },
  macrophage: {
    base: '#F6CFA0',
    light: '#FEF2E2',
    shade: '#E5AD6C',
    stroke: '#9C6631',
    nucleus: '#CF8B48',
    nucleusLight: '#EAB986',
    nucleusStroke: '#7E4D1F',
    accent: '#BA7635',
  },
  osteoclast: {
    base: '#F2B89B',
    light: '#FDEADF',
    shade: '#DD916C',
    stroke: '#965336',
    nucleus: '#C47652',
    nucleusLight: '#E1A487',
    nucleusStroke: '#783D24',
    accent: '#B46340',
  },
  apoptotic: {
    base: '#CBE0EF',
    light: '#EEF6FC',
    shade: '#A0C2DA',
    stroke: '#5B7A94',
    nucleus: '#89A8C2',
    nucleusLight: '#B8CFE2',
    nucleusStroke: '#48657D',
    accent: '#6E8FA9',
  },
  bone: {
    base: '#F6EDDC',
    light: '#FDF9F1',
    shade: '#E4D2B4',
    stroke: '#B59E7A',
    grain: '#D6C2A0',
    lacuna: '#C4AC86',
    nucleus: '#D6C2A0',
    nucleusLight: '#EFE4CE',
    nucleusStroke: '#A08966',
    accent: '#9E8762',
  },
  purple: {
    base: '#C5B8E6',
    light: '#ECE7FA',
    shade: '#A08FD3',
    stroke: '#5D4B8C',
    nucleus: '#8774BD',
    nucleusLight: '#B6A8DD',
    nucleusStroke: '#473773',
    accent: '#735FAA',
  },
  teal: {
    base: '#93C9C5',
    light: '#D9F0EE',
    shade: '#68ABA6',
    stroke: '#2F6E6A',
    nucleus: '#4D938E',
    nucleusLight: '#87BFBB',
    nucleusStroke: '#225753',
    accent: '#3B817C',
  },
  gold: {
    base: '#F0C97D',
    light: '#FDF2D8',
    shade: '#DCA648',
    stroke: '#8F6522',
    nucleus: '#C48E34',
    nucleusLight: '#E3BA73',
    nucleusStroke: '#724E16',
    accent: '#B17D26',
  },
  coral: {
    base: '#EE9F87',
    light: '#FDE2D9',
    shade: '#DB795D',
    stroke: '#8E412B',
    nucleus: '#C55E42',
    nucleusLight: '#E3927B',
    nucleusStroke: '#72301D',
    accent: '#B44F34',
  },
  plant: {
    base: '#B7DFB4',
    light: '#E7F6E5',
    shade: '#8BC587',
    stroke: '#3F7A47',
    nucleus: '#67A66B',
    nucleusLight: '#9ECDA1',
    nucleusStroke: '#2F6136',
    accent: '#519057',
  },
};

// ── COLOR & PRNG & SHARED GRADIENT REGISTRY ──────────────────────────────────
function parseHex(hex) {
  if (!hex || typeof hex !== 'string') return [180, 195, 210];
  let h = hex.trim().replace(/^#/, '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  if (h.length < 6) return [180, 195, 210];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function toHex(r, g, b) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

function mixHex(hexA, hexB, t) {
  const a = parseHex(hexA);
  const b = parseHex(hexB);
  return toHex(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
}

export function resolveMaterial(mat) {
  if (!mat) return BIO_MATERIALS.osteoblast;
  if (typeof mat === 'string') return BIO_MATERIALS[mat] || BIO_MATERIALS.osteoblast;
  if (typeof mat === 'object') {
    const base = mat.base || mat.fill || '#BBD8EE';
    return {
      base,
      light: mat.light || mixHex(base, '#FFFFFF', 0.65),
      shade: mat.shade || mixHex(base, '#2B3A4A', 0.16),
      stroke: mat.stroke || mixHex(base, '#1E293B', 0.42),
      nucleus: mat.nucleus || mixHex(base, '#1E293B', 0.25),
      nucleusLight: mat.nucleusLight || mixHex(mat.nucleus || base, '#FFFFFF', 0.42),
      nucleusStroke: mat.nucleusStroke || mixHex(mat.stroke || base, '#1E293B', 0.25),
      grain: mat.grain || mixHex(base, '#64523A', 0.2),
      lacuna: mat.lacuna || mixHex(base, '#64523A', 0.3),
      accent: mat.accent || mixHex(base, '#1E293B', 0.3),
    };
  }
  return BIO_MATERIALS.osteoblast;
}

function makeRng(seed = 42) {
  let s = (Number(seed) || 42) >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const SVG_GRAD_REGISTRY = new WeakMap();

function getSvgRoot(parent) {
  const node = (parent && parent.node) || parent;
  if (!node) return document.querySelector('#host svg');
  if (node.tagName && node.tagName.toLowerCase() === 'svg') return node;
  return node.ownerSVGElement || document.querySelector('#host svg');
}

function getGradState(svgRoot) {
  let state = SVG_GRAD_REGISTRY.get(svgRoot);
  if (!state) {
    let defs = svgRoot.querySelector('defs');
    if (!defs) {
      defs = el(null, 'defs');
      svgRoot.insertBefore(defs, svgRoot.firstChild);
    }
    state = { defs, map: new Map(), seq: 0, ns: getSvgNamespace(svgRoot) };
    SVG_GRAD_REGISTRY.set(svgRoot, state);
  }
  return state;
}

function ensureGradient(svgRoot, kind, key, attrs, stops) {
  if (!svgRoot) return stops[1]?.[1] || stops[0]?.[1] || '#CBD5E1';
  const state = getGradState(svgRoot);
  const fullKey = `${kind}|${key}`;
  if (state.map.has(fullKey)) return `url(#${state.map.get(fullKey)})`;
  const id = `bvk-${state.ns}-bio-g-${++state.seq}`;
  const g = el(state.defs, kind, { id, ...attrs });
  for (const [offset, color, opacity] of stops) {
    const st = { offset, 'stop-color': color };
    if (opacity !== undefined && opacity !== 1) st['stop-opacity'] = opacity;
    el(g, 'stop', st);
  }
  state.map.set(fullKey, id);
  return `url(#${id})`;
}

function pillowFill(svgRoot, mat, kind = 'body', lightAngle = -135) {
  const rad = (lightAngle * Math.PI) / 180;
  const cx = Math.round(50 + Math.cos(rad) * 20);
  const cy = Math.round(50 + Math.sin(rad) * 20);
  const fx = Math.round(50 + Math.cos(rad) * 26);
  const fy = Math.round(50 + Math.sin(rad) * 26);
  const c0 = kind === 'nucleus' ? mat.nucleusLight : mat.light;
  const c1 = kind === 'nucleus' ? mat.nucleus : mat.base;
  const c2 = kind === 'nucleus' ? mixHex(mat.nucleus, mat.nucleusStroke, 0.35) : mat.shade;
  const key = `pillow|${c0}|${c1}|${c2}|${cx},${cy}`;
  return ensureGradient(
    svgRoot,
    'radialGradient',
    key,
    { cx: `${cx}%`, cy: `${cy}%`, fx: `${fx}%`, fy: `${fy}%`, r: '74%', gradientUnits: 'objectBoundingBox' },
    [
      ['0%', c0, 1],
      ['54%', c1, 1],
      ['100%', c2, 1],
    ]
  );
}

function linearFill(svgRoot, c0, c1, c2, angleDeg = 90) {
  const rad = (angleDeg * Math.PI) / 180;
  const x1 = +(50 - Math.cos(rad) * 50).toFixed(1);
  const y1 = +(50 - Math.sin(rad) * 50).toFixed(1);
  const x2 = +(50 + Math.cos(rad) * 50).toFixed(1);
  const y2 = +(50 + Math.sin(rad) * 50).toFixed(1);
  const stops = c2
    ? [['0%', c0, 1], ['52%', c1, 1], ['100%', c2, 1]]
    : [['0%', c0, 1], ['100%', c1, 1]];
  const key = `lin|${c0}|${c1}|${c2 || ''}|${x1},${y1},${x2},${y2}`;
  return ensureGradient(
    svgRoot,
    'linearGradient',
    key,
    { x1: `${x1}%`, y1: `${y1}%`, x2: `${x2}%`, y2: `${y2}%`, gradientUnits: 'objectBoundingBox' },
    stops
  );
}

function cylinderFill(svgRoot, mat, angleDeg = 0) {
  return linearFill(svgRoot, mat.shade, mat.light, mat.shade, angleDeg);
}

// ── GEOMETRY & BEZIER SMOOTHING HELPERS ──────────────────────────────────────
function closedSmoothPath(pts, tension = 1 / 6) {
  const n = pts.length;
  if (n < 3) return '';
  const parts = [`M${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)}`];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const cp1x = p1[0] + (p2[0] - p0[0]) * tension;
    const cp1y = p1[1] + (p2[1] - p0[1]) * tension;
    const cp2x = p2[0] - (p3[0] - p1[0]) * tension;
    const cp2y = p2[1] - (p3[1] - p1[1]) * tension;
    parts.push(
      `C${cp1x.toFixed(2)},${cp1y.toFixed(2)} ${cp2x.toFixed(2)},${cp2y.toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`
    );
  }
  parts.push('Z');
  return parts.join(' ');
}

function openSmoothPath(pts, tension = 1 / 6) {
  const n = pts.length;
  if (n < 2) return '';
  if (n === 2) return `M${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)} L${pts[1][0].toFixed(2)},${pts[1][1].toFixed(2)}`;
  const parts = [`M${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)}`];
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(n - 1, i + 2)];
    const cp1x = p1[0] + (p2[0] - p0[0]) * tension;
    const cp1y = p1[1] + (p2[1] - p0[1]) * tension;
    const cp2x = p2[0] - (p3[0] - p1[0]) * tension;
    const cp2y = p2[1] - (p3[1] - p1[1]) * tension;
    parts.push(
      `C${cp1x.toFixed(2)},${cp1y.toFixed(2)} ${cp2x.toFixed(2)},${cp2y.toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`
    );
  }
  return parts.join(' ');
}

function computeBBox(pts) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return {
    x: +minX.toFixed(3),
    y: +minY.toFixed(3),
    w: +(maxX - minX).toFixed(3),
    h: +(maxY - minY).toFixed(3),
  };
}

function portsFromBBox(bbox, cx, cy) {
  const mx = cx ?? bbox.x + bbox.w / 2;
  const my = cy ?? bbox.y + bbox.h / 2;
  return {
    center: [+mx.toFixed(3), +my.toFixed(3)],
    left: [+bbox.x.toFixed(3), +my.toFixed(3)],
    right: [+(bbox.x + bbox.w).toFixed(3), +my.toFixed(3)],
    top: [+mx.toFixed(3), +bbox.y.toFixed(3)],
    bottom: [+mx.toFixed(3), +(bbox.y + bbox.h).toFixed(3)],
  };
}

function registerAnchors(F, name, ports) {
  if (!F || !name || !ports) return;
  if (typeof F.anchor === 'function') {
    for (const [k, pt] of Object.entries(ports)) {
      if (Array.isArray(pt) && pt.length === 2) F.anchor(`${name}.${k}`, pt);
    }
  } else if (F.anchors) {
    for (const [k, pt] of Object.entries(ports)) {
      if (Array.isArray(pt) && pt.length === 2) F.anchors[`${name}.${k}`] = pt;
    }
  }
}

function makeContourEvaluator(cx, cy, rx, ry, radiusFn, rotDeg = 0) {
  const rotRad = (rotDeg * Math.PI) / 180;
  const cr = Math.cos(rotRad);
  const sr = Math.sin(rotRad);

  const pointAtRad = (theta) => {
    const localTheta = theta - rotRad;
    const mod = radiusFn(localTheta);
    const lx = Math.cos(localTheta) * rx * mod;
    const ly = Math.sin(localTheta) * ry * mod;
    return [cx + lx * cr - ly * sr, cy + lx * sr + ly * cr];
  };

  const boundaryAt = (angleDeg) => {
    const theta = (Number(angleDeg || 0) * Math.PI) / 180;
    const p = pointAtRad(theta);
    const eps = 0.015;
    const pPrev = pointAtRad(theta - eps);
    const pNext = pointAtRad(theta + eps);
    const tx = pNext[0] - pPrev[0];
    const ty = pNext[1] - pPrev[1];
    const tLen = Math.hypot(tx, ty) || 1;
    // Outward normal for clockwise screen-space angle sweep (+x -> +y)
    let nx = ty / tLen;
    let ny = -tx / tLen;
    // Ensure normal points outward from (cx, cy)
    if (nx * (p[0] - cx) + ny * (p[1] - cy) < 0) {
      nx = -nx;
      ny = -ny;
    }
    return {
      point: [+p[0].toFixed(3), +p[1].toFixed(3)],
      normal: [+nx.toFixed(4), +ny.toFixed(4)],
    };
  };

  return { pointAtRad, boundaryAt };
}

function drawSpecularCrescent(parent, cx, cy, rx, ry, rotDeg = 0, opacity = 0.26) {
  const rotRad = (rotDeg * Math.PI) / 180;
  const cr = Math.cos(rotRad);
  const sr = Math.sin(rotRad);
  const toWorld = (lx, ly) => [+(cx + lx * cr - ly * sr).toFixed(2), +(cy + lx * sr + ly * cr).toFixed(2)];
  const pStart = toWorld(-rx * 0.62, -ry * 0.14);
  const pTop = toWorld(-rx * 0.16, -ry * 0.64);
  const cOuter1 = toWorld(-rx * 0.60, -ry * 0.56);
  const cOuter2 = toWorld(-rx * 0.42, -ry * 0.72);
  const cInner1 = toWorld(-rx * 0.34, -ry * 0.50);
  const cInner2 = toWorld(-rx * 0.46, -ry * 0.36);
  el(parent, 'path', {
    d: `M${pStart[0]},${pStart[1]} C${cOuter1[0]},${cOuter1[1]} ${cOuter2[0]},${cOuter2[1]} ${pTop[0]},${pTop[1]} C${cInner1[0]},${cInner1[1]} ${cInner2[0]},${cInner2[1]} ${pStart[0]},${pStart[1]} Z`,
    fill: '#FFFFFF',
    opacity,
    stroke: 'none',
  });
}

function drawKidneyNucleus(parent, svgRoot, cx, cy, rx, ry, mat, rotDeg = -18) {
  const g = el(parent, 'g', {
    transform: rotDeg ? `rotate(${rotDeg} ${cx.toFixed(2)} ${cy.toFixed(2)})` : undefined,
  });
  const pts = [
    [cx - rx * 0.85, cy - ry * 0.35],
    [cx - rx * 0.45, cy - ry * 0.95],
    [cx + rx * 0.35, cy - ry * 0.90],
    [cx + rx * 0.92, cy - ry * 0.35],
    [cx + rx * 0.82, cy + ry * 0.55],
    [cx + rx * 0.20, cy + ry * 0.88],
    [cx - rx * 0.12, cy + ry * 0.24],
    [cx - rx * 0.55, cy + ry * 0.72],
    [cx - rx * 0.95, cy + ry * 0.28],
  ];
  el(g, 'path', {
    d: closedSmoothPath(pts, 0.17),
    fill: pillowFill(svgRoot, mat, 'nucleus'),
    stroke: mat.nucleusStroke,
    'stroke-width': 0.75,
    'stroke-linejoin': 'round',
  });
  drawSpecularCrescent(g, cx, cy - ry * 0.08, rx * 0.72, ry * 0.65, 0, 0.22);
  return g;
}

function makeCurveQuerier(samples) {
  return (t) => {
    if (!samples.length) return { x: 0, y: 0, nx: 0, ny: -1, tx: 1, ty: 0 };
    const c = Math.max(0, Math.min(1, Number(t) || 0));
    const fi = c * (samples.length - 1);
    const i0 = Math.floor(fi);
    const i1 = Math.min(samples.length - 1, i0 + 1);
    const f = fi - i0;
    const a = samples[i0], b = samples[i1];
    const x = a.x + (b.x - a.x) * f;
    const y = a.y + (b.y - a.y) * f;
    let tx = a.tx + (b.tx - a.tx) * f;
    let ty = a.ty + (b.ty - a.ty) * f;
    const d = Math.hypot(tx, ty) || 1;
    tx /= d;
    ty /= d;
    return { x: +x.toFixed(3), y: +y.toFixed(3), tx: +tx.toFixed(4), ty: +ty.toFixed(4), nx: +(-ty).toFixed(4), ny: +tx.toFixed(4) };
  };
}

let localClipSeq = 0;

// ── 1. ORGANIC CELL ──────────────────────────────────────────────────────────
export function organicCell(parent, cx, cy, rx = 18, ry = rx, opts = {}) {
  const svgRoot = getSvgRoot(parent);
  const mat = resolveMaterial(opts.material ?? opts.fill ?? 'osteoblast');
  const seed = opts.seed ?? 17;
  const rng = makeRng(seed);
  const wobble = opts.wobble ?? 0.085;
  const lobes = Math.max(3, Math.round(opts.lobes ?? 5));
  const rotDeg = opts.rotate ?? 0;
  const p1 = rng() * Math.PI * 2;
  const p2 = rng() * Math.PI * 2;
  const p3 = rng() * Math.PI * 2;

  const radiusFn = (th) =>
    1 +
    wobble *
      (0.55 * Math.sin(lobes * th + p1) +
        0.30 * Math.sin((lobes + 2) * th + p2) +
        0.15 * Math.cos(Math.max(2, lobes - 1) * th + p3));

  const { pointAtRad, boundaryAt } = makeContourEvaluator(cx, cy, rx, ry, radiusFn, rotDeg);
  const nPts = opts.samples ?? 24;
  const pts = [];
  for (let i = 0; i < nPts; i++) {
    pts.push(pointAtRad((i / nPts) * Math.PI * 2));
  }
  const d = closedSmoothPath(pts);
  const g = el(parent, 'g', { 'data-part': opts.part ?? 'organic-cell' });

  // Soft pure-vector offset shadow (zero <filter>)
  if (opts.shadow !== false) {
    el(g, 'path', {
      d,
      transform: `translate(${(opts.shadowDx ?? 1.4).toFixed(2)} ${(opts.shadowDy ?? 2.0).toFixed(2)})`,
      fill: '#334155',
      opacity: opts.shadowOpacity ?? 0.08,
      stroke: 'none',
    });
  }

  // Main 2.5D cell body
  el(g, 'path', {
    d,
    fill: pillowFill(svgRoot, mat, 'body'),
    stroke: opts.stroke ?? mat.stroke,
    'stroke-width': opts.strokeWidth ?? 1.0,
    'stroke-linejoin': 'round',
    'data-boundary': opts.boundary === false ? undefined : 'true',
  });

  // Top-left white specular crescent
  if (opts.highlight !== false) {
    drawSpecularCrescent(g, cx, cy, rx * (1 - wobble * 0.6), ry * (1 - wobble * 0.6), rotDeg, opts.highlightOpacity ?? 0.26);
  }

  // Optional nucleus ('round' | 'oval' | 'kidney' | false)
  const nucType = opts.nucleus === undefined ? 'round' : opts.nucleus;
  const nucOffX = (opts.nucleusOffset?.[0] ?? 0.08) * rx;
  const nucOffY = (opts.nucleusOffset?.[1] ?? 0.05) * ry;
  const ncx = cx + nucOffX;
  const ncy = cy + nucOffY;
  const nScale = opts.nucleusScale ?? 0.44;

  if (nucType === 'kidney') {
    drawKidneyNucleus(g, svgRoot, ncx, ncy, rx * nScale * 1.1, ry * nScale * 0.92, mat, opts.nucleusRotate ?? -16);
  } else if (nucType && nucType !== false) {
    const nrx = rx * nScale * (nucType === 'oval' ? 1.18 : 1.0);
    const nry = ry * nScale * (nucType === 'oval' ? 0.82 : 1.0);
    const nPtsN = 14;
    const nContour = [];
    for (let i = 0; i < nPtsN; i++) {
      const a = (i / nPtsN) * Math.PI * 2;
      const nm = 1 + 0.05 * Math.sin(3 * a + p2);
      nContour.push([ncx + Math.cos(a) * nrx * nm, ncy + Math.sin(a) * nry * nm]);
    }
    el(g, 'path', {
      d: closedSmoothPath(nContour),
      fill: pillowFill(svgRoot, mat, 'nucleus'),
      stroke: mat.nucleusStroke,
      'stroke-width': 0.72,
      opacity: 0.95,
    });
    if (Math.min(nrx, nry) >= 4.2) {
      el(g, 'circle', {
        cx: (ncx + nrx * 0.16).toFixed(2),
        cy: (ncy + nry * 0.12).toFixed(2),
        r: (Math.min(nrx, nry) * 0.28).toFixed(2),
        fill: mat.nucleusStroke,
        opacity: 0.28,
      });
      drawSpecularCrescent(g, ncx, ncy, nrx * 0.85, nry * 0.85, 0, 0.22);
    }
  }

  // Optional cytoplasmic granules
  const granN = Number(opts.granules || 0);
  if (granN > 0) {
    const gColor = opts.granuleColor ?? mat.accent;
    for (let i = 0; i < granN; i++) {
      const a = rng() * Math.PI * 2;
      const dist = 0.56 + rng() * 0.22;
      const gx = cx + Math.cos(a) * rx * dist;
      const gy = cy + Math.sin(a) * ry * dist;
      el(g, 'circle', {
        cx: gx.toFixed(2),
        cy: gy.toFixed(2),
        r: (1.0 + rng() * 0.85).toFixed(2),
        fill: gColor,
        stroke: mat.stroke,
        'stroke-width': 0.3,
        opacity: 0.78,
      });
    }
  }

  if (opts.label) {
    text(g, cx, cy + ry + 8.5, opts.label, {
      size: opts.labelSize ?? 6.2,
      weight: opts.labelWeight ?? 'bold',
      anchor: 'middle',
      color: opts.labelColor ?? '#1E293B',
      halo: true,
    });
  }

  const bbox = computeBBox(pts);
  const ports = {
    center: [+cx.toFixed(3), +cy.toFixed(3)],
    right: boundaryAt(0).point,
    bottom: boundaryAt(90).point,
    left: boundaryAt(180).point,
    top: boundaryAt(-90).point,
  };
  registerAnchors(opts.F, opts.name, ports);
  return { node: g, ports, bbox, boundaryAt, center: [cx, cy], rx, ry };
}

// ── 2. T CELL (CLASSIC BIORENDER LYMPHOCYTE) ─────────────────────────────────
export function tCell(parent, cx, cy, r = 17, opts = {}) {
  const svgRoot = getSvgRoot(parent);
  const mat = resolveMaterial(opts.material ?? 'tcell');
  const res = organicCell(parent, cx, cy, r, r * (opts.aspect ?? 0.98), {
    ...opts,
    material: mat,
    part: 't-cell',
    wobble: opts.wobble ?? 0.042,
    lobes: opts.lobes ?? 5,
    seed: opts.seed ?? 31,
    nucleus: false,
    granules: 0,
    label: undefined,
  });

  // Large characteristic eccentric spherical lymphocyte nucleus
  const nucR = r * (opts.nucleusScale ?? 0.65);
  const nx = cx + r * (opts.nucleusOffset?.[0] ?? 0.11);
  const ny = cy + r * (opts.nucleusOffset?.[1] ?? 0.07);
  el(res.node, 'circle', {
    cx: nx.toFixed(2),
    cy: ny.toFixed(2),
    r: nucR.toFixed(2),
    fill: pillowFill(svgRoot, mat, 'nucleus'),
    stroke: mat.nucleusStroke,
    'stroke-width': 0.78,
  });
  // Subtle chromatin clumps inside nucleus
  el(res.node, 'ellipse', {
    cx: (nx + nucR * 0.22).toFixed(2),
    cy: (ny + nucR * 0.18).toFixed(2),
    rx: (nucR * 0.32).toFixed(2),
    ry: (nucR * 0.22).toFixed(2),
    fill: mat.nucleusStroke,
    opacity: 0.22,
  });
  drawSpecularCrescent(res.node, nx, ny, nucR * 0.88, nucR * 0.88, 0, 0.24);

  // Optional cytotoxic perforin / granzyme granules in the wider cytoplasmic crescent
  if (opts.granules) {
    const count = typeof opts.granules === 'number' ? opts.granules : 5;
    const gColor = opts.granuleColor ?? '#E07A5F';
    const gStroke = opts.granuleStroke ?? '#8E3D28';
    const rng = makeRng((opts.seed ?? 31) + 99);
    for (let i = 0; i < count; i++) {
      const ang = Math.PI * (0.85 + (i / Math.max(1, count - 1)) * 0.72);
      const dist = r * (0.72 + (rng() - 0.5) * 0.1);
      el(res.node, 'circle', {
        cx: (cx + Math.cos(ang) * dist).toFixed(2),
        cy: (cy + Math.sin(ang) * dist).toFixed(2),
        r: (Math.max(1.2, r * 0.09)).toFixed(2),
        fill: gColor,
        stroke: gStroke,
        'stroke-width': 0.35,
      });
    }
  }

  if (opts.label) {
    text(res.node, cx, cy + r + 8.5, opts.label, {
      size: opts.labelSize ?? 6.2,
      weight: opts.labelWeight ?? 'bold',
      anchor: 'middle',
      color: opts.labelColor ?? '#1E293B',
      halo: true,
    });
  }

  registerAnchors(opts.F, opts.name, res.ports);
  return res;
}

// ── 3. CANCER CLUSTER (5-10 ORGANIC PACKED TUMOR CELLS) ──────────────────────
export function cancerCluster(parent, cx, cy, opts = {}) {
  const count = Math.max(5, Math.min(10, Math.round(opts.count ?? 7)));
  const baseR = opts.radius ?? 14;
  const spread = opts.spread ?? 1.0;
  const mat = resolveMaterial(opts.material ?? 'tumor');
  const lysing = Boolean(opts.lysing);
  const rng = makeRng(opts.seed ?? 73);
  const g = el(parent, 'g', { 'data-part': lysing ? 'cancer-cluster-lysing' : 'cancer-cluster' });

  // Deterministic snug organic layout (center + surrounding ring + optional outer nest)
  const layout = [{ dx: 0, dy: 0, rx: 1.06, ry: 0.96, z: 2 }];
  const ringN = Math.min(6, count - 1);
  for (let i = 0; i < ringN; i++) {
    const a = (i / ringN) * Math.PI * 2 + 0.35 + (rng() - 0.5) * 0.18;
    const dist = baseR * (1.28 + rng() * 0.18) * spread;
    layout.push({
      dx: Math.cos(a) * dist,
      dy: Math.sin(a) * dist * 0.92,
      rx: 0.88 + rng() * 0.24,
      ry: 0.84 + rng() * 0.22,
      z: Math.sin(a) > 0 ? 3 : 1,
    });
  }
  for (let i = ringN + 1; i < count; i++) {
    const a = ((i - ringN) / Math.max(1, count - ringN)) * Math.PI * 2 + 0.8;
    const dist = baseR * (2.05 + rng() * 0.18) * spread;
    layout.push({
      dx: Math.cos(a) * dist,
      dy: Math.sin(a) * dist * 0.88,
      rx: 0.82 + rng() * 0.2,
      ry: 0.78 + rng() * 0.2,
      z: 0,
    });
  }

  // Sort back-to-front so front cells cast soft overlap depth over rear cells
  layout.sort((a, b) => a.z - b.z || a.dy - b.dy);

  const cells = [];
  const allPts = [];
  layout.forEach((item, idx) => {
    const x = cx + item.dx;
    const y = cy + item.dy;
    const rx = baseR * item.rx;
    const ry = baseR * item.ry;
    const isOuterLysing = lysing && (idx >= layout.length - 3 || idx === 0);
    let c;
    if (isOuterLysing) {
      c = apoptoticCell(g, x, y, (rx + ry) / 2, {
        material: mat,
        seed: (opts.seed ?? 73) + idx * 19,
        blebs: idx === layout.length - 1 ? 4 : 2,
        shadow: true,
        shadowOpacity: 0.09,
        boundary: opts.boundary !== false,
      });
    } else {
      c = organicCell(g, x, y, rx, ry, {
        material: mat,
        wobble: lysing ? 0.15 : 0.105,
        lobes: 5 + (idx % 2),
        seed: (opts.seed ?? 73) + idx * 23,
        rotate: (rng() - 0.5) * 40,
        nucleus: idx % 2 === 0 ? 'oval' : 'round',
        nucleusScale: 0.43,
        shadow: true,
        shadowOpacity: 0.09,
        boundary: opts.boundary !== false,
      });
    }
    cells.push({ cx: x, cy: y, r: (rx + ry) / 2, rx, ry, ...c });
    for (let deg = 0; deg < 360; deg += 20) {
      allPts.push(c.boundaryAt(deg).point);
    }
  });

  // Composite cluster outer boundary docking: raycast from (cx, cy) at angleDeg to farthest member boundary
  const boundaryAt = (angleDeg) => {
    const rad = (Number(angleDeg || 0) * Math.PI) / 180;
    const ux = Math.cos(rad);
    const uy = Math.sin(rad);
    let best = null;
    let bestProj = -Infinity;
    for (const c of cells) {
      // Sample around target angle on each cell to find point closest to ray direction
      for (let off = -40; off <= 40; off += 10) {
        const b = c.boundaryAt(angleDeg + off);
        const vx = b.point[0] - cx;
        const vy = b.point[1] - cy;
        const proj = vx * ux + vy * uy;
        const perp = Math.abs(-vx * uy + vy * ux);
        const score = proj - perp * 1.35;
        if (score > bestProj) {
          bestProj = score;
          best = b;
        }
      }
    }
    return best || { point: [cx + ux * baseR * 1.8, cy + uy * baseR * 1.8], normal: [ux, uy] };
  };

  const bbox = computeBBox(allPts);
  const ports = {
    center: [+cx.toFixed(3), +cy.toFixed(3)],
    left: boundaryAt(180).point,
    right: boundaryAt(0).point,
    top: boundaryAt(-90).point,
    bottom: boundaryAt(90).point,
  };
  registerAnchors(opts.F, opts.name, ports);
  return { node: g, cells, ports, bbox, boundaryAt, center: [cx, cy] };
}

// ── 4. CELL LAYER (CUBOIDAL / COLUMNAR LINING ALONG ANY CURVE) ───────────────
export function cellLayer(parent, pts, opts = {}) {
  const svgRoot = getSvgRoot(parent);
  const baseMat = resolveMaterial(opts.material ?? 'osteoblast');
  const hlMat = resolveMaterial(opts.highlightMaterial ?? 'apoptotic');
  const hlSet = new Set(opts.highlightIndices || []);
  const samples = sampleSmooth(pts, 2.0, false);
  if (samples.length < 2) return { node: el(parent, 'g'), cells: [], pointAt: () => ({ x: 0, y: 0, nx: 0, ny: -1, tx: 1, ty: 0 }), ports: {}, bbox: { x: 0, y: 0, w: 0, h: 0 } };

  // Determine normal orientation side (+1 or -1)
  let side = opts.side ?? -1;
  if (opts.facing) {
    const mid = samples[Math.floor(samples.length / 2)];
    const want = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[opts.facing];
    if (want) {
      const dot = mid.nx * want[0] + mid.ny * want[1];
      side = dot >= 0 ? 1 : -1;
    }
  }

  // Compute total arc length
  const cum = [0];
  for (let i = 1; i < samples.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(samples[i].x - samples[i - 1].x, samples[i].y - samples[i - 1].y));
  }
  const totalLen = cum[cum.length - 1] || 1;
  const cellW = opts.cellWidth ?? 19;
  const count = Math.max(2, Math.round(opts.count ?? totalLen / cellW));
  const cellH = opts.height ?? 14.5;
  const padFrac = opts.insetFrac ?? 0.03;
  const spanFrac = 1 - padFrac * 2;
  const qBase = makeCurveQuerier(samples);

  const g = el(parent, 'g', { 'data-part': 'cell-layer' });
  const cells = [];
  const allPts = [];

  for (let i = 0; i < count; i++) {
    const t0 = padFrac + (i / count) * spanFrac;
    const t1 = padFrac + ((i + 1) / count) * spanFrac;
    const tm = (t0 + t1) / 2;
    const gap = Math.min(0.012, (t1 - t0) * 0.06);
    const s0 = qBase(t0 + gap);
    const s25 = qBase(t0 + (t1 - t0) * 0.25);
    const sm = qBase(tm);
    const s75 = qBase(t0 + (t1 - t0) * 0.75);
    const s1 = qBase(t1 - gap);

    const isHl = hlSet.has(i);
    const mat = isHl ? hlMat : baseMat;
    const h = cellH * (isHl && opts.highlightScale ? opts.highlightScale : 1);

    // Slight basal embed (-0.6 pt) ensures 0-gap flush seating against bone / basement membrane
    const embed = -0.6;
    const b0 = [s0.x + s0.nx * side * embed, s0.y + s0.ny * side * embed];
    const bm = [sm.x + sm.nx * side * embed, sm.y + sm.ny * side * embed];
    const b1 = [s1.x + s1.nx * side * embed, s1.y + s1.ny * side * embed];

    // Smooth pillowy cuboidal apical dome
    const shoulder = h * 0.86;
    const dome = h * 1.08;
    const a0 = [s0.x + s0.nx * side * shoulder, s0.y + s0.ny * side * shoulder];
    const a25 = [s25.x + s25.nx * side * (h * 1.03), s25.y + s25.ny * side * (h * 1.03)];
    const am = [sm.x + sm.nx * side * dome, sm.y + sm.ny * side * dome];
    const a75 = [s75.x + s75.nx * side * (h * 1.03), s75.y + s75.ny * side * (h * 1.03)];
    const a1 = [s1.x + s1.nx * side * shoulder, s1.y + s1.ny * side * shoulder];

    const poly = [b0, bm, b1, a1, a75, am, a25, a0];
    allPts.push(...poly);
    const cellD = closedSmoothPath(poly, 0.14);

    if (opts.shadow !== false) {
      el(g, 'path', {
        d: cellD,
        transform: `translate(${(sm.nx * side * 1.0).toFixed(2)} ${(sm.ny * side * 1.0 + 1.1).toFixed(2)})`,
        fill: '#334155',
        opacity: 0.065,
      });
    }

    el(g, 'path', {
      d: cellD,
      fill: pillowFill(svgRoot, mat, 'body'),
      stroke: mat.stroke,
      'stroke-width': opts.strokeWidth ?? 0.9,
      'stroke-linejoin': 'round',
      'data-boundary': 'true',
    });

    // Subtle specular highlight along apical-upper rim
    const hlP0 = [s25.x + s25.nx * side * (h * 0.84), s25.y + s25.ny * side * (h * 0.84)];
    const hlPm = [sm.x + sm.nx * side * (h * 0.90), sm.y + sm.ny * side * (h * 0.90)];
    const hlP1 = [s75.x + s75.nx * side * (h * 0.82), s75.y + s75.ny * side * (h * 0.82)];
    el(g, 'path', {
      d: `M${hlP0[0].toFixed(2)},${hlP0[1].toFixed(2)} Q${hlPm[0].toFixed(2)},${hlPm[1].toFixed(2)} ${hlP1[0].toFixed(2)},${hlP1[1].toFixed(2)}`,
      fill: 'none',
      stroke: '#FFFFFF',
      'stroke-width': Math.max(1.2, h * 0.11),
      'stroke-linecap': 'round',
      opacity: 0.34,
    });

    // Oriented oval 2.5D nucleus inside cell
    const ncx = sm.x + sm.nx * side * (h * 0.48);
    const ncy = sm.y + sm.ny * side * (h * 0.48);
    const tangAngle = (Math.atan2(sm.ty, sm.tx) * 180) / Math.PI;
    const cellSpan = Math.hypot(s1.x - s0.x, s1.y - s0.y);
    const nrx = Math.min(cellSpan * 0.27, h * 0.42);
    const nry = h * 0.24;
    el(g, 'ellipse', {
      cx: ncx.toFixed(2),
      cy: ncy.toFixed(2),
      rx: nrx.toFixed(2),
      ry: nry.toFixed(2),
      transform: `rotate(${tangAngle.toFixed(1)} ${ncx.toFixed(2)} ${ncy.toFixed(2)})`,
      fill: pillowFill(svgRoot, mat, 'nucleus'),
      stroke: mat.nucleusStroke,
      'stroke-width': 0.62,
      opacity: 0.92,
    });

    const nx = +(sm.nx * side).toFixed(4);
    const ny = +(sm.ny * side).toFixed(4);
    cells.push({
      index: i,
      t: +tm.toFixed(4),
      basal: [+bm[0].toFixed(3), +bm[1].toFixed(3)],
      apical: [+am[0].toFixed(3), +am[1].toFixed(3)],
      center: [+ncx.toFixed(3), +ncy.toFixed(3)],
      normal: [nx, ny],
      tangent: [sm.tx, sm.ty],
      angleDeg: +((Math.atan2(ny, nx) * 180) / Math.PI).toFixed(2),
    });
  }

  const pointAt = (t) => {
    const p = qBase(t);
    const nx = p.nx * side;
    const ny = p.ny * side;
    return {
      x: +(p.x + nx * cellH * 1.05).toFixed(3),
      y: +(p.y + ny * cellH * 1.05).toFixed(3),
      nx: +nx.toFixed(4),
      ny: +ny.toFixed(4),
      tx: p.tx,
      ty: p.ty,
    };
  };

  const bbox = computeBBox(allPts);
  const ports = portsFromBBox(bbox);
  registerAnchors(opts.F, opts.name, ports);
  return { node: g, cells, pointAt, ports, bbox };
}

// ── 5. BONE TRABECULA (CURVED ORGANIC BONE MATRIX WALL) ──────────────────────
export function boneTrabecula(parent, pts, opts = {}) {
  const svgRoot = getSvgRoot(parent);
  const mat = resolveMaterial(opts.material ?? 'bone');
  const side = opts.side ?? 'left'; // 'left' | 'right' | 'bottom' | 'top'
  const depth = opts.depth ?? 38;
  const samples = sampleSmooth(pts, 2.5, false);
  const surfacePts = samples.map((s) => [s.x, s.y]);
  const g = el(parent, 'g', { 'data-part': 'bone-trabecula' });
  if (samples.length < 2) {
    return { node: g, pointAt: () => ({ x: 0, y: 0, nx: 1, ny: 0, tx: 0, ty: 1 }), normalAt: () => [1, 0], surfacePts, ports: {}, bbox: { x: 0, y: 0, w: 0, h: 0 } };
  }

  const xs = surfacePts.map((p) => p[0]);
  const ys = surfacePts.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);

  const first = surfacePts[0];
  const last = surfacePts[surfacePts.length - 1];
  let backPts = [];
  if (side === 'left') {
    const bx = opts.edgeX ?? minX - depth;
    backPts = [[bx, last[1]], [bx, first[1]]];
  } else if (side === 'right') {
    const bx = opts.edgeX ?? maxX + depth;
    backPts = [[bx, last[1]], [bx, first[1]]];
  } else if (side === 'bottom') {
    const by = opts.edgeY ?? maxY + depth;
    backPts = [[last[0], by], [first[0], by]];
  } else {
    const by = opts.edgeY ?? minY - depth;
    backPts = [[last[0], by], [first[0], by]];
  }

  const surfacePath = openSmoothPath(surfacePts, 0.14);
  const polyD = `${surfacePath} L${backPts[0][0].toFixed(2)},${backPts[0][1].toFixed(2)} L${backPts[1][0].toFixed(2)},${backPts[1][1].toFixed(2)} Z`;

  const gradAngle = side === 'left' ? 0 : side === 'right' ? 180 : side === 'bottom' ? -90 : 90;
  el(g, 'path', {
    d: polyD,
    fill: linearFill(svgRoot, mat.shade, mat.base, mat.light, gradAngle),
    stroke: 'none',
  });

  // Clipped bone lamellar striations + osteocyte lacunae
  const state = svgRoot ? getGradState(svgRoot) : null;
  const clipId = `bvk-${state ? state.ns : getSvgNamespace(svgRoot)}-bone-clip-${++localClipSeq}`;
  if (state) {
    const cp = el(state.defs, 'clipPath', { id: clipId });
    el(cp, 'path', { d: polyD });
  }
  const inner = el(g, 'g', state ? { 'clip-path': `url(#${clipId})` } : {});

  const shiftDir = { left: [-1, 0], right: [1, 0], bottom: [0, 1], top: [0, -1] }[side] || [-1, 0];
  const grainLayers = [7, 15, 24, 34];
  for (const off of grainLayers) {
    const shifted = surfacePts.map(([x, y]) => [x + shiftDir[0] * off, y + shiftDir[1] * off]);
    el(inner, 'path', {
      d: openSmoothPath(shifted, 0.14),
      fill: 'none',
      stroke: mat.grain,
      'stroke-width': 0.72,
      opacity: 0.56,
    });
  }

  // Scattered organic osteocyte lacunae with delicate canaliculi hairlines
  const rng = makeRng(opts.seed ?? 55);
  const lacN = opts.lacunae ?? 7;
  for (let i = 0; i < lacN; i++) {
    const f = 0.1 + (i / Math.max(1, lacN - 1)) * 0.8;
    const s = samples[Math.min(samples.length - 1, Math.floor(f * (samples.length - 1)))];
    const dOff = 10 + rng() * Math.max(10, depth * 0.58);
    const lx = s.x + shiftDir[0] * dOff + (rng() - 0.5) * 4;
    const ly = s.y + shiftDir[1] * dOff + (rng() - 0.5) * 4;
    const ang = (Math.atan2(s.ty, s.tx) * 180) / Math.PI + (rng() - 0.5) * 18;
    const lg = el(inner, 'g', { transform: `rotate(${ang.toFixed(1)} ${lx.toFixed(2)} ${ly.toFixed(2)})`, opacity: 0.52 });
    el(lg, 'ellipse', { cx: lx.toFixed(2), cy: ly.toFixed(2), rx: 3.1, ry: 1.35, fill: mat.lacuna, stroke: mat.stroke, 'stroke-width': 0.35 });
    for (const [dx1, dy1, dx2, dy2] of [[-2, -1, -5.5, -2.5], [2, -1, 5.5, -2.2], [-2, 1, -5, 2.5], [2, 1, 5.2, 2.6]]) {
      el(lg, 'line', { x1: (lx + dx1).toFixed(2), y1: (ly + dy1).toFixed(2), x2: (lx + dx2).toFixed(2), y2: (ly + dy2).toFixed(2), stroke: mat.stroke, 'stroke-width': 0.32 });
    }
  }

  // Front cortical bone surface rim (marked data-boundary="true" for QA)
  el(g, 'path', {
    d: surfacePath,
    fill: 'none',
    stroke: mat.stroke,
    'stroke-width': opts.strokeWidth ?? 1.2,
    'stroke-linecap': 'round',
    'data-boundary': 'true',
  });

  // Subtle back-edge closure line
  el(g, 'path', {
    d: `M${last[0].toFixed(2)},${last[1].toFixed(2)} L${backPts[0][0].toFixed(2)},${backPts[0][1].toFixed(2)} L${backPts[1][0].toFixed(2)},${backPts[1][1].toFixed(2)} L${first[0].toFixed(2)},${first[1].toFixed(2)}`,
    fill: 'none',
    stroke: mat.stroke,
    'stroke-width': 0.65,
    opacity: 0.45,
  });

  // Ensure normal points outward from bone body toward the open marrow side
  const outSign = (() => {
    const mid = samples[Math.floor(samples.length / 2)];
    const outDir = [-shiftDir[0], -shiftDir[1]];
    return mid.nx * outDir[0] + mid.ny * outDir[1] >= 0 ? 1 : -1;
  })();

  const qRaw = makeCurveQuerier(samples);
  const pointAt = (t) => {
    const p = qRaw(t);
    return { ...p, nx: +(p.nx * outSign).toFixed(4), ny: +(p.ny * outSign).toFixed(4) };
  };
  const normalAt = (t) => {
    const p = pointAt(t);
    return [p.nx, p.ny];
  };

  const bbox = computeBBox([...surfacePts, ...backPts]);
  const ports = portsFromBBox(bbox);
  registerAnchors(opts.F, opts.name, ports);
  return { node: g, pointAt, normalAt, surfacePts, ports, bbox };
}

// ── 6. BONE SHAFT (HORIZONTAL LONG BONE / CORTICAL TRABECULAR SECTION) ───────
export function boneShaft(parent, cx, cy, w = 136, h = 26, opts = {}) {
  const svgRoot = getSvgRoot(parent);
  const mat = resolveMaterial(opts.material ?? 'bone');
  const hw = w / 2;
  const hh = h / 2;
  const flare = h * (opts.flare ?? 0.34);
  const g = el(parent, 'g', { 'data-part': 'bone-shaft' });

  // Smooth anatomical horizontal bone outline with flared rounded epiphyses + gentle shaft waist
  const pts = [
    [cx - hw, cy - hh * 0.68 - flare * 0.45],
    [cx - hw + w * 0.08, cy - hh - flare * 0.65],
    [cx - hw + w * 0.20, cy - hh * 0.85],
    [cx - hw + w * 0.36, cy - hh * 0.72],
    [cx, cy - hh * 0.70],
    [cx + hw - w * 0.36, cy - hh * 0.72],
    [cx + hw - w * 0.20, cy - hh * 0.85],
    [cx + hw - w * 0.08, cy - hh - flare * 0.65],
    [cx + hw, cy - hh * 0.68 - flare * 0.45],
    [cx + hw + w * 0.02, cy],
    [cx + hw, cy + hh * 0.68 + flare * 0.45],
    [cx + hw - w * 0.08, cy + hh + flare * 0.65],
    [cx + hw - w * 0.20, cy + hh * 0.85],
    [cx + hw - w * 0.36, cy + hh * 0.72],
    [cx, cy + hh * 0.70],
    [cx - hw + w * 0.36, cy + hh * 0.72],
    [cx - hw + w * 0.20, cy + hh * 0.85],
    [cx - hw + w * 0.08, cy + hh + flare * 0.65],
    [cx - hw, cy + hh * 0.68 + flare * 0.45],
    [cx - hw - w * 0.02, cy],
  ];
  const d = closedSmoothPath(pts, 0.14);

  if (opts.shadow !== false) {
    el(g, 'path', {
      d,
      transform: 'translate(1.2 2.2)',
      fill: '#334155',
      opacity: 0.08,
    });
  }

  el(g, 'path', {
    d,
    fill: linearFill(svgRoot, mat.light, mat.base, mat.shade, 90),
    stroke: mat.stroke,
    'stroke-width': opts.strokeWidth ?? 1.15,
    'stroke-linejoin': 'round',
    'data-boundary': 'true',
  });

  // Interior clipped spongy trabecular pores & delicate cortical lamellae
  const state = svgRoot ? getGradState(svgRoot) : null;
  const clipId = `bvk-${state ? state.ns : getSvgNamespace(svgRoot)}-shaft-clip-${++localClipSeq}`;
  if (state) {
    const cp = el(state.defs, 'clipPath', { id: clipId });
    el(cp, 'path', { d });
  }
  const inner = el(g, 'g', state ? { 'clip-path': `url(#${clipId})` } : {});

  // Subtle top sheen
  el(inner, 'path', {
    d: `M${(cx - hw * 0.86).toFixed(2)},${(cy - hh * 0.56).toFixed(2)} Q${cx.toFixed(2)},${(cy - hh * 0.48).toFixed(2)} ${(cx + hw * 0.86).toFixed(2)},${(cy - hh * 0.56).toFixed(2)}`,
    fill: 'none',
    stroke: '#FFFFFF',
    'stroke-width': Math.max(1.8, h * 0.1),
    'stroke-linecap': 'round',
    opacity: 0.42,
  });

  // Spongy bone pores in epiphyses + central marrow canal hint (2.5D linear shaded)
  el(inner, 'rect', {
    x: (cx - hw * 0.62).toFixed(2),
    y: (cy - hh * 0.24).toFixed(2),
    width: (w * 0.62).toFixed(2),
    height: (h * 0.24).toFixed(2),
    rx: (h * 0.12).toFixed(2),
    fill: linearFill(svgRoot, mat.grain, mat.base, mat.grain, 90),
    opacity: 0.42,
  });
  const rng = makeRng(opts.seed ?? 61);
  for (const endSign of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const px = cx + endSign * (hw * 0.64 + rng() * hw * 0.28);
      const py = cy + (rng() - 0.5) * h * 0.95;
      el(inner, 'ellipse', {
        cx: px.toFixed(2),
        cy: py.toFixed(2),
        rx: (1.5 + rng() * 1.9).toFixed(2),
        ry: (1.1 + rng() * 1.4).toFixed(2),
        fill: mat.lacuna,
        opacity: 0.36 + rng() * 0.2,
      });
    }
  }
  // Longitudinal cortical bone grain lines
  for (const yOff of [-hh * 0.42, hh * 0.42]) {
    el(inner, 'path', {
      d: `M${(cx - hw * 0.72).toFixed(2)},${(cy + yOff).toFixed(2)} Q${cx.toFixed(2)},${(cy + yOff * 0.92).toFixed(2)} ${(cx + hw * 0.72).toFixed(2)},${(cy + yOff).toFixed(2)}`,
      fill: 'none',
      stroke: mat.grain,
      'stroke-width': 0.65,
      opacity: 0.55,
    });
  }

  // Smooth top cortical curve for direct osteoblast cellLayer seating
  const topCurve = [
    [cx - hw * 0.72, cy - hh * 0.80],
    [cx - hw * 0.42, cy - hh * 0.72],
    [cx, cy - hh * 0.70],
    [cx + hw * 0.42, cy - hh * 0.72],
    [cx + hw * 0.72, cy - hh * 0.80],
  ];
  const topSamples = sampleSmooth(topCurve, 2.0, false);
  const qTop = makeCurveQuerier(topSamples);
  const pointAt = (t) => {
    const p = qTop(t);
    // For left-to-right curve, outward UP normal is -n
    return { ...p, nx: +(-p.nx).toFixed(4), ny: +(-p.ny).toFixed(4) };
  };

  const bbox = computeBBox(pts);
  const ports = portsFromBBox(bbox, cx, cy);
  registerAnchors(opts.F, opts.name, ports);
  return { node: g, topCurve, pointAt, ports, bbox };
}

// ── 7. APOPTOTIC / BLEBBING CELL ─────────────────────────────────────────────
export function apoptoticCell(parent, cx, cy, r = 17, opts = {}) {
  const svgRoot = getSvgRoot(parent);
  const mat = resolveMaterial(opts.material ?? 'apoptotic');
  const rng = makeRng(opts.seed ?? 91);
  const lobes = Math.max(6, Math.round(opts.lobes ?? 7));
  const p1 = rng() * Math.PI * 2;
  const p2 = rng() * Math.PI * 2;

  const radiusFn = (th) =>
    0.88 +
    0.20 * Math.sin(lobes * th + p1) +
    0.09 * Math.cos((lobes - 2) * th + p2) +
    0.05 * Math.sin((lobes + 3) * th);

  const { pointAtRad, boundaryAt } = makeContourEvaluator(cx, cy, r, r * 0.96, radiusFn, 0);
  const pts = [];
  for (let i = 0; i < 32; i++) pts.push(pointAtRad((i / 32) * Math.PI * 2));
  const d = closedSmoothPath(pts, 0.16);

  const g = el(parent, 'g', { 'data-part': 'apoptotic-cell' });
  if (opts.shadow !== false) {
    el(g, 'path', {
      d,
      transform: 'translate(1.3 1.9)',
      fill: '#334155',
      opacity: opts.shadowOpacity ?? 0.08,
    });
  }

  el(g, 'path', {
    d,
    fill: pillowFill(svgRoot, mat, 'body'),
    stroke: mat.stroke,
    'stroke-width': opts.strokeWidth ?? 0.95,
    'stroke-dasharray': opts.ruptured ? '3.5 1.8' : undefined,
    'stroke-linejoin': 'round',
    'data-boundary': opts.boundary === false ? undefined : 'true',
  });

  drawSpecularCrescent(g, cx, cy, r * 0.72, r * 0.72, 0, 0.26);

  // Fragmented condensed nuclear chromatin shards
  const shards = [
    [-r * 0.22, -r * 0.14, r * 0.24, r * 0.17, -22],
    [r * 0.20, -r * 0.08, r * 0.19, r * 0.14, 18],
    [r * 0.04, r * 0.22, r * 0.22, r * 0.15, -8],
    [-r * 0.16, r * 0.18, r * 0.13, r * 0.11, 30],
  ];
  for (const [dx, dy, srx, sry, ang] of shards) {
    el(g, 'ellipse', {
      cx: (cx + dx).toFixed(2),
      cy: (cy + dy).toFixed(2),
      rx: srx.toFixed(2),
      ry: sry.toFixed(2),
      transform: `rotate(${ang} ${(cx + dx).toFixed(2)} ${(cy + dy).toFixed(2)})`,
      fill: pillowFill(svgRoot, mat, 'nucleus'),
      stroke: mat.nucleusStroke,
      'stroke-width': 0.55,
      opacity: 0.92,
    });
  }

  // Floating apoptotic bodies / blebs
  const blebN = opts.blebs ?? 5;
  const allPts = [...pts];
  for (let i = 0; i < blebN; i++) {
    const a = (i / Math.max(1, blebN)) * Math.PI * 2 + 0.4 + (rng() - 0.5) * 0.4;
    const dist = r * (1.22 + rng() * 0.34);
    const br = Math.max(1.8, r * (0.14 + rng() * 0.12));
    const bx = cx + Math.cos(a) * dist;
    const by = cy + Math.sin(a) * dist;
    el(g, 'circle', {
      cx: bx.toFixed(2),
      cy: by.toFixed(2),
      r: br.toFixed(2),
      fill: pillowFill(svgRoot, mat, 'body'),
      stroke: mat.stroke,
      'stroke-width': 0.72,
    });
    el(g, 'circle', {
      cx: (bx - br * 0.28).toFixed(2),
      cy: (by - br * 0.28).toFixed(2),
      r: (br * 0.26).toFixed(2),
      fill: '#FFFFFF',
      opacity: 0.36,
    });
    allPts.push([bx - br, by - br], [bx + br, by + br]);
  }

  const bbox = computeBBox(allPts);
  const ports = {
    center: [+cx.toFixed(3), +cy.toFixed(3)],
    right: boundaryAt(0).point,
    bottom: boundaryAt(90).point,
    left: boundaryAt(180).point,
    top: boundaryAt(-90).point,
  };
  registerAnchors(opts.F, opts.name, ports);
  return { node: g, ports, bbox, boundaryAt, center: [cx, cy] };
}

// ── 8. MACROPHAGE (AMOEBOID PSEUDOPODS + KIDNEY NUCLEUS + VACUOLES) ──────────
export function macrophage(parent, cx, cy, r = 20, opts = {}) {
  const svgRoot = getSvgRoot(parent);
  const mat = resolveMaterial(opts.material ?? 'macrophage');
  const rng = makeRng(opts.seed ?? 109);
  const lobes = opts.lobes ?? 6;
  const p1 = rng() * Math.PI * 2;
  const p2 = rng() * Math.PI * 2;

  const radiusFn = (th) =>
    0.94 +
    0.22 * Math.sin(lobes * th + p1) +
    0.11 * Math.cos((lobes - 3) * th + p2) +
    0.06 * Math.sin((lobes + 2) * th);

  const { pointAtRad, boundaryAt } = makeContourEvaluator(cx, cy, r * 1.08, r * 0.94, radiusFn, opts.rotate ?? 0);
  const pts = [];
  for (let i = 0; i < 32; i++) pts.push(pointAtRad((i / 32) * Math.PI * 2));
  const d = closedSmoothPath(pts, 0.16);
  const g = el(parent, 'g', { 'data-part': 'macrophage' });

  if (opts.shadow !== false) {
    el(g, 'path', { d, transform: 'translate(1.5 2.1)', fill: '#334155', opacity: 0.08 });
  }
  el(g, 'path', {
    d,
    fill: pillowFill(svgRoot, mat, 'body'),
    stroke: mat.stroke,
    'stroke-width': opts.strokeWidth ?? 1.0,
    'stroke-linejoin': 'round',
    'data-boundary': 'true',
  });
  drawSpecularCrescent(g, cx, cy, r * 0.82, r * 0.72, opts.rotate ?? 0, 0.25);

  // Characteristic kidney-shaped nucleus
  drawKidneyNucleus(g, svgRoot, cx - r * 0.10, cy - r * 0.04, r * 0.44, r * 0.34, mat, -22);

  // Phagocytic vacuoles
  const vacs = [
    [r * 0.42, -r * 0.24, r * 0.14],
    [r * 0.48, r * 0.12, r * 0.11],
    [r * 0.24, r * 0.38, r * 0.13],
    [-r * 0.48, r * 0.26, r * 0.10],
    [r * 0.16, -r * 0.42, r * 0.09],
  ];
  for (const [vx, vy, vr] of vacs) {
    el(g, 'circle', {
      cx: (cx + vx).toFixed(2),
      cy: (cy + vy).toFixed(2),
      r: vr.toFixed(2),
      fill: mat.light,
      stroke: mat.stroke,
      'stroke-width': 0.5,
      opacity: 0.85,
    });
  }

  const bbox = computeBBox(pts);
  const ports = {
    center: [+cx.toFixed(3), +cy.toFixed(3)],
    right: boundaryAt(0).point,
    bottom: boundaryAt(90).point,
    left: boundaryAt(180).point,
    top: boundaryAt(-90).point,
  };
  registerAnchors(opts.F, opts.name, ports);
  return { node: g, ports, bbox, boundaryAt, center: [cx, cy] };
}

// ── 9. OSTEOCLAST (MULTINUCLEATED DOME + RUFFLED BORDER) ─────────────────────
export function osteoclast(parent, cx, cy, r = 24, opts = {}) {
  const svgRoot = getSvgRoot(parent);
  const mat = resolveMaterial(opts.material ?? 'osteoclast');
  const rotDeg = opts.angle ?? opts.rotate ?? 0;
  const rx = r * 1.18;
  const ry = r * 0.82;
  const g = el(parent, 'g', {
    'data-part': 'osteoclast',
    transform: rotDeg ? `rotate(${rotDeg} ${cx.toFixed(2)} ${cy.toFixed(2)})` : undefined,
  });

  // Broad upper dome + fine finger-like basal ruffled border
  const localPts = [];
  // Dome from left (-rx, +ry*0.42) over top to right (+rx, +ry*0.42)
  const domeSteps = 12;
  for (let i = 0; i <= domeSteps; i++) {
    const a = Math.PI + (i / domeSteps) * Math.PI; // PI -> 2*PI (top arc)
    const wobble = 1 + 0.04 * Math.sin(i * 1.7);
    localPts.push([cx + Math.cos(a) * rx * wobble, cy + ry * 0.34 + Math.sin(a) * ry * 1.15 * wobble]);
  }
  // Basal ruffled border (right -> left)
  const ruffles = 9;
  for (let i = 0; i <= ruffles * 2; i++) {
    const f = i / (ruffles * 2);
    const x = cx + rx * (0.86 - f * 1.72);
    const isTip = i % 2 === 1;
    const y = cy + ry * (isTip ? 0.72 : 0.42);
    localPts.push([x, y]);
  }

  const d = closedSmoothPath(localPts, 0.14);
  if (opts.shadow !== false) {
    el(g, 'path', { d, transform: 'translate(1.4 2.0)', fill: '#334155', opacity: 0.08 });
  }
  el(g, 'path', {
    d,
    fill: pillowFill(svgRoot, mat, 'body'),
    stroke: mat.stroke,
    'stroke-width': opts.strokeWidth ?? 1.0,
    'stroke-linejoin': 'round',
    'data-boundary': 'true',
  });

  // Top-left specular sheen along dome
  drawSpecularCrescent(g, cx, cy - ry * 0.06, rx * 0.78, ry * 0.75, 0, 0.25);

  // 3-5 multinucleated 2.5D nuclei
  const nNuc = Math.max(3, Math.min(5, Math.round(opts.nuclei ?? 4)));
  const nucCoords = [
    [-rx * 0.46, -ry * 0.02, r * 0.20],
    [-rx * 0.14, -ry * 0.30, r * 0.22],
    [rx * 0.24, -ry * 0.24, r * 0.21],
    [rx * 0.46, ry * 0.02, r * 0.19],
    [0, ry * 0.06, r * 0.19],
  ].slice(0, nNuc);

  for (const [nx, ny, nr] of nucCoords) {
    el(g, 'ellipse', {
      cx: (cx + nx).toFixed(2),
      cy: (cy + ny).toFixed(2),
      rx: (nr * 1.12).toFixed(2),
      ry: (nr * 0.90).toFixed(2),
      fill: pillowFill(svgRoot, mat, 'nucleus'),
      stroke: mat.nucleusStroke,
      'stroke-width': 0.65,
    });
    drawSpecularCrescent(g, cx + nx, cy + ny, nr * 0.85, nr * 0.7, 0, 0.22);
  }

  // Acid/cathepsin secretion vesicles near ruffled border
  for (let i = -2; i <= 2; i++) {
    el(g, 'circle', {
      cx: (cx + i * rx * 0.24).toFixed(2),
      cy: (cy + ry * 0.28 + (Math.abs(i) % 2) * 1.4).toFixed(2),
      r: (Math.max(1.2, r * 0.065)).toFixed(2),
      fill: mat.light,
      stroke: mat.stroke,
      'stroke-width': 0.4,
      opacity: 0.82,
    });
  }

  const radRot = (rotDeg * Math.PI) / 180;
  const cr = Math.cos(radRot), sr = Math.sin(radRot);
  const toWorld = ([x, y]) => {
    const dx = x - cx, dy = y - cy;
    return [+(cx + dx * cr - dy * sr).toFixed(3), +(cy + dx * sr + dy * cr).toFixed(3)];
  };
  const worldPts = localPts.map(toWorld);

  const boundaryAt = (angleDeg) => {
    const rad = (Number(angleDeg || 0) * Math.PI) / 180;
    const ux = Math.cos(rad), uy = Math.sin(rad);
    let bestPt = worldPts[0];
    let bestScore = -Infinity;
    for (const p of worldPts) {
      const vx = p[0] - cx, vy = p[1] - cy;
      const proj = vx * ux + vy * uy;
      const perp = Math.abs(-vx * uy + vy * ux);
      const s = proj - perp * 1.4;
      if (s > bestScore) { bestScore = s; bestPt = p; }
    }
    return { point: bestPt, normal: [+ux.toFixed(4), +uy.toFixed(4)] };
  };

  const bbox = computeBBox(worldPts);
  const ports = {
    center: [+cx.toFixed(3), +cy.toFixed(3)],
    top: toWorld([cx, cy - ry * 0.82]),
    bottom: toWorld([cx, cy + ry * 0.72]),
    left: toWorld([cx - rx, cy]),
    right: toWorld([cx + rx, cy]),
  };
  registerAnchors(opts.F, opts.name, ports);
  return { node: g, ports, bbox, boundaryAt, center: [cx, cy] };
}

// ── 10a. GAP JUNCTION (DUAL-MEMBRANE CONNEXON BARREL CHANNEL) ────────────────
export function gapJunction(parent, p1, p2, opts = {}) {
  const svgRoot = getSvgRoot(parent);
  const mat = resolveMaterial(opts.material ?? 'teal');
  const dx = p2[0] - p1[0];
  const dy = p2[1] - p1[1];
  const dist = Math.hypot(dx, dy) || 14;
  const mx = (p1[0] + p2[0]) / 2;
  const my = (p1[1] + p2[1]) / 2;
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const barrelLen = Math.max(dist + 4, opts.minLen ?? 14);
  const halfLen = barrelLen / 2;
  const chW = opts.width ?? 11.5;

  const g = el(parent, 'g', { 'data-part': 'gap-junction' });
  const rotG = el(g, 'g', { transform: `translate(${mx.toFixed(2)} ${my.toFixed(2)}) rotate(${angleDeg.toFixed(2)})` });

  // Central dark 2.5D cylindrical lumen passage
  const lumDark = mixHex(mat.stroke, '#1E293B', 0.34);
  const lumMid = mixHex(mat.stroke, '#FFFFFF', 0.14);
  el(rotG, 'rect', {
    x: (-halfLen).toFixed(2),
    y: (-chW * 0.30).toFixed(2),
    width: barrelLen.toFixed(2),
    height: (chW * 0.60).toFixed(2),
    rx: 1.5,
    fill: linearFill(svgRoot, lumDark, lumMid, lumDark, 90),
    opacity: 0.82,
  });

  // Two opposing hexamer connexon halves (left membrane half + right membrane half)
  const staveOffsets = [-chW * 0.38, -chW * 0.14, chW * 0.14, chW * 0.38];
  const staveH = chW * 0.24;
  const halfSpan = halfLen - 0.6;
  const cylFill = cylinderFill(svgRoot, mat, 90);

  for (const side of [-1, 1]) {
    const sx = side === -1 ? -halfLen : 0.6;
    for (const sy of staveOffsets) {
      el(rotG, 'rect', {
        x: sx.toFixed(2),
        y: (sy - staveH / 2).toFixed(2),
        width: halfSpan.toFixed(2),
        height: staveH.toFixed(2),
        rx: (staveH / 2).toFixed(2),
        fill: cylFill,
        stroke: mat.stroke,
        'stroke-width': 0.55,
      });
    }
    // Dock collar ring at intercellular cleft midpoint
    el(rotG, 'rect', {
      x: (side === -1 ? -1.8 : 0.4).toFixed(2),
      y: (-chW * 0.46).toFixed(2),
      width: 1.5,
      height: (chW * 0.92).toFixed(2),
      rx: 0.7,
      fill: mat.light,
      stroke: mat.stroke,
      'stroke-width': 0.4,
    });
  }

  // Optional cargo peptide beads passing through the channel lumen
  if (opts.peptides) {
    const pMat = resolveMaterial(opts.cargoMaterial ?? 'coral');
    const pGrad = pillowFill(svgRoot, pMat, 'body');
    for (const fx of [-0.45, 0, 0.45]) {
      el(rotG, 'circle', {
        cx: (fx * halfLen * 0.9).toFixed(2),
        cy: 0,
        r: (Math.max(1.5, chW * 0.15)).toFixed(2),
        fill: pGrad,
        stroke: pMat.stroke,
        'stroke-width': 0.4,
      });
    }
  }

  // Optional clear prohibition blockade badge overlaid right on the junction
  if (opts.blocked) {
    prohibitionBadge(g, mx, my, opts.badgeRadius ?? Math.max(6.2, chW * 0.58));
  }

  const nx = -dy / dist, ny = dx / dist;
  const ports = {
    p1: [+p1[0].toFixed(3), +p1[1].toFixed(3)],
    p2: [+p2[0].toFixed(3), +p2[1].toFixed(3)],
    center: [+mx.toFixed(3), +my.toFixed(3)],
    top: [+(mx + nx * (chW * 0.6)).toFixed(3), +(my + ny * (chW * 0.6)).toFixed(3)],
    bottom: [+(mx - nx * (chW * 0.6)).toFixed(3), +(my - ny * (chW * 0.6)).toFixed(3)],
  };
  const bbox = computeBBox([
    [p1[0] - chW / 2, p1[1] - chW / 2],
    [p2[0] + chW / 2, p2[1] + chW / 2],
    [p1[0] + chW / 2, p1[1] + chW / 2],
    [p2[0] - chW / 2, p2[1] - chW / 2],
  ]);
  registerAnchors(opts.F, opts.name, ports);
  return { node: g, ports, bbox };
}

// ── 10b. HEMICHANNEL (SINGLE-MEMBRANE CONNEXON + OPTIONAL SIGNAL RELEASE) ────
export function hemichannel(parent, x, y, angleDeg = 0, opts = {}) {
  const svgRoot = getSvgRoot(parent);
  const mat = resolveMaterial(opts.material ?? 'teal');
  const len = opts.len ?? 9.5;
  const chW = opts.width ?? 10.5;
  const g = el(parent, 'g', { 'data-part': 'hemichannel' });
  const rotG = el(g, 'g', { transform: `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${Number(angleDeg).toFixed(2)})` });

  // Inner dark lumen
  el(rotG, 'rect', {
    x: (-len * 0.45).toFixed(2),
    y: (-chW * 0.24).toFixed(2),
    width: (len * 0.95).toFixed(2),
    height: (chW * 0.48).toFixed(2),
    rx: 1.2,
    fill: mixHex(mat.stroke, '#1E293B', 0.25),
    opacity: 0.78,
  });

  // 4 rounded staves embedded across the single membrane
  const cylFill = cylinderFill(svgRoot, mat, 90);
  const staveH = chW * 0.24;
  for (const sy of [-chW * 0.36, -chW * 0.12, chW * 0.12, chW * 0.36]) {
    el(rotG, 'rect', {
      x: (-len * 0.45).toFixed(2),
      y: (sy - staveH / 2).toFixed(2),
      width: len.toFixed(2),
      height: staveH.toFixed(2),
      rx: (staveH / 2).toFixed(2),
      fill: cylFill,
      stroke: mat.stroke,
      'stroke-width': 0.55,
    });
  }

  // Optional released signaling particles (ATP / PGE2 / etc.) fanning outward
  if (opts.release) {
    const pMat = resolveMaterial(opts.particleMaterial ?? 'gold');
    const pGrad = pillowFill(svgRoot, pMat, 'body');
    const n = typeof opts.release === 'number' ? opts.release : 5;
    const rng = makeRng(opts.seed ?? 47);
    for (let i = 0; i < n; i++) {
      const dist = len * 0.8 + (i + 0.5) * 3.2;
      const spreadY = (rng() - 0.5) * (4 + i * 2.4);
      el(rotG, 'circle', {
        cx: dist.toFixed(2),
        cy: spreadY.toFixed(2),
        r: (1.5 + rng() * 0.6).toFixed(2),
        fill: pGrad,
        stroke: pMat.stroke,
        'stroke-width': 0.38,
      });
    }
  }

  const rad = (Number(angleDeg) * Math.PI) / 180;
  const tip = [+(x + Math.cos(rad) * len * 0.6).toFixed(3), +(y + Math.sin(rad) * len * 0.6).toFixed(3)];
  const ports = { center: [+x.toFixed(3), +y.toFixed(3)], tip };
  const bbox = { x: x - len, y: y - len, w: len * 2, h: len * 2 };
  registerAnchors(opts.F, opts.name, ports);
  return { node: g, ports, bbox };
}

// ── 11. 20S PROTEASOME (4-RING BLUE-PURPLE-PURPLE-BLUE 2.5D BARREL) ──────────
export function proteasome(parent, cx, cy, opts = {}) {
  const svgRoot = getSvgRoot(parent);
  const scale = opts.scale ?? 1.0;
  const rotDeg = opts.angle ?? opts.rotate ?? 0;
  const w = 16 * scale;
  const ringH = 4.6 * scale;
  const totalH = ringH * 4 + 2 * scale;
  const g = el(parent, 'g', {
    'data-part': 'proteasome',
    transform: rotDeg ? `rotate(${rotDeg} ${cx.toFixed(2)} ${cy.toFixed(2)})` : undefined,
  });

  const alphaMat = resolveMaterial(opts.alphaMaterial ?? 'osteoblast');
  const betaMat = resolveMaterial(opts.betaMaterial ?? 'purple');

  if (opts.shadow !== false) {
    el(g, 'ellipse', {
      cx: (cx + 1.2 * scale).toFixed(2),
      cy: (cy + totalH * 0.52).toFixed(2),
      rx: (w * 0.52).toFixed(2),
      ry: (2.2 * scale).toFixed(2),
      fill: '#334155',
      opacity: 0.09,
    });
  }

  const ringDefs = [
    { mat: alphaMat, rw: w * 0.96 },
    { mat: betaMat, rw: w * 1.04 },
    { mat: betaMat, rw: w * 1.04 },
    { mat: alphaMat, rw: w * 0.96 },
  ];

  // Draw bottom-to-top for natural 3D overlapping perspective
  const yStart = cy - totalH / 2 + ringH * 0.5;
  for (let i = 3; i >= 0; i--) {
    const rd = ringDefs[i];
    const ry = yStart + i * (ringH * 0.94);
    const cyl = linearFill(svgRoot, rd.mat.shade, rd.mat.light, rd.mat.shade, 0);
    el(g, 'rect', {
      x: (cx - rd.rw / 2).toFixed(2),
      y: (ry - ringH / 2).toFixed(2),
      width: rd.rw.toFixed(2),
      height: ringH.toFixed(2),
      rx: (ringH * 0.45).toFixed(2),
      fill: cyl,
      stroke: rd.mat.stroke,
      'stroke-width': 0.65,
    });
    // Subtle vertical subunit grooves
    for (const gx of [-0.26, 0, 0.26]) {
      el(g, 'line', {
        x1: (cx + rd.rw * gx).toFixed(2),
        y1: (ry - ringH * 0.38).toFixed(2),
        x2: (cx + rd.rw * gx).toFixed(2),
        y2: (ry + ringH * 0.38).toFixed(2),
        stroke: rd.mat.stroke,
        'stroke-width': 0.42,
        opacity: 0.42,
      });
    }
  }

  // Top dark lumen cap oval
  el(g, 'ellipse', {
    cx: cx.toFixed(2),
    cy: (yStart - ringH * 0.35).toFixed(2),
    rx: (w * 0.32).toFixed(2),
    ry: (ringH * 0.22).toFixed(2),
    fill: alphaMat.stroke,
    opacity: 0.55,
  });

  // Optional cleaved short peptide beads emerging from bottom
  if (opts.peptides !== false) {
    const pMat = resolveMaterial(opts.peptideMaterial ?? 'coral');
    const pGrad = pillowFill(svgRoot, pMat, 'body');
    const beads = [
      [-2.8 * scale, totalH * 0.55, 1.55 * scale],
      [1.8 * scale, totalH * 0.64, 1.45 * scale],
      [-0.6 * scale, totalH * 0.78, 1.35 * scale],
    ];
    for (const [bx, by, br] of beads) {
      el(g, 'circle', {
        cx: (cx + bx).toFixed(2),
        cy: (cy + by).toFixed(2),
        r: br.toFixed(2),
        fill: pGrad,
        stroke: pMat.stroke,
        'stroke-width': 0.42,
      });
    }
  }

  const bbox = { x: cx - w * 0.55, y: cy - totalH * 0.55, w: w * 1.1, h: totalH * 1.25 };
  const ports = {
    center: [+cx.toFixed(3), +cy.toFixed(3)],
    top: [+cx.toFixed(3), +(cy - totalH / 2).toFixed(3)],
    bottom: [+cx.toFixed(3), +(cy + totalH / 2).toFixed(3)],
    left: [+(cx - w / 2).toFixed(3), +cy.toFixed(3)],
    right: [+(cx + w / 2).toFixed(3), +cy.toFixed(3)],
  };
  registerAnchors(opts.F, opts.name, ports);
  return { node: g, ports, bbox };
}

// ── 12. pMHC-I <-> TCR INTERLOCKING IMMUNE SYNAPSE COMPLEX ───────────────────
export function pmhcTcr(parent, pA, pB, opts = {}) {
  const svgRoot = getSvgRoot(parent);
  const dx = pB[0] - pA[0];
  const dy = pB[1] - pA[1];
  const dist = Math.hypot(dx, dy) || 28;
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const mhcMat = resolveMaterial(opts.mhcMaterial ?? 'osteoblast');
  const tcrMat = resolveMaterial(opts.tcrMaterial ?? 'tcell');
  const pepMat = resolveMaterial(opts.peptideMaterial ?? 'coral');

  const g = el(parent, 'g', { 'data-part': 'pmhc-tcr' });
  const loc = el(g, 'g', { transform: `translate(${pA[0].toFixed(2)} ${pA[1].toFixed(2)}) rotate(${angleDeg.toFixed(2)})` });

  const mid = dist * 0.50;
  const s = Math.max(0.68, Math.min(1.25, dist / 28));

  // ── Target Side (pA = 0): MHC-I heavy chain + U-groove + β2m ──
  // Transmembrane stalk anchored slightly inside membrane pA (-2.2 pt)
  el(loc, 'rect', {
    x: -2.4,
    y: (-1.7 * s).toFixed(2),
    width: (mid * 0.62 + 2.4).toFixed(2),
    height: (3.4 * s).toFixed(2),
    rx: (1.6 * s).toFixed(2),
    fill: cylinderFill(svgRoot, mhcMat, 90),
    stroke: mhcMat.stroke,
    'stroke-width': 0.65,
  });

  // β2-microglobulin small rounded subunit flanking MHC-I stalk
  el(loc, 'ellipse', {
    cx: (mid * 0.44).toFixed(2),
    cy: (3.5 * s).toFixed(2),
    rx: (3.2 * s).toFixed(2),
    ry: (2.2 * s).toFixed(2),
    fill: pillowFill(svgRoot, mhcMat, 'nucleus'),
    stroke: mhcMat.stroke,
    'stroke-width': 0.6,
  });

  // U-shaped peptide-binding groove (α1/α2 domains) opening toward pB
  const gx = mid * 0.52;
  const gw = mid * 0.50;
  const gh = 5.6 * s;
  const grooveD = `M${gx.toFixed(2)},${(-gh).toFixed(2)}
    L${(gx + gw).toFixed(2)},${(-gh).toFixed(2)}
    Q${(gx + gw + 1.8 * s).toFixed(2)},${(-gh * 0.58).toFixed(2)} ${(gx + gw * 0.62).toFixed(2)},${(-gh * 0.44).toFixed(2)}
    Q${(gx + gw * 0.34).toFixed(2)},0 ${(gx + gw * 0.62).toFixed(2)},${(gh * 0.44).toFixed(2)}
    Q${(gx + gw + 1.8 * s).toFixed(2)},${(gh * 0.58).toFixed(2)} ${(gx + gw).toFixed(2)},${gh.toFixed(2)}
    L${gx.toFixed(2)},${gh.toFixed(2)}
    Q${(gx - 2.4 * s).toFixed(2)},0 ${gx.toFixed(2)},${(-gh).toFixed(2)} Z`;
  el(loc, 'path', {
    d: grooveD,
    fill: pillowFill(svgRoot, mhcMat, 'body'),
    stroke: mhcMat.stroke,
    'stroke-width': 0.72,
    'stroke-linejoin': 'round',
  });

  // Presented antigenic peptide bead nestled cleanly in the U-groove
  el(loc, 'ellipse', {
    cx: (mid * 0.96).toFixed(2),
    cy: 0,
    rx: (2.3 * s).toFixed(2),
    ry: (2.7 * s).toFixed(2),
    fill: pillowFill(svgRoot, pepMat, 'body'),
    stroke: pepMat.stroke,
    'stroke-width': 0.62,
  });

  // ── T-Cell Side (pB = dist): TCR α/β heterodimer interlocking over peptide ──
  const tStart = mid + 1.8 * s;
  const tSpan = dist - tStart + 2.4;
  const tFill = cylinderFill(svgRoot, tcrMat, 90);
  for (const chainSide of [-1, 1]) {
    const cyOff = chainSide * 2.5 * s;
    // Constant proximal stalk rooted into T-cell membrane (+2.4 pt)
    el(loc, 'rect', {
      x: (tStart + tSpan * 0.38).toFixed(2),
      y: (cyOff - 1.55 * s).toFixed(2),
      width: (tSpan * 0.62).toFixed(2),
      height: (3.1 * s).toFixed(2),
      rx: (1.5 * s).toFixed(2),
      fill: tFill,
      stroke: tcrMat.stroke,
      'stroke-width': 0.65,
    });
    // Variable distal recognition lobe clasping the pMHC-peptide interface
    el(loc, 'ellipse', {
      cx: (tStart + tSpan * 0.22).toFixed(2),
      cy: (cyOff * 1.15).toFixed(2),
      rx: (Math.max(2.6, tSpan * 0.28)).toFixed(2),
      ry: (2.2 * s).toFixed(2),
      fill: pillowFill(svgRoot, tcrMat, 'body'),
      stroke: tcrMat.stroke,
      'stroke-width': 0.68,
    });
  }

  const mx = (pA[0] + pB[0]) / 2;
  const my = (pA[1] + pB[1]) / 2;
  const ports = {
    pA: [+pA[0].toFixed(3), +pA[1].toFixed(3)],
    pB: [+pB[0].toFixed(3), +pB[1].toFixed(3)],
    center: [+mx.toFixed(3), +my.toFixed(3)],
    peptide: [+(pA[0] + dx * 0.48).toFixed(3), +(pA[1] + dy * 0.48).toFixed(3)],
  };
  const bbox = computeBBox([
    [pA[0] - 8, pA[1] - 8],
    [pB[0] + 8, pB[1] + 8],
    [pA[0] + 8, pA[1] + 8],
    [pB[0] - 8, pB[1] - 8],
  ]);
  registerAnchors(opts.F, opts.name, ports);
  return { node: g, ports, bbox };
}

// ── 13. ADHESION / CHECKPOINT INTERCELLULAR RECEPTOR PAIR ────────────────────
export function adhesionPair(parent, pA, pB, opts = {}) {
  const svgRoot = getSvgRoot(parent);
  const variant = opts.variant ?? 'integrin'; // 'integrin' | 'checkpoint'
  const dx = pB[0] - pA[0];
  const dy = pB[1] - pA[1];
  const dist = Math.hypot(dx, dy) || 26;
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const s = Math.max(0.68, Math.min(1.25, dist / 28));

  const g = el(parent, 'g', { 'data-part': `adhesion-${variant}` });
  const loc = el(g, 'g', { transform: `translate(${pA[0].toFixed(2)} ${pA[1].toFixed(2)}) rotate(${angleDeg.toFixed(2)})` });

  let tipA = [pA[0] + dx * 0.46, pA[1] + dy * 0.46];
  let tipB = [pA[0] + dx * 0.54, pA[1] + dy * 0.54];

  if (variant === 'checkpoint') {
    // PD-L1 (membrane A, coral) <-> PD-1 (membrane B, purple/blue)
    const matA = resolveMaterial(opts.materialA ?? 'coral');
    const matB = resolveMaterial(opts.materialB ?? 'purple');
    const blocked = Boolean(opts.blocked);
    const gapSplit = blocked ? dist * 0.14 : 0;

    // PD-L1 from pA (0 -> mid - gapSplit)
    const lenA = Math.max(7, dist * 0.47 - gapSplit * 0.5);
    el(loc, 'rect', {
      x: -2.2,
      y: (-1.45 * s).toFixed(2),
      width: (lenA * 0.65 + 2.2).toFixed(2),
      height: (2.9 * s).toFixed(2),
      rx: (1.4 * s).toFixed(2),
      fill: cylinderFill(svgRoot, matA, 90),
      stroke: matA.stroke,
      'stroke-width': 0.62,
    });
    // PD-L1 IgV/IgC rounded dome tip
    el(loc, 'ellipse', {
      cx: (lenA * 0.80).toFixed(2),
      cy: 0,
      rx: (3.2 * s).toFixed(2),
      ry: (2.9 * s).toFixed(2),
      fill: pillowFill(svgRoot, matA, 'body'),
      stroke: matA.stroke,
      'stroke-width': 0.68,
    });

    // PD-1 from pB (dist -> dist - lenB) with complementary concave binding cup
    const lenB = Math.max(7, dist * 0.48 - gapSplit * 0.5);
    const bBase = dist - lenB;
    el(loc, 'rect', {
      x: (bBase + lenB * 0.36).toFixed(2),
      y: (-1.45 * s).toFixed(2),
      width: (lenB * 0.64 + 2.2).toFixed(2),
      height: (2.9 * s).toFixed(2),
      rx: (1.4 * s).toFixed(2),
      fill: cylinderFill(svgRoot, matB, 90),
      stroke: matB.stroke,
      'stroke-width': 0.62,
    });
    const cupX = bBase + lenB * 0.42;
    const cupH = 4.2 * s;
    const cupD = `M${cupX.toFixed(2)},${(-cupH).toFixed(2)}
      L${(bBase - 0.5 * s).toFixed(2)},${(-cupH * 0.92).toFixed(2)}
      Q${(bBase + 3.0 * s).toFixed(2)},0 ${(bBase - 0.5 * s).toFixed(2)},${(cupH * 0.92).toFixed(2)}
      L${cupX.toFixed(2)},${cupH.toFixed(2)}
      Q${(cupX + 2.6 * s).toFixed(2)},0 ${cupX.toFixed(2)},${(-cupH).toFixed(2)} Z`;
    el(loc, 'path', {
      d: cupD,
      fill: pillowFill(svgRoot, matB, 'body'),
      stroke: matB.stroke,
      'stroke-width': 0.68,
      'stroke-linejoin': 'round',
    });

    const rad = (angleDeg * Math.PI) / 180;
    const ux = Math.cos(rad), uy = Math.sin(rad);
    tipA = [+(pA[0] + ux * lenA).toFixed(3), +(pA[1] + uy * lenA).toFixed(3)];
    tipB = [+(pA[0] + ux * (bBase + 1.0 * s)).toFixed(3), +(pA[1] + uy * (bBase + 1.0 * s)).toFixed(3)];
  } else {
    // Integrin pair: beaded VCAM-1 / ICAM-1 (from pA) <-> double-headed VLA-4 / LFA-1 (from pB)
    const matA = resolveMaterial(opts.materialA ?? 'gold');
    const matB = resolveMaterial(opts.materialB ?? 'purple');
    const mid = dist * 0.50;

    // Beaded Ig-superfamily chain from pA (4 linked 2.5D beads)
    const beadN = 4;
    const bFill = pillowFill(svgRoot, matA, 'body');
    el(loc, 'line', { x1: -2, y1: 0, x2: (mid - 1).toFixed(2), y2: 0, stroke: matA.stroke, 'stroke-width': 1.2 });
    for (let i = 0; i < beadN; i++) {
      const bx = ((i + 0.5) / beadN) * (mid - 1.5);
      el(loc, 'ellipse', {
        cx: bx.toFixed(2),
        cy: 0,
        rx: ((mid / beadN) * 0.52).toFixed(2),
        ry: (2.15 * s).toFixed(2),
        fill: bFill,
        stroke: matA.stroke,
        'stroke-width': 0.6,
      });
    }

    // Double-headed α/β integrin anchored at pB
    const headX = mid + 1.5 * s;
    const iFill = cylinderFill(svgRoot, matB, 90);
    for (const side of [-1, 1]) {
      el(loc, 'path', {
        d: `M${(dist + 2.2).toFixed(2)},${(side * 2.2 * s).toFixed(2)} Q${((dist + headX) * 0.52).toFixed(2)},${(side * 3.8 * s).toFixed(2)} ${(headX + 2.4 * s).toFixed(2)},${(side * 1.9 * s).toFixed(2)}`,
        fill: 'none',
        stroke: matB.stroke,
        'stroke-width': (2.5 * s).toFixed(2),
        'stroke-linecap': 'round',
      });
      el(loc, 'path', {
        d: `M${(dist + 2.2).toFixed(2)},${(side * 2.2 * s).toFixed(2)} Q${((dist + headX) * 0.52).toFixed(2)},${(side * 3.8 * s).toFixed(2)} ${(headX + 2.4 * s).toFixed(2)},${(side * 1.9 * s).toFixed(2)}`,
        fill: 'none',
        stroke: matB.base,
        'stroke-width': (1.4 * s).toFixed(2),
        'stroke-linecap': 'round',
      });
    }
    el(loc, 'ellipse', {
      cx: (headX + 2.2 * s).toFixed(2),
      cy: 0,
      rx: (3.2 * s).toFixed(2),
      ry: (3.9 * s).toFixed(2),
      fill: iFill,
      stroke: matB.stroke,
      'stroke-width': 0.68,
    });
  }

  const mx = (pA[0] + pB[0]) / 2;
  const my = (pA[1] + pB[1]) / 2;
  const ports = {
    pA: [+pA[0].toFixed(3), +pA[1].toFixed(3)],
    pB: [+pB[0].toFixed(3), +pB[1].toFixed(3)],
    tipA,
    tipB,
    center: [+mx.toFixed(3), +my.toFixed(3)],
  };
  const bbox = computeBBox([
    [pA[0] - 6, pA[1] - 6],
    [pB[0] + 6, pB[1] + 6],
    [pA[0] + 6, pA[1] + 6],
    [pB[0] - 6, pB[1] - 6],
  ]);
  registerAnchors(opts.F, opts.name, ports);
  return { node: g, ports, bbox };
}

// ── 14. CYTOKINE RECEPTOR (DIMERIC TRANSMEMBRANE RECEPTOR) ───────────────────
export function cytokineReceptor(parent, x, y, angleDeg = -90, opts = {}) {
  const svgRoot = getSvgRoot(parent);
  const mat = resolveMaterial(opts.material ?? 'purple');
  const scale = opts.scale ?? 1.0;
  const len = 12 * scale;
  const g = el(parent, 'g', { 'data-part': 'cytokine-receptor' });
  const loc = el(g, 'g', { transform: `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${Number(angleDeg).toFixed(2)})` });

  // Twin dimer subunits crossing membrane (-4 -> +len) and splaying into a binding cup
  for (const side of [-1, 1]) {
    const d = `M${(-3.8 * scale).toFixed(2)},${(side * 1.45 * scale).toFixed(2)}
      L${(len * 0.52).toFixed(2)},${(side * 1.65 * scale).toFixed(2)}
      Q${(len * 0.85).toFixed(2)},${(side * 4.2 * scale).toFixed(2)} ${len.toFixed(2)},${(side * 4.8 * scale).toFixed(2)}`;
    el(loc, 'path', {
      d,
      fill: 'none',
      stroke: mat.stroke,
      'stroke-width': (3.1 * scale).toFixed(2),
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
    el(loc, 'path', {
      d,
      fill: 'none',
      stroke: mat.base,
      'stroke-width': (1.85 * scale).toFixed(2),
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
    // Rounded ligand-contact knob
    el(loc, 'circle', {
      cx: len.toFixed(2),
      cy: (side * 4.6 * scale).toFixed(2),
      r: (1.65 * scale).toFixed(2),
      fill: pillowFill(svgRoot, mat, 'body'),
      stroke: mat.stroke,
      'stroke-width': 0.52,
    });
  }

  // Optional bound cytokine sphere right inside the dimer pocket
  if (opts.ligand) {
    const lMat = resolveMaterial(opts.ligandMaterial ?? 'gold');
    el(loc, 'circle', {
      cx: (len * 0.96).toFixed(2),
      cy: 0,
      r: (2.6 * scale).toFixed(2),
      fill: pillowFill(svgRoot, lMat, 'body'),
      stroke: lMat.stroke,
      'stroke-width': 0.55,
    });
  }

  const rad = (Number(angleDeg) * Math.PI) / 180;
  const tip = [+(x + Math.cos(rad) * len).toFixed(3), +(y + Math.sin(rad) * len).toFixed(3)];
  const ports = { base: [+x.toFixed(3), +y.toFixed(3)], center: [+x.toFixed(3), +y.toFixed(3)], tip };
  const bbox = { x: x - len, y: y - len, w: len * 2, h: len * 2 };
  registerAnchors(opts.F, opts.name, ports);
  return { node: g, ports, bbox };
}

// ── 15. 2.5D IgG Y-SHAPED ANTIBODY ───────────────────────────────────────────
export function antibody(parent, cx, cy, opts = {}) {
  const svgRoot = getSvgRoot(parent);
  const mat = resolveMaterial(opts.material ?? 'teal');
  const lightMat = resolveMaterial(opts.lightChainMaterial ?? {
    base: mixHex(mat.base, '#FFFFFF', 0.28),
    light: '#FFFFFF',
    shade: mat.base,
    stroke: mat.stroke,
  });
  const scale = opts.scale ?? 1.0;
  const rotDeg = opts.angle ?? opts.rotate ?? 0; // 0 = Fab arms pointing UP (-y), 180 = Fab arms pointing DOWN (+y)
  const g = el(parent, 'g', {
    'data-part': 'antibody',
    transform: `translate(${cx.toFixed(2)} ${cy.toFixed(2)}) rotate(${Number(rotDeg).toFixed(2)})`,
  });

  const pillW = 3.1 * scale;
  const fcLen = 9.2 * scale;
  const fabLen = 8.8 * scale;
  const armAng = 36; // degrees from vertical
  const hcFill = cylinderFill(svgRoot, mat, 0);
  const lcFill = cylinderFill(svgRoot, lightMat, 0);

  // Soft shadow behind Y
  if (opts.shadow) {
    el(g, 'ellipse', { cx: 1 * scale, cy: 1.5 * scale, rx: 9 * scale, ry: 8 * scale, fill: '#334155', opacity: 0.06 });
  }

  // Paired Fc heavy-chain stem (pointing DOWN +y from hinge y=0)
  for (const side of [-1, 1]) {
    el(g, 'rect', {
      x: (side * 1.95 * scale - pillW / 2).toFixed(2),
      y: (0.4 * scale).toFixed(2),
      width: pillW.toFixed(2),
      height: fcLen.toFixed(2),
      rx: (pillW / 2).toFixed(2),
      fill: hcFill,
      stroke: mat.stroke,
      'stroke-width': 0.62,
    });
  }
  // Hinge disulfide bridge bars
  for (const hy of [2.1 * scale, 3.6 * scale]) {
    el(g, 'line', {
      x1: (-1.4 * scale).toFixed(2),
      y1: hy.toFixed(2),
      x2: (1.4 * scale).toFixed(2),
      y2: hy.toFixed(2),
      stroke: mat.stroke,
      'stroke-width': 0.68,
    });
  }

  // Two splayed Fab arms (heavy chain + flanking light chain) pointing UP (-y)
  for (const side of [-1, 1]) {
    const armG = el(g, 'g', { transform: `translate(${(side * 1.6 * scale).toFixed(2)} ${(0.6 * scale).toFixed(2)}) rotate(${side * armAng})` });
    // Heavy chain Fab segment
    el(armG, 'rect', {
      x: (-pillW / 2).toFixed(2),
      y: (-fabLen).toFixed(2),
      width: pillW.toFixed(2),
      height: fabLen.toFixed(2),
      rx: (pillW / 2).toFixed(2),
      fill: hcFill,
      stroke: mat.stroke,
      'stroke-width': 0.62,
    });
    // Flanking light chain segment
    const lcW = pillW * 0.86;
    const lcLen = fabLen * 0.78;
    const lcX = side * (pillW * 0.92);
    el(armG, 'rect', {
      x: (lcX - lcW / 2).toFixed(2),
      y: (-fabLen - 0.1 * scale).toFixed(2),
      width: lcW.toFixed(2),
      height: lcLen.toFixed(2),
      rx: (lcW / 2).toFixed(2),
      fill: lcFill,
      stroke: mat.stroke,
      'stroke-width': 0.58,
    });
    // Heavy-light disulfide link
    el(armG, 'line', {
      x1: (side * pillW * 0.35).toFixed(2),
      y1: (-fabLen * 0.34).toFixed(2),
      x2: (side * pillW * 0.65).toFixed(2),
      y2: (-fabLen * 0.34).toFixed(2),
      stroke: mat.stroke,
      'stroke-width': 0.58,
    });
  }

  const rad = (Number(rotDeg) * Math.PI) / 180;
  const cr = Math.cos(rad), sr = Math.sin(rad);
  const toWorld = (lx, ly) => [+(cx + lx * cr - ly * sr).toFixed(3), +(cy + lx * sr + ly * cr).toFixed(3)];
  const ports = {
    center: [+cx.toFixed(3), +cy.toFixed(3)],
    fabCenter: toWorld(0, -fabLen * 0.82),
    fabLeft: toWorld(-fabLen * 0.68, -fabLen * 0.78),
    fabRight: toWorld(fabLen * 0.68, -fabLen * 0.78),
    fcBase: toWorld(0, fcLen + 0.4 * scale),
  };
  const rBound = 11 * scale;
  const bbox = { x: cx - rBound, y: cy - rBound, w: rBound * 2, h: rBound * 2 };
  registerAnchors(opts.F, opts.name, ports);
  return { node: g, ports, bbox };
}

// ── 16. ER RIBBON (SMOOTH STACKED CISTERNAL SACS + OPTIONAL RIBOSOMES) ───────
export function erRibbon(parent, cx, cy, w = 36, h = 22, opts = {}) {
  const svgRoot = getSvgRoot(parent);
  const mat = resolveMaterial(opts.material ?? 'purple');
  const layers = Math.max(2, Math.min(5, Math.round(opts.layers ?? 3)));
  const rotDeg = opts.angle ?? opts.rotate ?? 0;
  const g = el(parent, 'g', {
    'data-part': 'er-ribbon',
    transform: rotDeg ? `rotate(${rotDeg} ${cx.toFixed(2)} ${cy.toFixed(2)})` : undefined,
  });

  const gap = h / (layers + 0.4);
  const thick = Math.max(3.2, gap * 0.62);
  const grad = linearFill(svgRoot, mat.light, mat.base, mat.shade, 90);

  for (let i = 0; i < layers; i++) {
    const f = (i / Math.max(1, layers - 1)) - 0.5;
    const lw = w * (1 - Math.abs(f) * 0.24);
    const ly = cy + f * (h - thick * 1.1);
    const arch = (opts.arch ?? 4.5) * (1 - i * 0.12);
    const x0 = cx - lw / 2;
    const x1 = cx + lw / 2;
    const halfT = thick / 2;
    const d = `M${x0.toFixed(2)},${(ly + arch * 0.35 - halfT).toFixed(2)}
      Q${cx.toFixed(2)},${(ly - arch - halfT).toFixed(2)} ${x1.toFixed(2)},${(ly + arch * 0.35 - halfT).toFixed(2)}
      A${halfT.toFixed(2)},${halfT.toFixed(2)} 0 0 1 ${x1.toFixed(2)},${(ly + arch * 0.35 + halfT).toFixed(2)}
      Q${cx.toFixed(2)},${(ly - arch + halfT).toFixed(2)} ${x0.toFixed(2)},${(ly + arch * 0.35 + halfT).toFixed(2)}
      A${halfT.toFixed(2)},${halfT.toFixed(2)} 0 0 1 ${x0.toFixed(2)},${(ly + arch * 0.35 - halfT).toFixed(2)} Z`;
    el(g, 'path', {
      d,
      fill: grad,
      stroke: mat.stroke,
      'stroke-width': 0.72,
      'stroke-linejoin': 'round',
    });

    // Optional membrane-bound ribosomes studded cleanly along the outer arc
    if (opts.ribosomes !== false) {
      const ribN = Math.max(3, Math.round(lw / 7.5));
      for (let k = 0; k < ribN; k++) {
        const u = (k + 0.5) / ribN;
        const rx = x0 + u * lw;
        const ry = (1 - u) * (1 - u) * (ly + arch * 0.35) + 2 * (1 - u) * u * (ly - arch) + u * u * (ly + arch * 0.35) - halfT - 0.8;
        el(g, 'circle', {
          cx: rx.toFixed(2),
          cy: ry.toFixed(2),
          r: 1.05,
          fill: mat.nucleusStroke,
          opacity: 0.78,
        });
      }
    }
  }

  const bbox = { x: cx - w / 2, y: cy - h / 2, w, h };
  const ports = portsFromBBox(bbox, cx, cy);
  registerAnchors(opts.F, opts.name, ports);
  return { node: g, ports, bbox };
}

// ── 17. PEPTIDE / CYTOKINE STREAM ALONG SMOOTH CURVE ─────────────────────────
export function peptideStream(parent, pts, opts = {}) {
  const svgRoot = getSvgRoot(parent);
  const mat = resolveMaterial(opts.material ?? 'coral');
  const g = el(parent, 'g', { 'data-part': 'peptide-stream' });

  // Degenerate input guard: return clean empty <g> with valid bbox & ports
  if (!Array.isArray(pts) || pts.length < 2) {
    const emptyBBox = { x: 0, y: 0, w: 0, h: 0 };
    const ports = { start: [0, 0], end: [0, 0], center: [0, 0] };
    registerAnchors(opts.F, opts.name, ports);
    return { node: g, ports, bbox: emptyBBox };
  }

  // Unified curve evaluation shared with curveArrow (2=line, 3=quad Bezier, 4=cubic Bezier, 5+=Catmull-Rom)
  const samples = sampleCurve(pts, 1.2);
  if (samples.length < 2) {
    const p0 = pts[0] || [0, 0];
    const emptyBBox = { x: +p0[0].toFixed(3), y: +p0[1].toFixed(3), w: 0, h: 0 };
    const ports = { start: p0, end: pts[pts.length - 1] || p0, center: p0 };
    registerAnchors(opts.F, opts.name, ports);
    return { node: g, ports, bbox: emptyBBox };
  }

  const totalS = samples[samples.length - 1].s || 1;
  const sampleAtFrac = (frac) => {
    const targetS = Math.max(0, Math.min(1, frac)) * totalS;
    let lo = 0, hi = samples.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].s <= targetS) lo = mid;
      else hi = mid;
    }
    const a = samples[lo], b = samples[hi];
    const span = b.s - a.s;
    const u = span > 1e-9 ? Math.max(0, Math.min(1, (targetS - a.s) / span)) : 0;
    const x = a.x + (b.x - a.x) * u;
    const y = a.y + (b.y - a.y) * u;
    let tx = a.tx + (b.tx - a.tx) * u;
    let ty = a.ty + (b.ty - a.ty) * u;
    const d = Math.hypot(tx, ty) || 1;
    tx /= d;
    ty /= d;
    return { x, y, tx, ty, nx: -ty, ny: tx, s: targetS };
  };

  // Optional pure-vector soft secretion diffusion plume (layered concentric ellipses -> 0 bitmaps on macOS & Linux PDF)
  if (opts.plume) {
    const mid = sampleAtFrac(0.5);
    const first = samples[0], last = samples[samples.length - 1];
    const span = Math.hypot(last.x - first.x, last.y - first.y) || 24;
    const ang = (Math.atan2(last.y - first.y, last.x - first.x) * 180) / Math.PI;
    const plumeColor = typeof opts.plume === 'string' ? opts.plume : mat.base;
    const baseJitterNum = typeof opts.jitter === 'number' ? opts.jitter : 2.6;
    const prx = Math.max(10, span * 0.48);
    const pry = Math.max(5, Math.max(1.5, baseJitterNum) * 3.4);
    for (const [scale, op] of [[1.0, 0.020], [0.76, 0.028], [0.52, 0.034], [0.30, 0.030]]) {
      el(g, 'ellipse', {
        cx: mid.x.toFixed(2),
        cy: mid.y.toFixed(2),
        rx: (prx * scale).toFixed(2),
        ry: (pry * scale).toFixed(2),
        transform: `rotate(${ang.toFixed(1)} ${mid.x.toFixed(2)} ${mid.y.toFixed(2)})`,
        fill: plumeColor,
        'fill-opacity': op,
        stroke: 'none',
        'data-role': 'shadow',
      });
    }
  }

  const bboxPts = opts.arrow !== false ? samples.map((s) => [s.x, s.y]) : [];
  const headSize = opts.head ?? 4.4;

  // Soft dashed/translucent trajectory guide arc UNDERNEATH the floating particles
  if (opts.arrow !== false) {
    const softArrowColor = opts.arrowColor ?? mixHex(mat.stroke, mat.base, 0.20);
    const dashOpt = opts.dash === false ? undefined : (opts.dash ?? [3.0, 2.2]);
    curveArrow(g, pts, {
      color: softArrowColor,
      width: opts.arrowWidth ?? 0.85,
      dash: dashOpt,
      head: headSize,
      end: opts.end ?? 'arrow',
      opacity: opts.arrowOpacity ?? 0.72,
      halo: opts.halo,
    });
    // Include arrowhead / T-bar wings in visible bbox
    const tip = samples[samples.length - 1];
    const hw = headSize * 0.56;
    const ext = Math.max(hw, opts.end === 'bar' ? 4.2 : hw);
    bboxPts.push(
      [tip.x - tip.tx * headSize - tip.ty * ext, tip.y - tip.ty * headSize + tip.tx * ext],
      [tip.x - tip.tx * headSize + tip.ty * ext, tip.y - tip.ty * headSize - tip.tx * ext],
      [tip.x, tip.y]
    );
  }

  const count = Math.max(0, Math.round(opts.count ?? 6));
  const r = opts.r ?? 2.0;
  const shapeOpt = opts.shape ?? 'sphere';
  const mixedCycle = ['sphere', 'capsule', 'diamond', 'hex'];
  const speciesList = Array.isArray(opts.species) && opts.species.length > 0 ? opts.species : null;
  const rng = makeRng(opts.seed ?? 131);
  const [fStart, fEnd] = Array.isArray(opts.range) && opts.range.length === 2
    ? [Math.max(0, Math.min(1, Number(opts.range[0]) || 0)), Math.max(0, Math.min(1, Number(opts.range[1]) || 1))]
    : [0.14, 0.86];

  for (let i = 0; i < count; i++) {
    const f = count === 1 ? (fStart + fEnd) / 2 : (fStart + (i / (count - 1)) * (fEnd - fStart));
    const s = sampleAtFrac(f);
    const localJitter = typeof opts.jitter === 'function'
      ? Number(opts.jitter(f, i, count)) || 0
      : (opts.jitter ?? 2.6);
    // Alternate floating on BOTH sides of the guiding trajectory when jitter > 0; exact centerline when jitter === 0
    const sideSign = i % 2 === 0 ? 1 : -1;
    const lateral = localJitter > 0
      ? sideSign * (r * 0.92 + localJitter * (0.42 + 0.68 * rng()))
      : 0;
    const px = s.x + s.nx * lateral;
    const py = s.y + s.ny * lateral;
    const tangDeg = (Math.atan2(s.ty, s.tx) * 180) / Math.PI;

    const sp = speciesList ? speciesList[i % speciesList.length] : null;
    const pMat = sp?.material ? resolveMaterial(sp.material) : mat;
    const pColor = sp?.color ?? pMat.base;
    const pStroke = sp?.stroke ?? pMat.stroke;
    const pShape = sp?.shape ?? (shapeOpt === 'mixed' ? mixedCycle[i % mixedCycle.length] : shapeOpt);
    // Natural gentle size & opacity attenuation along secretion trajectory
    const atten = 1.04 - 0.16 * f;
    const pr = r * (sp?.scale ?? 1) * atten * (0.86 + rng() * 0.28);
    const pOp = Math.max(0.70, Math.min(0.96, 0.95 - 0.16 * f + (rng() - 0.5) * 0.06));

    drawMicroParticle(g, px, py, pr, {
      color: pColor,
      stroke: pStroke,
      shape: pShape,
      rotate: tangDeg + (rng() - 0.5) * 32,
      strokeWidth: opts.strokeWidth ?? 0.30,
      opacity: pOp,
    });
    const pExt = pr * (pShape === 'diamond' ? 1.3 : pShape === 'capsule' ? 1.25 : 1.08);
    bboxPts.push([px - pExt, py - pExt], [px + pExt, py + pExt]);
  }

  if (!bboxPts.length) bboxPts.push(pts[0]);
  const bbox = computeBBox(bboxPts);
  const ports = {
    start: pts[0],
    end: pts[pts.length - 1],
    center: [+(bbox.x + bbox.w / 2).toFixed(3), +(bbox.y + bbox.h / 2).toFixed(3)],
  };
  registerAnchors(opts.F, opts.name, ports);
  return { node: g, ports, bbox };
}

// ── 18. PROHIBITION BADGE (2.5D GLASSY WHITE-HALO RED BLOCKADE SYMBOL) ───────
export function prohibitionBadge(parent, cx, cy, r = 7.5, opts = {}) {
  const svgRoot = getSvgRoot(parent);
  const color = opts.color ?? '#D14343';
  const darkColor = mixHex(color, '#7F1D1D', 0.32);
  const sw = opts.width ?? Math.max(1.5, r * 0.24);
  const g = el(parent, 'g', { 'data-part': 'prohibition-badge' });
  const diag = r * 0.67;

  // Soft pure-vector shadow pad (zero <filter>)
  el(g, 'circle', {
    cx: (cx + 0.45).toFixed(2),
    cy: (cy + 0.95).toFixed(2),
    r: (r + 1.0).toFixed(2),
    fill: '#334155',
    opacity: 0.08,
    'data-role': 'shadow',
  });
  // Crisp white outer protective halo ring
  el(g, 'circle', {
    cx: cx.toFixed(2),
    cy: cy.toFixed(2),
    r: (r + 1.35).toFixed(2),
    fill: '#FFFFFF',
    opacity: 0.96,
  });
  // Soft translucent radial-gradient red glass disc (opaque stops + element fill-opacity -> 0 PDF bitmaps on macOS & Linux)
  const discGrad = ensureGradient(
    svgRoot,
    'radialGradient',
    `prohib-disc|${color}`,
    { cx: '36%', cy: '30%', r: '72%', gradientUnits: 'objectBoundingBox' },
    [
      ['0%', '#FFFFFF', 1],
      ['55%', '#FEE2E2', 1],
      ['100%', '#FECACA', 1],
    ]
  );
  const ringGrad = ensureGradient(
    svgRoot,
    'linearGradient',
    `prohib-ring|${color}|${darkColor}`,
    { x1: '0%', y1: '0%', x2: '100%', y2: '100%', gradientUnits: 'objectBoundingBox' },
    [
      ['0%', mixHex(color, '#FFFFFF', 0.16), 1],
      ['55%', color, 1],
      ['100%', darkColor, 1],
    ]
  );
  el(g, 'circle', {
    cx: cx.toFixed(2),
    cy: cy.toFixed(2),
    r: r.toFixed(2),
    fill: discGrad,
    'fill-opacity': 0.88,
    stroke: ringGrad,
    'stroke-width': sw.toFixed(2),
  });
  // Centered rounded diagonal slash
  el(g, 'line', {
    x1: (cx - diag).toFixed(2),
    y1: (cy - diag).toFixed(2),
    x2: (cx + diag).toFixed(2),
    y2: (cy + diag).toFixed(2),
    stroke: ringGrad,
    'stroke-width': sw.toFixed(2),
    'stroke-linecap': 'round',
  });
  // Subtle upper-left glass specular crescent
  drawSpecularCrescent(g, cx, cy, r * 0.72, r * 0.72, 0, 0.42);

  const ports = {
    center: [+cx.toFixed(3), +cy.toFixed(3)],
    top: [+cx.toFixed(3), +(cy - r).toFixed(3)],
    bottom: [+cx.toFixed(3), +(cy + r).toFixed(3)],
    left: [+(cx - r).toFixed(3), +cy.toFixed(3)],
    right: [+(cx + r).toFixed(3), +cy.toFixed(3)],
  };
  const bbox = { x: cx - r, y: cy - r, w: r * 2, h: r * 2 };
  registerAnchors(opts.F, opts.name, ports);
  return { node: g, ports, bbox };
}

// ── 19. CALLOUT (WHITE-HALO POINTER LINE + CRISP RINGED DOT + RICH TEXT) ─────
export function callout(parent, from, to, label, opts = {}) {
  const g = el(parent, 'g', { 'data-part': 'callout' });
  const color = opts.lineColor ?? '#64748B';
  const sw = opts.width ?? 0.75;
  const dashStr = opts.dash ? (Array.isArray(opts.dash) ? opts.dash.join(' ') : opts.dash) : undefined;
  const useLineHalo = opts.lineHalo !== false;
  const lineHaloColor = typeof opts.lineHalo === 'string' ? opts.lineHalo : '#FFFFFF';

  if (opts.elbow) {
    const mid = opts.elbow === 'horizontal' ? [to[0], from[1]] : [from[0], to[1]];
    const d = `M${from[0].toFixed(2)},${from[1].toFixed(2)} L${mid[0].toFixed(2)},${mid[1].toFixed(2)} L${to[0].toFixed(2)},${to[1].toFixed(2)}`;
    if (useLineHalo) {
      el(g, 'path', {
        d,
        fill: 'none',
        stroke: lineHaloColor,
        'stroke-width': (sw + 1.8).toFixed(2),
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        opacity: 0.84,
      });
    }
    el(g, 'path', {
      d,
      fill: 'none',
      stroke: color,
      'stroke-width': sw,
      'stroke-dasharray': dashStr,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
  } else {
    if (useLineHalo) {
      line(g, from, to, { color: lineHaloColor, width: sw + 1.8, opacity: 0.84 });
    }
    line(g, from, to, { color, width: sw, dash: opts.dash });
  }
  if (opts.dot !== false) {
    const dotR = opts.dotR ?? 1.55;
    // Crisp white protective outer ring so anchor dot never melts into colored cells/tissues
    el(g, 'circle', {
      cx: from[0].toFixed(2),
      cy: from[1].toFixed(2),
      r: (dotR + 1.05).toFixed(2),
      fill: '#FFFFFF',
      opacity: 0.96,
    });
    el(g, 'circle', {
      cx: from[0].toFixed(2),
      cy: from[1].toFixed(2),
      r: dotR.toFixed(2),
      fill: color,
    });
  }

  const anchor = opts.anchor ?? (to[0] >= from[0] ? 'start' : 'end');
  const padX = anchor === 'start' ? 3.5 : anchor === 'end' ? -3.5 : 0;
  const t = text(g, to[0] + padX, to[1], label, {
    size: opts.size ?? 6.2,
    weight: opts.weight ?? 'normal',
    italic: opts.italic,
    color: opts.color ?? '#1E293B',
    anchor,
    valign: opts.valign ?? 'middle',
    halo: opts.halo ?? false,
    haloWidth: opts.haloWidth ?? 2.4,
    lineGap: opts.lineGap ?? 1.18,
  });

  const tb = t.getBBox();
  const bbox = computeBBox([from, to, [tb.x, tb.y], [tb.x + tb.width, tb.y + tb.height]]);
  const ports = { from, to, center: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2] };
  registerAnchors(opts.F, opts.name, ports);
  return { node: g, textNode: t, ports, bbox };
}

// ── 20. PLANT CELL (HEXAGONAL CELL WALL + VACUOLE + CHLOROPLASTS + NUCLEUS) ──
export function plantCell(parent, cx, cy, w = 44, h = 36, opts = {}) {
  const svgRoot = getSvgRoot(parent);
  const mat = resolveMaterial(opts.material ?? 'plant');
  const vacMat = resolveMaterial('osteoblast');
  const g = el(parent, 'g', { 'data-part': 'plant-cell' });

  const hw = w / 2, hh = h / 2;
  const makeHex = (sx, sy) => [
    [cx - hw * 0.54 * sx, cy - hh * sy],
    [cx + hw * 0.54 * sx, cy - hh * sy],
    [cx + hw * sx, cy],
    [cx + hw * 0.54 * sx, cy + hh * sy],
    [cx - hw * 0.54 * sx, cy + hh * sy],
    [cx - hw * sx, cy],
  ];
  const outerPts = makeHex(1, 1);
  const innerPts = makeHex(0.84, 0.82);
  const outerD = closedSmoothPath(outerPts, 0.12);
  const innerD = closedSmoothPath(innerPts, 0.12);

  if (opts.shadow !== false) {
    el(g, 'path', { d: outerD, transform: 'translate(1.4 2.0)', fill: '#334155', opacity: 0.08 });
  }

  // Thick outer cellulose cell wall
  el(g, 'path', {
    d: outerD,
    fill: pillowFill(svgRoot, mat, 'body'),
    stroke: mat.stroke,
    'stroke-width': 1.25,
    'stroke-linejoin': 'round',
    'data-boundary': 'true',
  });
  // Inner plasma membrane cytoplasm space
  el(g, 'path', {
    d: innerD,
    fill: mat.light,
    stroke: mat.accent,
    'stroke-width': 0.65,
  });

  // Large central translucent vacuole
  const vPts = [
    [cx - hw * 0.44, cy - hh * 0.46],
    [cx + hw * 0.18, cy - hh * 0.50],
    [cx + hw * 0.36, cy - hh * 0.04],
    [cx + hw * 0.24, cy + hh * 0.46],
    [cx - hw * 0.38, cy + hh * 0.42],
    [cx - hw * 0.54, cy + hh * 0.04],
  ];
  el(g, 'path', {
    d: closedSmoothPath(vPts, 0.16),
    fill: pillowFill(svgRoot, vacMat, 'body'),
    stroke: vacMat.stroke,
    'stroke-width': 0.6,
    opacity: 0.72,
  });
  drawSpecularCrescent(g, cx - hw * 0.08, cy - hh * 0.02, hw * 0.34, hh * 0.34, 0, 0.32);

  // Chloroplasts with subtle grana bars
  const chloroCoords = [
    [cx + hw * 0.44, cy - hh * 0.32, -24],
    [cx - hw * 0.46, cy - hh * 0.42, 18],
    [cx + hw * 0.36, cy + hh * 0.42, 26],
  ];
  for (const [x, y, ang] of chloroCoords) {
    const cg = el(g, 'g', { transform: `rotate(${ang} ${x.toFixed(2)} ${y.toFixed(2)})` });
    el(cg, 'ellipse', {
      cx: x.toFixed(2),
      cy: y.toFixed(2),
      rx: (w * 0.115).toFixed(2),
      ry: (h * 0.075).toFixed(2),
      fill: pillowFill(svgRoot, mat, 'nucleus'),
      stroke: mat.nucleusStroke,
      'stroke-width': 0.55,
    });
    for (const dx of [-w * 0.04, 0, w * 0.04]) {
      el(cg, 'line', {
        x1: (x + dx).toFixed(2),
        y1: (y - h * 0.036).toFixed(2),
        x2: (x + dx).toFixed(2),
        y2: (y + h * 0.036).toFixed(2),
        stroke: mat.nucleusStroke,
        'stroke-width': 0.45,
        opacity: 0.65,
      });
    }
  }

  // Eccentric shaded nucleus
  const nucMat = resolveMaterial('purple');
  el(g, 'circle', {
    cx: (cx + hw * 0.42).toFixed(2),
    cy: (cy + hh * 0.06).toFixed(2),
    r: (Math.min(w, h) * 0.15).toFixed(2),
    fill: pillowFill(svgRoot, nucMat, 'nucleus'),
    stroke: nucMat.nucleusStroke,
    'stroke-width': 0.62,
  });

  const boundaryAt = (angleDeg) => {
    const rad = (Number(angleDeg || 0) * Math.PI) / 180;
    const ux = Math.cos(rad), uy = Math.sin(rad);
    // Ray-polygon intersection with outer hexagon
    let bestT = Math.min(hw, hh);
    for (let i = 0; i < outerPts.length; i++) {
      const a = outerPts[i];
      const b = outerPts[(i + 1) % outerPts.length];
      const ex = b[0] - a[0], ey = b[1] - a[1];
      const denom = ux * ey - uy * ex;
      if (Math.abs(denom) < 1e-6) continue;
      const t = ((a[0] - cx) * ey - (a[1] - cy) * ex) / denom;
      const u = ((a[0] - cx) * uy - (a[1] - cy) * ux) / denom;
      if (t > 0 && u >= -0.01 && u <= 1.01) bestT = t;
    }
    return {
      point: [+(cx + ux * bestT).toFixed(3), +(cy + uy * bestT).toFixed(3)],
      normal: [+ux.toFixed(4), +uy.toFixed(4)],
    };
  };

  const bbox = computeBBox(outerPts);
  const ports = {
    center: [+cx.toFixed(3), +cy.toFixed(3)],
    left: boundaryAt(180).point,
    right: boundaryAt(0).point,
    top: boundaryAt(-90).point,
    bottom: boundaryAt(90).point,
  };
  registerAnchors(opts.F, opts.name, ports);
  return { node: g, ports, bbox, boundaryAt };
}

// ── 21. OPEN CANVAS (SIGNATURE BIORENDER PURE-WHITE MULTI-COLUMN LAYOUT) ─────
const DEFAULT_COL_PALETTES = [
  { fill: '#EBF3FA', stroke: '#B6D0E8', titleColor: '#1E4A75', footerFill: '#F3F8FC', footerStroke: '#C5DAEC', footerColor: '#2B567D' },
  { fill: '#F9ECEF', stroke: '#E5BFC8', titleColor: '#843145', footerFill: '#FDF4F6', footerStroke: '#EACAD2', footerColor: '#843145' },
  { fill: '#E8F6EF', stroke: '#B4DEC9', titleColor: '#1D5E46', footerFill: '#F2FAF6', footerStroke: '#C1E4D3', footerColor: '#1D5E46' },
  { fill: '#F2EEFA', stroke: '#CFC3E8', titleColor: '#4A3678', footerFill: '#F8F5FC', footerStroke: '#DACFF0', footerColor: '#4A3678' },
];

export function openCanvas(F, spec = {}) {
  const parent = spec.parent || F.root;
  const svgRoot = getSvgRoot(parent);
  const W = F.W;
  const H = F.H;
  const padX = spec.padX ?? 12;
  const padTop = spec.padTop ?? 9;
  const padBottom = spec.padBottom ?? 9;
  const colGap = spec.colGap ?? 14;
  const columns = Array.isArray(spec.columns) && spec.columns.length >= 2
    ? spec.columns
    : [{ title: 'Stage 1' }, { title: 'Stage 2' }, { title: 'Stage 3' }];

  const g = el(parent, 'g', { 'data-part': 'open-canvas' });

  // Helper for soft 2.5D BioRender capsule (pure-vector shadow + vertical gradient + inner top white highlight)
  const drawSoftCapsule = (container, x, y, w, h, r, fill, stroke, strokeWidth) => {
    el(container, 'rect', {
      x: (x + 0.35).toFixed(2),
      y: (y + 1.1).toFixed(2),
      width: w.toFixed(2),
      height: h.toFixed(2),
      rx: r.toFixed(2),
      ry: r.toFixed(2),
      fill: '#334155',
      opacity: 0.05,
      'data-role': 'shadow',
    });
    const topC = mixHex(fill, '#FFFFFF', 0.45);
    const botC = mixHex(fill, stroke, 0.14);
    const grad = linearFill(svgRoot, topC, fill, botC, 90);
    rect(container, x, y, w, h, { r, fill: grad, stroke, width: strokeWidth });
    const inset = Math.min(w * 0.2, Math.max(r * 0.78, 5));
    if (w - inset * 2 > 8) {
      el(container, 'line', {
        x1: (x + inset).toFixed(2),
        y1: (y + 1.05).toFixed(2),
        x2: (x + w - inset).toFixed(2),
        y2: (y + 1.05).toFixed(2),
        stroke: '#FFFFFF',
        'stroke-width': 0.85,
        'stroke-linecap': 'round',
        opacity: 0.55,
      });
    }
  };

  // Optional top main title capsule or editorial plain title
  let topY = padTop;
  let titleBox = null;
  if (spec.title) {
    const th = spec.titleHeight ?? 20;
    const titleStyle = spec.titleStyle ?? 'capsule';
    if (titleStyle === 'capsule') {
      const capW = spec.titleWidth ?? (W - padX * 2);
      const capX = (W - capW) / 2;
      const tg = el(g, 'g', { 'data-part': 'canvas-title', 'data-label-container': 'true' });
      drawSoftCapsule(
        tg,
        capX,
        topY,
        capW,
        th,
        th / 2,
        spec.titleFill ?? '#EEF4FA',
        spec.titleStroke ?? '#CBDCEB',
        0.75
      );
      text(tg, W / 2, topY + th / 2, spec.title, {
        size: spec.titleSize ?? 9.4,
        weight: 'bold',
        anchor: 'middle',
        valign: 'middle',
        color: spec.titleColor ?? '#1E293B',
        role: 'panel',
      });
      titleBox = { x: capX, y: topY, w: capW, h: th };
    } else {
      text(g, W / 2, topY + th * 0.56, spec.title, {
        size: spec.titleSize ?? 9.8,
        weight: 'bold',
        anchor: 'middle',
        valign: 'middle',
        color: spec.titleColor ?? '#1E293B',
        role: 'panel',
      });
      titleBox = { x: padX, y: topY, w: W - padX * 2, h: th };
    }
    topY += th + (spec.titleGap ?? 8);
  }

  const headerH = spec.headerH ?? 20;
  const hasAnyFooter = columns.some((c) => Boolean(c.footer));
  const footerH = hasAnyFooter ? (spec.footerH ?? 22) : 0;
  const availW = W - padX * 2 - colGap * (columns.length - 1);
  const totalWeight = columns.reduce((sum, c) => sum + (Number(c.weight) || 1), 0);
  const totalColH = H - topY - padBottom;

  const cols = [];
  const dividers = [];
  let curX = padX;

  columns.forEach((col, i) => {
    const cw = (availW * (Number(col.weight) || 1)) / totalWeight;
    const pal = DEFAULT_COL_PALETTES[i % DEFAULT_COL_PALETTES.length];
    const x = curX;
    const y = topY;
    const h = totalColH;

    // Soft pastel 2.5D top column header capsule
    const hdrG = el(g, 'g', { 'data-part': 'column-header', 'data-label-container': 'true' });
    drawSoftCapsule(
      hdrG,
      x,
      y,
      cw,
      headerH,
      col.headerRadius ?? headerH / 2,
      col.fill ?? pal.fill,
      col.stroke ?? pal.stroke,
      0.78
    );
    text(hdrG, x + cw / 2, y + headerH / 2, col.title || `Panel ${i + 1}`, {
      size: col.titleSize ?? spec.colTitleSize ?? 7.4,
      weight: 'bold',
      anchor: 'middle',
      valign: 'middle',
      color: col.titleColor ?? pal.titleColor,
      role: 'panel',
    });

    // Optional soft pastel 2.5D bottom conclusion capsule
    let footerBox = null;
    if (col.footer) {
      const fy = y + h - footerH;
      const ftrG = el(g, 'g', { 'data-part': 'column-footer', 'data-label-container': 'true' });
      drawSoftCapsule(
        ftrG,
        x + 2,
        fy,
        cw - 4,
        footerH,
        col.footerRadius ?? Math.min(8, footerH / 2),
        col.footerFill ?? pal.footerFill,
        col.footerStroke ?? pal.footerStroke,
        0.72
      );
      text(ftrG, x + cw / 2, fy + footerH / 2, col.footer, {
        size: col.footerSize ?? spec.footerSize ?? 6.2,
        weight: col.footerWeight ?? 'bold',
        anchor: 'middle',
        valign: 'middle',
        color: col.footerColor ?? pal.footerColor,
        lineGap: 1.15,
        role: 'panel',
      });
      footerBox = { x: x + 2, y: fy, w: cw - 4, h: footerH };
    }

    const contentY = y + headerH + 6;
    const contentH = h - headerH - 6 - (footerBox ? footerH + 6 : 0);
    const content = {
      x: +x.toFixed(3),
      y: +contentY.toFixed(3),
      w: +cw.toFixed(3),
      h: +contentH.toFixed(3),
      cx: +(x + cw / 2).toFixed(3),
      cy: +(contentY + contentH / 2).toFixed(3),
    };

    cols.push({
      index: i,
      x: +x.toFixed(3),
      y: +y.toFixed(3),
      w: +cw.toFixed(3),
      h: +h.toFixed(3),
      cx: +(x + cw / 2).toFixed(3),
      cy: +(y + h / 2).toFixed(3),
      header: { x: +x.toFixed(3), y: +y.toFixed(3), w: +cw.toFixed(3), h: headerH },
      content,
      footer: footerBox,
    });

    // Vertically fading gradient dashed divider + refined BioRender swallowtail transition arrow
    if (i < columns.length - 1) {
      const divX = x + cw + colGap / 2;
      const divTop = y + headerH + 4;
      const divBot = y + h - 4;
      if (spec.dividers !== false) {
        const divColor = spec.dividerColor ?? '#B8C7D6';
        const divFade = mixHex(divColor, '#FFFFFF', 0.92);
        // userSpaceOnUse + opaque fade stops guarantees crisp fading vertical dashed line AND 0 PDF bitmaps on macOS & Linux
        const divGrad = ensureGradient(
          svgRoot,
          'linearGradient',
          `col-div|${divColor}|${divTop.toFixed(1)}->${divBot.toFixed(1)}`,
          {
            x1: '0',
            y1: divTop.toFixed(2),
            x2: '0',
            y2: divBot.toFixed(2),
            gradientUnits: 'userSpaceOnUse',
          },
          [
            ['0%', divFade, 1],
            ['14%', divColor, 1],
            ['86%', divColor, 1],
            ['100%', divFade, 1],
          ]
        );
        el(g, 'line', {
          x1: divX.toFixed(2),
          y1: divTop.toFixed(2),
          x2: divX.toFixed(2),
          y2: divBot.toFixed(2),
          stroke: divGrad,
          'stroke-width': 0.88,
          'stroke-dasharray': '3.5 3',
          'stroke-linecap': 'round',
          'data-boundary': 'true',
          'data-part': 'column-divider',
        });
      }
      if (spec.arrows !== false) {
        const ay = spec.arrowY ?? (y + headerH / 2);
        const ax0 = divX - Math.min(4.8, colGap * 0.36);
        const ax1 = divX + Math.min(4.8, colGap * 0.36);
        curveArrow(g, [[ax0, ay], [ax1, ay]], {
          color: spec.arrowColor ?? '#64748B',
          width: 1.22,
          head: 5.0,
          headWidth: 3.15,
        });
      }
      dividers.push({ x: +divX.toFixed(3), top: +divTop.toFixed(3), bottom: +divBot.toFixed(3) });
    }

    curX += cw + colGap;
  });

  const ports = { center: [W / 2, H / 2], top: [W / 2, topY], bottom: [W / 2, H - padBottom] };
  const bbox = { x: padX, y: padTop, w: W - padX * 2, h: H - padTop - padBottom };
  return { node: g, titleBox, cols, dividers, ports, bbox };
}
