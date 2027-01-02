// Built-in standalone BioRender-style SVG schematic engine for bio-vector-kit.
// Ensures anyone cloning the open-source repo can render publication-grade mechanisms
// with ZERO external dependencies (automatically enhanced by companion bio.js when present).
// Units: 1 unit = 1 pt at final print size (1 mm = 72 / 25.4 pt).

export const MM = 72 / 25.4;
export const mm = (v) => v * MM;
const NS = 'http://www.w3.org/2000/svg';
let uid = 0;

// Lightweight zero-dependency color & shared <defs> gradient helpers for 2.5D vector shading.
const _SE_GRAD_REGISTRY = new WeakMap();
const _SVG_NS_MAP = new WeakMap();
let _svgNsSeq = 0;

export function getSvgNamespace(svgRoot) {
  if (!svgRoot) return `s${++_svgNsSeq}`;
  let ns = _SVG_NS_MAP.get(svgRoot);
  if (!ns) {
    ns = `s${++_svgNsSeq}`;
    _SVG_NS_MAP.set(svgRoot, ns);
  }
  return ns;
}

function _isHexColor(color) {
  return typeof color === 'string' && /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(color.trim());
}

function _parseHex(hex) {
  if (!hex || typeof hex !== 'string') return [120, 140, 160];
  let h = hex.trim().replace(/^#/, '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  if (h.length < 6) return [120, 140, 160];
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b) ? [r, g, b] : [120, 140, 160];
}

function _toHex(r, g, b) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

function _mixHex(hexA, hexB, t) {
  const a = _parseHex(hexA);
  const b = _parseHex(hexB);
  return _toHex(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
}

function _getSvgRoot(parent) {
  const node = (parent && parent.node) || parent;
  if (!node) return document.querySelector('#host svg');
  if (node.tagName && node.tagName.toLowerCase() === 'svg') return node;
  return node.ownerSVGElement || document.querySelector('#host svg');
}

function _ensureGrad(svgRoot, kind, key, attrs, stops) {
  if (!svgRoot) return stops[1]?.[1] || stops[0]?.[1] || '#CBD5E1';
  let state = _SE_GRAD_REGISTRY.get(svgRoot);
  if (!state) {
    let defs = svgRoot.querySelector('defs');
    if (!defs) {
      defs = el(null, 'defs');
      svgRoot.insertBefore(defs, svgRoot.firstChild);
    }
    state = { defs, map: new Map(), seq: 0, ns: getSvgNamespace(svgRoot) };
    _SE_GRAD_REGISTRY.set(svgRoot, state);
  }
  const fullKey = `${kind}|${key}`;
  if (state.map.has(fullKey)) return `url(#${state.map.get(fullKey)})`;
  const id = `bvk-${state.ns}-se-g-${++state.seq}`;
  const g = el(state.defs, kind, { id, ...attrs });
  for (const [offset, color, opacity] of stops) {
    const st = { offset, 'stop-color': color };
    if (opacity !== undefined && opacity !== 1) st['stop-opacity'] = opacity;
    el(g, 'stop', st);
  }
  state.map.set(fullKey, id);
  return `url(#${id})`;
}

function _sphereGrad(svgRoot, fill, stroke) {
  if (!_isHexColor(fill)) return fill;
  const hi = _mixHex(fill, '#FFFFFF', 0.68);
  const sh = _isHexColor(stroke) ? _mixHex(fill, stroke, 0.48) : _mixHex(fill, '#1E293B', 0.28);
  return _ensureGrad(
    svgRoot,
    'radialGradient',
    `sph|${fill}|${sh}`,
    { cx: '33%', cy: '28%', fx: '29%', fy: '25%', r: '72%', gradientUnits: 'objectBoundingBox' },
    [
      ['0%', hi, 1],
      ['48%', fill, 1],
      ['100%', sh, 1],
    ]
  );
}

function _capsuleGrad(svgRoot, fill, stroke) {
  if (!_isHexColor(fill)) return fill;
  const top = _mixHex(fill, '#FFFFFF', 0.44);
  const bot = _isHexColor(stroke) ? _mixHex(fill, stroke, 0.14) : _mixHex(fill, '#1E293B', 0.08);
  return _ensureGrad(
    svgRoot,
    'linearGradient',
    `cap|${fill}|${bot}`,
    { x1: '0%', y1: '0%', x2: '0%', y2: '100%', gradientUnits: 'objectBoundingBox' },
    [
      ['0%', top, 1],
      ['52%', fill, 1],
      ['100%', bot, 1],
    ]
  );
}

function _cylinderGrad(svgRoot, fill, stroke, vertical = false) {
  if (!_isHexColor(fill)) return fill;
  const hi = _mixHex(fill, '#FFFFFF', 0.52);
  const sh = _isHexColor(stroke) ? _mixHex(fill, stroke, 0.36) : _mixHex(fill, '#1E293B', 0.25);
  const coords = vertical
    ? { x1: '0%', y1: '0%', x2: '0%', y2: '100%' }
    : { x1: '0%', y1: '0%', x2: '100%', y2: '0%' };
  return _ensureGrad(
    svgRoot,
    'linearGradient',
    `cyl|${vertical ? 'v' : 'h'}|${fill}|${sh}`,
    { ...coords, gradientUnits: 'objectBoundingBox' },
    [
      ['0%', sh, 1],
      ['32%', hi, 1],
      ['64%', fill, 1],
      ['100%', sh, 1],
    ]
  );
}

function _stealthHeadPath(tipX, tipY, ux, uy, head, hw) {
  const bx = tipX - ux * head;
  const by = tipY - uy * head;
  const w1x = bx - uy * hw;
  const w1y = by + ux * hw;
  const w2x = bx + uy * hw;
  const w2y = by - ux * hw;
  // Control point 44% of head forward from baseline yields ~22% concave notch at curve midpoint
  const cx = tipX - ux * (head * 0.56);
  const cy = tipY - uy * (head * 0.56);
  return `M${tipX.toFixed(2)},${tipY.toFixed(2)} L${w1x.toFixed(2)},${w1y.toFixed(2)} Q${cx.toFixed(2)},${cy.toFixed(2)} ${w2x.toFixed(2)},${w2y.toFixed(2)} Z`;
}

export function el(parent, tag, attrs = {}, textContent) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null) node.setAttribute(k, String(v));
  }
  if (textContent !== undefined) node.textContent = String(textContent);
  if (parent) ((parent && parent.node) || parent).appendChild(node);
  return node;
}

export function createFigure(host, spec = {}) {
  const widthMM = spec.widthMM ?? 183;
  const heightMM = spec.heightMM ?? 110;
  const W = mm(widthMM);
  const H = mm(heightMM);
  const svg = el(host, 'svg', {
    xmlns: NS,
    width: `${widthMM}mm`,
    height: `${heightMM}mm`,
    viewBox: `0 0 ${W.toFixed(3)} ${H.toFixed(3)}`,
  });
  const defs = el(svg, 'defs');
  el(svg, 'rect', {
    x: 0,
    y: 0,
    width: W,
    height: H,
    fill: spec.background ?? '#FFFFFF',
    'data-role': 'background',
  });
  const root = el(svg, 'g', { id: 'figure-root' });
  const anchors = {};
  return {
    name: spec.name ?? 'figure',
    widthMM,
    heightMM,
    W,
    H,
    svg,
    defs,
    root,
    anchors,
    anchor(name, pt) {
      anchors[name] = pt;
      return pt;
    },
  };
}

export function group(parent, opts = {}) {
  const attrs = {};
  if (opts.id) attrs.id = opts.id;
  if (opts.opacity !== undefined) attrs.opacity = opts.opacity;
  const tr = [];
  if (opts.x || opts.y) tr.push(`translate(${opts.x ?? 0} ${opts.y ?? 0})`);
  if (opts.rotate) tr.push(`rotate(${opts.rotate})`);
  if (opts.scale) tr.push(`scale(${opts.scale})`);
  if (tr.length) attrs.transform = tr.join(' ');
  return el(parent, 'g', attrs);
}

export function rect(parent, x, y, w, h, opts = {}) {
  return el(parent, 'rect', {
    x,
    y,
    width: w,
    height: h,
    rx: opts.rx ?? opts.r ?? 0,
    ry: opts.ry ?? opts.r ?? 0,
    fill: opts.fill ?? 'none',
    stroke: opts.stroke ?? 'none',
    'stroke-width': opts.stroke ? (opts.width ?? 0.8) : undefined,
    'stroke-dasharray': opts.dash ? (Array.isArray(opts.dash) ? opts.dash.join(' ') : opts.dash) : undefined,
    opacity: opts.opacity,
  });
}

export function circle(parent, cx, cy, r, opts = {}) {
  return el(parent, 'circle', {
    cx,
    cy,
    r,
    fill: opts.fill ?? 'none',
    stroke: opts.stroke ?? 'none',
    'stroke-width': opts.stroke ? (opts.width ?? 0.8) : undefined,
    opacity: opts.opacity,
  });
}

export function line(parent, a, b, opts = {}) {
  return el(parent, 'line', {
    x1: a[0],
    y1: a[1],
    x2: b[0],
    y2: b[1],
    stroke: opts.stroke ?? opts.color ?? '#334155',
    'stroke-width': opts.width ?? 0.9,
    'stroke-linecap': opts.cap ?? 'round',
    'stroke-dasharray': opts.dash ? (Array.isArray(opts.dash) ? opts.dash.join(' ') : opts.dash) : undefined,
    opacity: opts.opacity,
  });
}

// Lightweight rich text: supports **bold**, *italic*, _{sub}, ^{sup}, and \n newlines.
function parseInline(str) {
  const runs = [];
  let i = 0, buf = '', bd = false, it = false;
  const flush = (shift = 0) => { if (buf) runs.push({ t: buf, bd, it, shift }); buf = ''; };
  while (i < str.length) {
    const c = str[i];
    if (c === '*' && str[i + 1] === '*') { flush(); bd = !bd; i += 2; continue; }
    if (c === '*') { flush(); it = !it; i++; continue; }
    if ((c === '^' || c === '_') && str[i + 1] === '{') {
      const end = str.indexOf('}', i + 2);
      if (end > i + 2) {
        flush();
        runs.push({ t: str.slice(i + 2, end), bd, it, shift: c === '^' ? 1 : -1 });
        i = end + 1;
        continue;
      }
    }
    if (c === '\n') { flush(); runs.push({ br: true }); i++; continue; }
    buf += c;
    i++;
  }
  flush();
  return runs;
}

export function text(parent, x, y, str, opts = {}) {
  const size = opts.size ?? 7.5;
  const t = el(parent, 'text', {
    x,
    y,
    'font-family': opts.family ?? '"Helvetica Neue", Helvetica, Arial, "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif',
    'font-size': size,
    'font-weight': opts.weight ?? 'normal',
    'font-style': opts.italic ? 'italic' : 'normal',
    fill: opts.color ?? '#1E293B',
    'text-anchor': opts.anchor ?? 'start',
    'data-role': opts.role ?? 'label',
  });
  if (opts.halo) {
    t.setAttribute('paint-order', 'stroke');
    t.setAttribute('stroke', opts.halo === true ? '#FFFFFF' : opts.halo);
    t.setAttribute('stroke-width', String(opts.haloWidth ?? size * 0.35));
    t.setAttribute('stroke-linejoin', 'round');
  }
  const lines = [[]];
  for (const r of parseInline(String(str))) r.br ? lines.push([]) : lines[lines.length - 1].push(r);
  const lh = size * (opts.lineGap ?? 1.2);
  lines.forEach((runs, li) => {
    let cur = 0;
    runs.forEach((r, ri) => {
      const ts = el(t, 'tspan', {}, r.t);
      if (ri === 0) {
        ts.setAttribute('x', String(x));
        if (li > 0) ts.setAttribute('dy', String(lh));
      }
      const want = r.shift === -1 ? size * 0.25 : r.shift === 1 ? -size * 0.34 : 0;
      const dy = want - cur;
      if (dy) ts.setAttribute('dy', String((ri === 0 && li > 0 ? lh : 0) + dy));
      cur = want;
      if (r.shift) ts.setAttribute('font-size', String(size * 0.72));
      if (r.bd) ts.setAttribute('font-weight', 'bold');
      if (r.it) ts.setAttribute('font-style', 'italic');
    });
    if (cur !== 0) el(t, 'tspan', { dy: String(-cur) }, '\u200B');
  });
  if (opts.valign && opts.valign !== 'baseline') {
    const b = t.getBBox();
    let dy = 0;
    if (opts.valign === 'middle') dy = y - (b.y + b.height / 2);
    else if (opts.valign === 'top') dy = y - b.y;
    else if (opts.valign === 'bottom') dy = y - (b.y + b.height);
    t.setAttribute('transform', `translate(0 ${dy.toFixed(3)})`);
  }
  return t;
}

/**
 * Clean pill/callout label box (BioRender 2.5D protein/pathway badge with soft top sheen).
 */
export function badge(parent, cx, cy, label, opts = {}) {
  const svgRoot = _getSvgRoot(parent);
  const size = opts.size ?? 7;
  const px = opts.px ?? 6;
  const py = opts.py ?? 3.2;
  const fill = opts.fill ?? '#E2EEF4';
  const stroke = opts.stroke ?? '#4A90A4';
  const g = el(parent, 'g', { 'data-part': 'badge', 'data-label-container': 'true' });
  const tmp = text(g, cx, cy, label, { size, weight: opts.weight ?? 'bold', anchor: 'middle', valign: 'middle', color: opts.color ?? '#1E293B' });
  const b = tmp.getBBox();
  const w = opts.w ?? b.width + px * 2;
  const h = opts.h ?? b.height + py * 2;
  const rx = opts.r ?? h / 2;
  const x = cx - w / 2;
  const y = cy - h / 2;

  // Subtle pure-vector grounding shadow pad (zero <filter>)
  if (opts.shadow !== false) {
    const sh = el(null, 'rect', {
      x: (x + 0.35).toFixed(2),
      y: (y + 1.05).toFixed(2),
      width: w.toFixed(2),
      height: h.toFixed(2),
      rx: rx.toFixed(2),
      ry: rx.toFixed(2),
      fill: '#334155',
      opacity: 0.055,
      'data-role': 'shadow',
    });
    g.insertBefore(sh, tmp);
  }

  const gradFill = fill.startsWith('url(') || fill === 'none' ? fill : _capsuleGrad(svgRoot, fill, stroke);
  const r = el(null, 'rect', {
    x: x.toFixed(2),
    y: y.toFixed(2),
    width: w.toFixed(2),
    height: h.toFixed(2),
    rx: rx.toFixed(2),
    ry: rx.toFixed(2),
    fill: gradFill,
    stroke,
    'stroke-width': opts.width ?? 0.8,
  });
  g.insertBefore(r, tmp);

  // Delicate inner top-edge white specular highlight bar
  const inset = Math.min(w * 0.25, Math.max(rx * 0.72, 3));
  if (w - inset * 2 > 4) {
    const hl = el(null, 'line', {
      x1: (x + inset).toFixed(2),
      y1: (y + 1.05).toFixed(2),
      x2: (x + w - inset).toFixed(2),
      y2: (y + 1.05).toFixed(2),
      stroke: '#FFFFFF',
      'stroke-width': 0.8,
      'stroke-linecap': 'round',
      opacity: 0.55,
    });
    g.insertBefore(hl, tmp);
  }

  return {
    node: g,
    ports: { center: [cx, cy], left: [cx - w / 2, cy], right: [cx + w / 2, cy], top: [cx, cy - h / 2], bottom: [cx, cy + h / 2] },
  };
}

// Catmull-Rom smooth polyline sampler (used by bilayer / cellLayer / boneTrabecula)
export function sampleSmooth(pts, step, closed = false) {
  if (!Array.isArray(pts) || pts.length < 2) return [];
  const P = closed ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts[pts.length - 1]];
  const dense = [];
  const segs = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = P[i], p1 = P[i + 1], p2 = P[i + 2], p3 = P[i + 3];
    const approx = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const sub = Math.max(8, Math.ceil(approx / 1.5));
    for (let k = 0; k < sub; k++) {
      const t = k / sub, t2 = t * t, t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      dense.push([x, y]);
    }
  }
  if (closed) {
    if (dense.length >= 1) dense.push([dense[0][0], dense[0][1]]);
  } else {
    dense.push(pts[pts.length - 1]);
  }

  // Arc-length resample
  const cum = [0];
  for (let i = 1; i < dense.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  }
  const total = cum[cum.length - 1];
  if (total < 1e-6) {
    // Degenerate all-coincident points: guarantee valid unit normal [0, -1]
    const [x, y] = dense[0] || pts[0];
    return [
      { x, y, tx: 1, ty: 0, nx: 0, ny: -1, s: 0 },
      { x, y, tx: 1, ty: 0, nx: 0, ny: -1, s: 0 },
    ];
  }
  const st = Math.max(0.25, Number(step) || 2.0);
  const n = Math.max(2, Math.floor(total / st));
  const out = [];
  let j = 0;
  for (let k = 0; k <= n; k++) {
    const s = (k / n) * total;
    while (j < cum.length - 2 && cum[j + 1] < s) j++;
    const span = cum[j + 1] - cum[j];
    const f = span > 1e-9 ? (s - cum[j]) / span : 0;
    const x = dense[j][0] + (dense[j + 1][0] - dense[j][0]) * f;
    const y = dense[j][1] + (dense[j + 1][1] - dense[j][1]) * f;
    let dx = dense[j + 1][0] - dense[j][0];
    let dy = dense[j + 1][1] - dense[j][1];
    let d = Math.hypot(dx, dy);
    if (d < 1e-9) {
      // Search outward for nearest distinct segment
      for (let off = 1; off < dense.length && d < 1e-9; off++) {
        const i0 = Math.max(0, j - off);
        const i1 = Math.min(dense.length - 1, j + 1 + off);
        dx = dense[i1][0] - dense[i0][0];
        dy = dense[i1][1] - dense[i0][1];
        d = Math.hypot(dx, dy);
      }
    }
    const tx = d > 1e-9 ? dx / d : 1;
    const ty = d > 1e-9 ? dy / d : 0;
    const nx = d > 1e-9 ? -ty : 0;
    const ny = d > 1e-9 ? tx : -1;
    out.push({ x, y, tx, ty, nx, ny, s });
  }
  return out;
}

/**
 * Unified curve evaluator & equal-arc-length sampler shared by curveArrow and peptideStream.
 * - 2 pts: exact straight line
 * - 3 pts: exact quadratic Bezier
 * - 4 pts: exact cubic Bezier
 * - 5+ pts: Catmull-Rom smooth spline
 * Returns array of { x, y, tx, ty, nx, ny, s } with unit tangents/normals and cumulative arc length s.
 */
export function sampleCurve(pts, step = 2.0) {
  if (!Array.isArray(pts) || pts.length < 2) return [];
  const st = Math.max(0.25, Number(step) || 2.0);
  const nPts = pts.length;

  if (nPts === 2) {
    const [p0, p1] = pts;
    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const total = Math.hypot(dx, dy);
    if (total < 1e-6) return [];
    const tx = dx / total, ty = dy / total;
    const nx = -ty, ny = tx;
    const n = Math.max(2, Math.ceil(total / st));
    const out = [];
    for (let k = 0; k <= n; k++) {
      const f = k / n;
      out.push({
        x: p0[0] + dx * f,
        y: p0[1] + dy * f,
        tx,
        ty,
        nx,
        ny,
        s: f * total,
      });
    }
    return out;
  }

  if (nPts === 3 || nPts === 4) {
    const evalPos = nPts === 3
      ? (t) => {
          const m = 1 - t;
          return [
            m * m * pts[0][0] + 2 * m * t * pts[1][0] + t * t * pts[2][0],
            m * m * pts[0][1] + 2 * m * t * pts[1][1] + t * t * pts[2][1],
          ];
        }
      : (t) => {
          const m = 1 - t;
          return [
            m * m * m * pts[0][0] + 3 * m * m * t * pts[1][0] + 3 * m * t * t * pts[2][0] + t * t * t * pts[3][0],
            m * m * m * pts[0][1] + 3 * m * m * t * pts[1][1] + 3 * m * t * t * pts[2][1] + t * t * t * pts[3][1],
          ];
        };

    const evalDeriv = nPts === 3
      ? (t) => {
          const m = 1 - t;
          return [
            2 * m * (pts[1][0] - pts[0][0]) + 2 * t * (pts[2][0] - pts[1][0]),
            2 * m * (pts[1][1] - pts[0][1]) + 2 * t * (pts[2][1] - pts[1][1]),
          ];
        }
      : (t) => {
          const m = 1 - t;
          return [
            3 * m * m * (pts[1][0] - pts[0][0]) + 6 * m * t * (pts[2][0] - pts[1][0]) + 3 * t * t * (pts[3][0] - pts[2][0]),
            3 * m * m * (pts[1][1] - pts[0][1]) + 6 * m * t * (pts[2][1] - pts[1][1]) + 3 * t * t * (pts[3][1] - pts[2][1]),
          ];
        };

    let chordSum = 0;
    for (let i = 1; i < nPts; i++) {
      chordSum += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    }
    if (chordSum < 1e-6) return [];

    const sub = Math.max(64, Math.min(512, Math.ceil(chordSum / 0.5)));
    const dense = [];
    const tVals = [];
    const cum = [0];
    for (let i = 0; i <= sub; i++) {
      const t = i / sub;
      const p = evalPos(t);
      dense.push(p);
      tVals.push(t);
      if (i > 0) cum.push(cum[i - 1] + Math.hypot(p[0] - dense[i - 1][0], p[1] - dense[i - 1][1]));
    }
    const total = cum[sub];
    if (total < 1e-6) return [];

    // Helper for degenerate endpoint tangents (e.g., coincident control points P2===P3)
    const fallbackDir = (t) => {
      if (t >= 0.5) {
        const tip = pts[nPts - 1];
        for (let k = nPts - 2; k >= 0; k--) {
          const dx = tip[0] - pts[k][0], dy = tip[1] - pts[k][1];
          const d = Math.hypot(dx, dy);
          if (d > 1e-6) return [dx / d, dy / d];
        }
      } else {
        const start = pts[0];
        for (let k = 1; k < nPts; k++) {
          const dx = pts[k][0] - start[0], dy = pts[k][1] - start[1];
          const d = Math.hypot(dx, dy);
          if (d > 1e-6) return [dx / d, dy / d];
        }
      }
      return [1, 0];
    };

    const n = Math.max(2, Math.ceil(total / st));
    const out = [];
    let j = 0;
    for (let k = 0; k <= n; k++) {
      const s = (k / n) * total;
      while (j < sub - 1 && cum[j + 1] < s) j++;
      const span = cum[j + 1] - cum[j];
      const f = span > 1e-9 ? Math.max(0, Math.min(1, (s - cum[j]) / span)) : 0;
      const t = k === 0 ? 0 : (k === n ? 1 : tVals[j] + (tVals[j + 1] - tVals[j]) * f);
      const [x, y] = evalPos(t);
      let [dx, dy] = evalDeriv(t);
      let d = Math.hypot(dx, dy);
      if (d < 1e-6) {
        // Try tiny interior perturbation first, then control-point backward/forward fallback
        const tPert = t >= 0.5 ? Math.max(0, t - 1e-4) : Math.min(1, t + 1e-4);
        [dx, dy] = evalDeriv(tPert);
        d = Math.hypot(dx, dy);
        if (d < 1e-6) {
          [dx, dy] = fallbackDir(t);
          d = 1;
        }
      }
      const tx = dx / d, ty = dy / d;
      out.push({ x, y, tx, ty, nx: -ty, ny: tx, s, t });
    }
    return out;
  }

  // 5+ points: Catmull-Rom smooth spline
  const sm = sampleSmooth(pts, st, false);
  if (sm.length < 2) return [];
  const total = sm[sm.length - 1].s;
  return total < 1e-6 ? [] : sm;
}

/**
 * Smooth procedural 2.5D phospholipid bilayer brush along any open or closed curve.
 * Reuses 1 shared radialGradient per (headFill, headStroke) and draws gentle wavy S-curve tails.
 */
export function bilayer(parent, pts, opts = {}) {
  const svgRoot = _getSvgRoot(parent);
  const half = opts.half ?? 6.0;
  const r = opts.r ?? half * 0.34;
  const step = opts.step ?? r * 2.18;
  const headFill = opts.head ?? '#E8B87D';
  const headStroke = opts.headStroke ?? '#9C6B3B';
  const tailColor = opts.tail ?? '#B58450';
  const g = el(parent, 'g', { 'data-part': 'bilayer' });
  const samples = sampleSmooth(pts, step, Boolean(opts.closed));

  // Optional soft warm hydrophobic core band (preserves data-boundary="true")
  if (samples.length > 2) {
    const d = samples.map((s, i) => `${i === 0 ? 'M' : 'L'}${s.x.toFixed(2)},${s.y.toFixed(2)}`).join(' ') + (opts.closed ? ' Z' : '');
    if (opts.band !== false) {
      el(g, 'path', { d, fill: 'none', stroke: opts.bandColor ?? '#FFF9F0', 'stroke-width': (half * 1.92).toFixed(2), 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'data-boundary': 'true' });
      el(g, 'path', { d, fill: 'none', stroke: _mixHex(headFill, '#FFF8EE', 0.72), 'stroke-width': (half * 1.15).toFixed(2), 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.45 });
    } else {
      el(g, 'path', { d, fill: 'none', stroke: 'none', 'data-boundary': 'true' });
    }
  }

  // 1 shared 2.5D radial gradient for all phospholipid heads of this (headFill, headStroke) pair
  const headGrad = headFill.startsWith('url(') ? headFill : _sphereGrad(svgRoot, headFill, headStroke);
  const off = r * 0.37;
  const wob = r * 0.28;

  samples.forEach((s, idx) => {
    // For closed loops, samples[last] duplicates samples[0] for exact pointAt(1)===pointAt(0); skip duplicate drawing
    if (opts.closed && idx === samples.length - 1 && samples.length > 1) return;
    const phase = idx % 2 === 0 ? 1 : -1;
    for (const side of opts.leaflets ?? [1, -1]) {
      const hx = s.x + s.nx * half * side;
      const hy = s.y + s.ny * half * side;
      const sx0 = s.x + s.nx * (half - r * 0.55) * side;
      const sy0 = s.y + s.ny * (half - r * 0.55) * side;
      const tx0 = s.x + s.nx * (half * 0.12) * side;
      const ty0 = s.y + s.ny * (half * 0.12) * side;

      // Two gentle wavy S-curve fatty-acyl hydrophobic tails
      for (const tSide of [-1, 1]) {
        const ax = sx0 + s.tx * off * tSide;
        const ay = sy0 + s.ty * off * tSide;
        const bx = tx0 + s.tx * (off * 0.92) * tSide;
        const by = ty0 + s.ty * (off * 0.92) * tSide;
        const wDir = tSide * phase;
        const c1x = ax + (bx - ax) * 0.34 + s.tx * wob * wDir;
        const c1y = ay + (by - ay) * 0.34 + s.ty * wob * wDir;
        const c2x = ax + (bx - ax) * 0.68 - s.tx * wob * wDir;
        const c2y = ay + (by - ay) * 0.68 - s.ty * wob * wDir;
        el(g, 'path', {
          d: `M${ax.toFixed(2)},${ay.toFixed(2)} C${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${bx.toFixed(2)},${by.toFixed(2)}`,
          fill: 'none',
          stroke: tailColor,
          'stroke-width': 0.52,
          'stroke-linecap': 'round',
          opacity: 0.86,
        });
      }
      el(g, 'circle', {
        cx: hx.toFixed(2),
        cy: hy.toFixed(2),
        r: r.toFixed(2),
        fill: headGrad,
        stroke: headStroke,
        'stroke-width': 0.42,
      });
    }
  });

  // Attach curve query methods directly on the returned <g> node (100% DOM backward compatible)
  const queryAt = (t) => {
    if (!samples.length) return { x: 0, y: 0, nx: 0, ny: -1, tx: 1, ty: 0 };
    const clamped = Math.max(0, Math.min(1, Number(t) || 0));
    const fIdx = clamped * (samples.length - 1);
    const i0 = Math.floor(fIdx);
    const i1 = Math.min(samples.length - 1, i0 + 1);
    const frac = fIdx - i0;
    const a = samples[i0], b = samples[i1];
    const x = a.x + (b.x - a.x) * frac;
    const y = a.y + (b.y - a.y) * frac;
    let tx = a.tx + (b.tx - a.tx) * frac;
    let ty = a.ty + (b.ty - a.ty) * frac;
    const tLen = Math.hypot(tx, ty);
    if (tLen < 1e-9) return { x, y, tx: 1, ty: 0, nx: 0, ny: -1 };
    tx /= tLen; ty /= tLen;
    let nx = a.nx + (b.nx - a.nx) * frac;
    let ny = a.ny + (b.ny - a.ny) * frac;
    const nLen = Math.hypot(nx, ny);
    if (nLen < 1e-9) return { x, y, tx, ty, nx: 0, ny: -1 };
    nx = (nx / nLen) || 0;
    ny = (ny / nLen) || 0;
    return { x, y, tx, ty, nx, ny };
  };
  g.pointAt = queryAt;
  g.normalAt = (t) => {
    const p = queryAt(t);
    return [p.nx, p.ny];
  };
  return g;
}

function _lerpPt(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function _parseDashPattern(dash) {
  if (!dash) return null;
  const raw = Array.isArray(dash)
    ? dash.map(Number)
    : String(dash).trim().split(/[\s,]+/).map(Number);
  const nums = raw.filter((v) => Number.isFinite(v) && v >= 0);
  if (!nums.length) return null;
  const pat = nums.length % 2 === 1 ? [...nums, ...nums] : nums;
  const period = pat.reduce((a, b) => a + b, 0);
  return period > 1e-6 ? { pat, period } : null;
}

function _computeDashOffset(shaftLen, dash) {
  const parsed = _parseDashPattern(dash);
  if (!parsed || shaftLen <= 1e-6) return undefined;
  const { pat, period } = parsed;
  const on = pat[0];
  if (on <= 1e-6) return undefined;

  if (pat.length === 2) {
    // Check if offset=0 already terminates cleanly inside the ON segment
    if (shaftLen <= on) return 0;
    const rem = shaftLen % period;
    const minEnd = Math.min(on * 0.42, 1.15);
    if (rem >= minEnd && rem <= on + 1e-6) return 0;
    // Symmetric centering so both start and end land solidly inside ON dashes
    const k = Math.max(0, Math.ceil((shaftLen - on) / period));
    const trimEach = (k * period + on - shaftLen) / 2;
    const endDash = on - trimEach;
    if (endDash >= Math.min(on * 0.25, 0.75)) {
      return +trimEach.toFixed(3);
    }
    // Edge case when shaftLen barely exceeds on: align shaft end directly to end of ON dash
    const aligned = ((on - shaftLen) % period + period) % period;
    return +aligned.toFixed(3);
  }

  // Multi-segment dash pattern: verify whether offset=0 lands in any ON segment
  const rem = shaftLen % period;
  let acc = 0;
  for (let i = 0; i < pat.length; i += 2) {
    const segOn = pat[i];
    const segOff = pat[i + 1];
    if (rem >= acc + Math.min(segOn * 0.35, 1.0) && rem <= acc + segOn + 1e-6) return 0;
    acc += segOn + segOff;
  }
  const aligned = ((on - shaftLen) % period + period) % period;
  return +aligned.toFixed(3);
}

function _trimCurveEnd(pts, pull, preSampled = null) {
  const n = pts.length;
  const samples = preSampled || sampleCurve(pts, 1.2);
  if (n < 2 || samples.length < 2) {
    return { d: '', tip: pts[0] || [0, 0], dir: [1, 0], cutPt: pts[0] || [0, 0], totalLen: 0, shaftLen: 0 };
  }

  const lastS = samples[samples.length - 1];
  const total = lastS.s;
  const tip = [lastS.x, lastS.y];

  // True terminal tangent directly from the curve end (robust against coincident control points & switchbacks)
  const endDir = [lastS.tx, lastS.ty];

  // Restrict trim so cutPt NEVER crosses a terminal turning point (steep switchback protection)
  let monoIdx = samples.length - 1;
  while (monoIdx > 0) {
    const prev = samples[monoIdx - 1];
    const dot = prev.tx * endDir[0] + prev.ty * endDir[1];
    if (dot <= 0.15) break;
    monoIdx--;
  }
  const tailAvail = Math.max(0, total - samples[monoIdx].s);
  const maxPull = Math.min(total * 0.96, tailAvail > 1e-6 ? tailAvail * 0.94 : 0);
  const effPull = Math.max(0, Math.min(pull, maxPull));
  const shaftLen = Math.max(0, total - effPull);

  // Locate exact arc-length position target = shaftLen in samples
  let idx = samples.length - 1;
  while (idx > 1 && samples[idx - 1].s > shaftLen) idx--;
  const spanS = samples[idx].s - samples[idx - 1].s;
  const fracS = spanS > 1e-9 ? Math.max(0, Math.min(1, (shaftLen - samples[idx - 1].s) / spanS)) : 1;

  // Choose arrowhead direction: stay aligned with true terminal tangent; only use chord when monotonically consistent
  let dir = endDir;
  if (effPull > 0.25 && tailAvail >= effPull) {
    const cx = samples[idx - 1].x + (samples[idx].x - samples[idx - 1].x) * fracS;
    const cy = samples[idx - 1].y + (samples[idx].y - samples[idx - 1].y) * fracS;
    const cdx = tip[0] - cx, cdy = tip[1] - cy;
    const cd = Math.hypot(cdx, cdy);
    if (cd > 1e-4) {
      const cux = cdx / cd, cuy = cdy / cd;
      if (cux * endDir[0] + cuy * endDir[1] > 0.72) {
        dir = [cux, cuy];
      }
    }
  }

  if (n === 2) {
    const [p0, p1] = pts;
    const cutPt = [p1[0] - endDir[0] * effPull, p1[1] - endDir[1] * effPull];
    return {
      d: shaftLen > 1e-4 ? `M${p0[0].toFixed(2)},${p0[1].toFixed(2)} L${cutPt[0].toFixed(2)},${cutPt[1].toFixed(2)}` : '',
      tip: p1,
      dir: endDir,
      cutPt,
      totalLen: total,
      shaftLen,
    };
  }

  if (n === 3) {
    const [p0, p1, p2] = pts;
    const t0 = samples[idx - 1].t ?? 0;
    const t1 = samples[idx].t ?? 1;
    const tCut = Math.max(0, Math.min(1, t0 + (t1 - t0) * fracS));
    const q1 = _lerpPt(p0, p1, tCut);
    const q2 = _lerpPt(q1, _lerpPt(p1, p2, tCut), tCut);
    return {
      d: shaftLen > 1e-4 ? `M${p0[0].toFixed(2)},${p0[1].toFixed(2)} Q${q1[0].toFixed(2)},${q1[1].toFixed(2)} ${q2[0].toFixed(2)},${q2[1].toFixed(2)}` : '',
      tip: p2,
      dir,
      cutPt: q2,
      totalLen: total,
      shaftLen,
    };
  }

  if (n === 4) {
    const [p0, p1, p2, p3] = pts;
    const t0 = samples[idx - 1].t ?? 0;
    const t1 = samples[idx].t ?? 1;
    const tCut = Math.max(0, Math.min(1, t0 + (t1 - t0) * fracS));
    const a = _lerpPt(p0, p1, tCut);
    const b = _lerpPt(p1, p2, tCut);
    const c = _lerpPt(p2, p3, tCut);
    const dPt = _lerpPt(a, b, tCut);
    const ePt = _lerpPt(b, c, tCut);
    const fPt = _lerpPt(dPt, ePt, tCut);
    return {
      d: shaftLen > 1e-4 ? `M${p0[0].toFixed(2)},${p0[1].toFixed(2)} C${a[0].toFixed(2)},${a[1].toFixed(2)} ${dPt[0].toFixed(2)},${dPt[1].toFixed(2)} ${fPt[0].toFixed(2)},${fPt[1].toFixed(2)}` : '',
      tip: p3,
      dir,
      cutPt: fPt,
      totalLen: total,
      shaftLen,
    };
  }

  // 5+ points: trimmed Catmull-Rom polyline from shared sampleCurve
  const cutPt = [
    samples[idx - 1].x + (samples[idx].x - samples[idx - 1].x) * fracS,
    samples[idx - 1].y + (samples[idx].y - samples[idx - 1].y) * fracS,
  ];
  const parts = [];
  if (shaftLen > 1e-4) {
    for (let i = 0; i < idx; i++) parts.push(`${i === 0 ? 'M' : 'L'}${samples[i].x.toFixed(2)},${samples[i].y.toFixed(2)}`);
    parts.push(`L${cutPt[0].toFixed(2)},${cutPt[1].toFixed(2)}`);
  }
  return { d: parts.join(' '), tip, dir, cutPt, totalLen: total, shaftLen };
}

/**
 * Smooth BioRender-style signaling arrow with subtly concave swallowtail arrowhead,
 * exact shaft pullback (never pokes through tip), rounded inhibition T-bar, dash-end alignment, and layered halo.
 */
export function curveArrow(parent, pts, opts = {}) {
  const color = opts.color ?? '#334155';
  const width = Math.max(0.1, Number(opts.width ?? 1.1) || 1.1);
  const g = el(parent, 'g', opts.opacity !== undefined ? { opacity: opts.opacity } : {});

  // Guard degenerate inputs (< 2 pts or total arc length < 1e-3): return clean empty <g>
  if (!Array.isArray(pts) || pts.length < 2) return g;
  const samples = sampleCurve(pts, 1.2);
  const totalLen = samples.length >= 2 ? samples[samples.length - 1].s : 0;
  if (totalLen < 1e-3) return g;

  const endKind = opts.end ?? 'arrow';
  const rawHead = Math.max(0.2, Number(opts.head ?? 5.3) || 5.3);
  const rawHw = Math.max(0.1, Number(opts.headWidth ?? rawHead * 0.56) || rawHead * 0.56);
  const dashAttr = opts.dash ? (Array.isArray(opts.dash) ? opts.dash.join(' ') : String(opts.dash)) : undefined;
  const haloColor = opts.halo === true ? '#FFFFFF' : (typeof opts.halo === 'string' ? opts.halo : null);
  const capR = width * 0.5;

  let effHead = rawHead;
  let effHw = rawHw;
  let pull = 0;

  if (endKind === 'bar') {
    const barOff = Math.max(0, Number(opts.barOffset ?? 1.15) || 0);
    pull = Math.min(barOff, totalLen * 0.48);
  } else if (endKind !== 'none') {
    // Scale arrowhead proportionally on ultra-short segments so wings never overshoot behind start
    if (totalLen < rawHead * 1.12) {
      effHead = Math.min(rawHead, totalLen * 0.88);
      effHw = rawHw * (effHead / rawHead);
    }
    // Account for round-cap radius so shaft never pokes through arrowhead tip
    pull = Math.max(effHead * 0.58, effHead * 0.35 + capR);
  }

  const trimmed = _trimCurveEnd(pts, pull, samples);
  const [ux, uy] = trimmed.dir;

  // On ultra-short arrow segments where round cap + head would exceed totalLen, omit shaft so it never pokes through tip
  const drawShaft = Boolean(trimmed.d) && (
    endKind === 'none' ||
    endKind === 'bar' ||
    (trimmed.shaftLen > 1e-3 && pull < totalLen * 0.96)
  );

  // Align dash phase so trimmed shaft ends cleanly inside an ON dash segment
  const dashOffset = (drawShaft && dashAttr)
    ? (opts.dashOffset !== undefined ? opts.dashOffset : _computeDashOffset(trimmed.shaftLen, opts.dash))
    : undefined;

  const bw = opts.bar ?? 4.2;
  const headD = (endKind !== 'none' && endKind !== 'bar')
    ? _stealthHeadPath(trimmed.tip[0], trimmed.tip[1], ux, uy, effHead, effHw)
    : null;

  // ── PASS 1: ALL HALO ELEMENTS FIRST (never cuts across foreground shaft/head junction) ──
  if (haloColor) {
    if (drawShaft) {
      el(g, 'path', {
        d: trimmed.d,
        fill: 'none',
        stroke: haloColor,
        'stroke-width': (width + 2.0).toFixed(2),
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        opacity: 0.86,
      });
    }
    if (endKind === 'bar') {
      const bp = trimmed.cutPt;
      el(g, 'line', {
        x1: (bp[0] - uy * bw).toFixed(2),
        y1: (bp[1] + ux * bw).toFixed(2),
        x2: (bp[0] + uy * bw).toFixed(2),
        y2: (bp[1] - ux * bw).toFixed(2),
        stroke: haloColor,
        'stroke-width': (width * 1.25 + 2.0).toFixed(2),
        'stroke-linecap': 'round',
        opacity: 0.86,
      });
    } else if (headD) {
      el(g, 'path', {
        d: headD,
        fill: haloColor,
        stroke: haloColor,
        'stroke-width': 1.8,
        'stroke-linejoin': 'round',
        opacity: 0.86,
      });
    }
  }

  // ── PASS 2: ALL FOREGROUND ELEMENTS ──
  if (drawShaft) {
    const shaftAttrs = {
      d: trimmed.d,
      fill: 'none',
      stroke: color,
      'stroke-width': width,
      'stroke-linecap': 'round',
      'stroke-dasharray': dashAttr,
    };
    if (dashOffset !== undefined && dashOffset !== 0) {
      shaftAttrs['stroke-dashoffset'] = dashOffset;
    }
    el(g, 'path', shaftAttrs);
  }

  if (endKind === 'bar') {
    const bp = trimmed.cutPt;
    el(g, 'line', {
      x1: (bp[0] - uy * bw).toFixed(2),
      y1: (bp[1] + ux * bw).toFixed(2),
      x2: (bp[0] + uy * bw).toFixed(2),
      y2: (bp[1] - ux * bw).toFixed(2),
      stroke: color,
      'stroke-width': (width * 1.28).toFixed(2),
      'stroke-linecap': 'round',
    });
  } else if (headD) {
    el(g, 'path', {
      d: headD,
      fill: color,
      stroke: color,
      'stroke-width': 0.25,
      'stroke-linejoin': 'round',
    });
  }
  return g;
}

export const arrow = (parent, from, to, opts = {}) => curveArrow(parent, [from, to], opts);

/**
 * Shaded BioRender-style cell with specular highlight and eccentric nucleus.
 */
export function cell(parent, cx, cy, r, opts = {}) {
  const fill = opts.fill ?? '#7FB3C8';
  const stroke = opts.stroke ?? '#3A6B80';
  const nucFill = opts.nucleusFill ?? '#4A7D94';
  const g = el(parent, 'g');
  const svgRoot = ((parent && parent.node) || parent).ownerSVGElement || document.querySelector('#host svg');
  let defs = svgRoot?.querySelector('defs');
  if (svgRoot && !defs) { defs = el(null, 'defs'); svgRoot.insertBefore(defs, svgRoot.firstChild); }
  const gid = `bvk-${getSvgNamespace(svgRoot)}-cell-grad-${++uid}`;
  if (defs) {
    const rg = el(defs, 'radialGradient', { id: gid, cx: '35%', cy: '30%', r: '70%' });
    el(rg, 'stop', { offset: '0%', 'stop-color': _mixHex(fill, '#FFFFFF', 0.58) });
    el(rg, 'stop', { offset: '45%', 'stop-color': fill });
    el(rg, 'stop', { offset: '100%', 'stop-color': stroke });
  }
  el(g, 'circle', { cx, cy, r, fill: defs ? `url(#${gid})` : fill, 'fill-opacity': 0.94, stroke, 'stroke-width': opts.width ?? 1.0 });
  if (opts.nucleus !== false) {
    el(g, 'circle', {
      cx: cx + r * 0.14,
      cy: cy + r * 0.08,
      r: r * 0.42,
      fill: nucFill,
      stroke,
      'stroke-width': 0.7,
      opacity: 0.85,
    });
  }
  return {
    node: g,
    ports: { center: [cx, cy], left: [cx - r, cy], right: [cx + r, cy], top: [cx, cy - r], bottom: [cx, cy + r] },
  };
}

/**
 * Magnifier zoom callout connecting a small target circle to an enlarged inset circle.
 * Features pure-vector translucent magnification cone, soft glass radial fill, and double-ring bezel.
 */
export function zoomCircle(parent, [tx, ty, tr], [cx, cy], R, opts = {}) {
  const svgRoot = _getSvgRoot(parent);
  const stroke = opts.stroke ?? '#475569';
  const g = el(parent, 'g', { 'data-part': 'zoom-circle', 'data-label-container': 'true' });
  const dx = cx - tx, dy = cy - ty;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist, uy = dy / dist;
  const nx = -uy, ny = ux;

  // Exact mathematical external common tangent normals for two circles (tx,ty,tr) and (cx,cy,R)
  let m1x = nx, m1y = ny, m2x = -nx, m2y = -ny;
  if (dist > Math.abs(R - tr) + 0.5) {
    const cosA = (R - tr) / dist;
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    m1x = -cosA * ux + sinA * nx;
    m1y = -cosA * uy + sinA * ny;
    m2x = -cosA * ux - sinA * nx;
    m2y = -cosA * uy - sinA * ny;
  }
  const p1x = tx + m1x * tr, p1y = ty + m1y * tr;
  const p2x = cx + m1x * R, p2y = cy + m1y * R;
  const p3x = cx + m2x * R, p3y = cy + m2y * R;
  const p4x = tx + m2x * tr, p4y = ty + m2y * tr;

  // 1. Translucent pure-vector magnification light cone between the exact external tangents (zero <filter>, zero stop-opacity for 100% vector PDF on macOS & Linux)
  if (opts.cone !== false) {
    const coneColor = opts.coneColor ?? _mixHex(stroke, '#FFFFFF', 0.25);
    const coneFade = _mixHex(coneColor, '#FFFFFF', 0.84);
    const coneGrad = _ensureGrad(
      svgRoot,
      'linearGradient',
      `zcone|${coneColor}|${tx.toFixed(1)},${ty.toFixed(1)}->${cx.toFixed(1)},${cy.toFixed(1)}`,
      {
        x1: tx.toFixed(2),
        y1: ty.toFixed(2),
        x2: cx.toFixed(2),
        y2: cy.toFixed(2),
        gradientUnits: 'userSpaceOnUse',
      },
      [
        ['0%', coneColor, 1],
        ['65%', _mixHex(coneColor, '#FFFFFF', 0.52), 1],
        ['100%', coneFade, 1],
      ]
    );
    el(g, 'path', {
      d: `M${p1x.toFixed(2)},${p1y.toFixed(2)} L${p2x.toFixed(2)},${p2y.toFixed(2)} L${p3x.toFixed(2)},${p3y.toFixed(2)} L${p4x.toFixed(2)},${p4y.toFixed(2)} Z`,
      fill: coneGrad,
      'fill-opacity': 0.11,
      stroke: 'none',
    });
  }

  // 2. Refined dashed external common tangent beams (sharing exact tangent points with light cone)
  el(g, 'line', {
    x1: p1x.toFixed(2),
    y1: p1y.toFixed(2),
    x2: p2x.toFixed(2),
    y2: p2y.toFixed(2),
    stroke,
    'stroke-width': 0.72,
    'stroke-dasharray': opts.dash ?? '2.5 2',
    'stroke-linecap': 'round',
    opacity: 0.78,
  });
  el(g, 'line', {
    x1: p4x.toFixed(2),
    y1: p4y.toFixed(2),
    x2: p3x.toFixed(2),
    y2: p3y.toFixed(2),
    stroke,
    'stroke-width': 0.72,
    'stroke-dasharray': opts.dash ?? '2.5 2',
    'stroke-linecap': 'round',
    opacity: 0.78,
  });

  // 3. Target ring with subtle tint fill
  el(g, 'circle', {
    cx: tx.toFixed(2),
    cy: ty.toFixed(2),
    r: tr.toFixed(2),
    fill: _mixHex(stroke, '#FFFFFF', 0.86),
    'fill-opacity': 0.32,
    stroke,
    'stroke-width': 0.88,
    'stroke-dasharray': '2.2 1.5',
  });

  // 4. Subtle pure-vector shadow behind magnifier lens
  if (opts.shadow !== false) {
    el(g, 'circle', {
      cx: (cx + 1.0).toFixed(2),
      cy: (cy + 1.8).toFixed(2),
      r: R.toFixed(2),
      fill: '#334155',
      opacity: 0.055,
      'data-role': 'shadow',
    });
  }

  // 5. Outer protective white halo ring + radial optical glass fill + colored outer bezel
  const rimTint = _mixHex(opts.fill ?? '#F4F9FC', stroke, 0.10);
  const glassGrad = _ensureGrad(
    svgRoot,
    'radialGradient',
    `zglass|${opts.fill ?? '#FCFDFE'}|${rimTint}`,
    { cx: '38%', cy: '32%', r: '72%', gradientUnits: 'objectBoundingBox' },
    [
      ['0%', '#FFFFFF', 1],
      ['74%', opts.fill ?? '#FCFDFE', 1],
      ['100%', rimTint, 1],
    ]
  );

  el(g, 'circle', {
    cx: cx.toFixed(2),
    cy: cy.toFixed(2),
    r: (R + 0.9).toFixed(2),
    fill: 'none',
    stroke: '#FFFFFF',
    'stroke-width': 1.8,
    opacity: 0.88,
  });
  el(g, 'circle', {
    cx: cx.toFixed(2),
    cy: cy.toFixed(2),
    r: R.toFixed(2),
    fill: glassGrad,
    stroke,
    'stroke-width': opts.width ?? 1.2,
    'data-boundary': 'true',
    'data-label-container': 'true',
  });
  // Delicate inner white glass specular rim
  el(g, 'circle', {
    cx: cx.toFixed(2),
    cy: cy.toFixed(2),
    r: Math.max(1, R - 1.15).toFixed(2),
    fill: 'none',
    stroke: '#FFFFFF',
    'stroke-width': 0.85,
    opacity: 0.78,
  });

  const clipId = `bvk-${getSvgNamespace(svgRoot)}-zoom-clip-${++uid}`;
  let defs = svgRoot?.querySelector('defs');
  if (svgRoot && !defs) { defs = el(null, 'defs'); svgRoot.insertBefore(defs, svgRoot.firstChild); }
  if (defs) {
    const cp = el(defs, 'clipPath', { id: clipId });
    el(cp, 'circle', { cx, cy, r: R - 0.9 });
  }
  const inner = el(g, 'g', defs ? { 'clip-path': `url(#${clipId})` } : {});
  return { node: g, inner, ports: { target: [tx, ty], center: [cx, cy], left: [cx - R, cy], right: [cx + R, cy], top: [cx, cy - R], bottom: [cx, cy + R] } };
}

/**
 * BioRender-style rounded comparison panel card with soft 2.5D gradient header band and inner top sheen.
 */
export function panelCard(parent, x, y, w, h, title, opts = {}) {
  const svgRoot = _getSvgRoot(parent);
  const r = opts.r ?? 7;
  const headerH = opts.headerH ?? 18;
  const fill = opts.fill ?? '#F8FAFC';
  const stroke = opts.stroke ?? '#CBD5E1';
  const headerFill = opts.headerFill ?? '#E2EEF4';
  const titleColor = opts.titleColor ?? '#1E293B';
  const g = el(parent, 'g', { 'data-part': 'panel-card', 'data-label-container': 'true' });

  // Subtle pure-vector card shadow pad (zero <filter>)
  if (opts.shadow !== false) {
    el(g, 'rect', {
      x: (x + 0.6).toFixed(2),
      y: (y + 1.35).toFixed(2),
      width: w.toFixed(2),
      height: h.toFixed(2),
      rx: r.toFixed(2),
      ry: r.toFixed(2),
      fill: '#334155',
      opacity: 0.045,
      'data-role': 'shadow',
    });
  }

  rect(g, x, y, w, h, { r, fill, stroke, width: opts.width ?? 0.85 });
  if (title) {
    const hx = x + 0.45, hy = y + 0.45, hw = w - 0.9, hr = Math.max(0, r - 0.45);
    const hdrGrad = headerFill.startsWith('url(') ? headerFill : _capsuleGrad(svgRoot, headerFill, stroke);
    const hdrD = `M${(hx + hr).toFixed(2)},${hy.toFixed(2)} H${(hx + hw - hr).toFixed(2)} Q${(hx + hw).toFixed(2)},${hy.toFixed(2)} ${(hx + hw).toFixed(2)},${(hy + hr).toFixed(2)} V${(y + headerH).toFixed(2)} H${hx.toFixed(2)} V${(hy + hr).toFixed(2)} Q${hx.toFixed(2)},${hy.toFixed(2)} ${(hx + hr).toFixed(2)},${hy.toFixed(2)} Z`;
    el(g, 'path', { d: hdrD, fill: hdrGrad, stroke: 'none' });
    // Top inner specular highlight line
    const inset = Math.max(hr * 0.9, 4);
    if (hw - inset * 2 > 8) {
      el(g, 'line', {
        x1: (hx + inset).toFixed(2),
        y1: (hy + 0.95).toFixed(2),
        x2: (hx + hw - inset).toFixed(2),
        y2: (hy + 0.95).toFixed(2),
        stroke: '#FFFFFF',
        'stroke-width': 0.85,
        'stroke-linecap': 'round',
        opacity: 0.55,
      });
    }
    // Delicate separator hairline below header
    el(g, 'line', {
      x1: hx.toFixed(2),
      y1: (y + headerH).toFixed(2),
      x2: (hx + hw).toFixed(2),
      y2: (y + headerH).toFixed(2),
      stroke,
      'stroke-width': 0.55,
      opacity: 0.55,
    });
    text(g, x + 8, y + headerH * 0.67, title, { size: opts.titleSize ?? 7.6, color: titleColor, role: 'panel' });
  }
  return {
    node: g,
    body: { x, y: y + (title ? headerH : 0), w, h: h - (title ? headerH : 0) },
    ports: { center: [x + w / 2, y + h / 2], left: [x, y + h / 2], right: [x + w, y + h / 2], top: [x + w / 2, y], bottom: [x + w / 2, y + h] },
  };
}

/**
 * Ribbon double-helix DNA segment along x from x0 to x1 centered at cy (rotatable).
 */
export function dna(parent, x0, x1, cy, opts = {}) {
  const amp = opts.amp ?? 5.5;
  const period = opts.period ?? 24;
  const c1 = opts.c1 ?? '#3B7EA1';
  const c2 = opts.c2 ?? '#81B29A';
  const rung = opts.rung ?? '#94A3B8';
  const w = opts.width ?? 1.5;
  const len = x1 - x0;
  const g = el(parent, 'g', {
    'data-part': 'dna',
    transform: opts.angle ? `rotate(${opts.angle} ${x0} ${cy})` : undefined,
  });
  const steps = Math.max(24, Math.ceil(len / 2));
  const p1 = [], p2 = [];
  for (let i = 0; i <= steps; i++) {
    const x = x0 + (i / steps) * len;
    const ph = ((x - x0) / period) * Math.PI * 2;
    p1.push([x, cy + Math.sin(ph) * amp]);
    p2.push([x, cy + Math.sin(ph + Math.PI * 0.72) * amp]);
  }
  // Base-pair rungs
  const rungStep = opts.rungStep ?? 4.5;
  for (let rx = x0 + 3; rx < x1 - 2; rx += rungStep) {
    const ph = ((rx - x0) / period) * Math.PI * 2;
    const y1 = cy + Math.sin(ph) * amp;
    const y2 = cy + Math.sin(ph + Math.PI * 0.72) * amp;
    if (Math.abs(y1 - y2) > 1.8) {
      el(g, 'line', { x1: rx.toFixed(2), y1: y1.toFixed(2), x2: rx.toFixed(2), y2: y2.toFixed(2), stroke: rung, 'stroke-width': 0.65, opacity: 0.8 });
    }
  }
  const toPath = (pts) => pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(' ');
  el(g, 'path', { d: toPath(p2), fill: 'none', stroke: c2, 'stroke-width': w, 'stroke-linecap': 'round' });
  el(g, 'path', { d: toPath(p1), fill: 'none', stroke: c1, 'stroke-width': w, 'stroke-linecap': 'round' });
  const rotDna = (px, py) => {
    if (!opts.angle) return [px, py];
    const rad = (opts.angle * Math.PI) / 180;
    const dx = px - x0, dy = py - cy;
    return [+(x0 + dx * Math.cos(rad) - dy * Math.sin(rad)).toFixed(3), +(cy + dx * Math.sin(rad) + dy * Math.cos(rad)).toFixed(3)];
  };
  return { node: g, ports: { left: [x0, cy], right: rotDna(x1, cy), center: rotDna((x0 + x1) / 2, cy) } };
}

/**
 * Single-stranded wavy mRNA with BioRender-style comb nucleobase teeth, 3D 5'-m7G cap, and optional 3' poly(A) beads/tail.
 */
export function mrna(parent, a, b, opts = {}) {
  const svgRoot = _getSvgRoot(parent);
  const amp = opts.amp ?? 3.2;
  const waves = opts.waves ?? 6;
  const color = opts.color ?? '#D96B6B';
  const width = opts.width ?? 1.25;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const nx = -uy, ny = ux;
  const g = el(parent, 'g', { 'data-part': 'mrna' });
  const n = Math.max(28, waves * 12);
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const s = Math.sin(f * waves * Math.PI * 2) * amp;
    pts.push([a[0] + ux * len * f + nx * s, a[1] + uy * len * f + ny * s]);
  }

  // BioRender-style short perpendicular nucleobase comb teeth along the wavy backbone
  if (opts.bases !== false) {
    const toothCount = opts.baseCount ?? Math.max(10, Math.round(len / 4.2));
    const basePalette = opts.baseColors ?? [
      _mixHex(color, '#F59E0B', 0.35),
      _mixHex(color, '#3B82F6', 0.35),
      _mixHex(color, '#10B981', 0.35),
      _mixHex(color, '#8B5CF6', 0.32),
    ];
    const toothSide = opts.baseSide ?? 1;
    const baseLen = opts.baseLen ?? 2.45;
    for (let i = 1; i < toothCount; i++) {
      const f = i / toothCount;
      const idx = Math.min(n - 1, Math.max(1, Math.round(f * n)));
      const pPrev = pts[idx - 1], pCur = pts[idx], pNext = pts[idx + 1];
      const tx = pNext[0] - pPrev[0], ty = pNext[1] - pPrev[1];
      const tLen = Math.hypot(tx, ty) || 1;
      // Blend 75% axis normal + 25% local normal so comb teeth stay evenly parallel without pinching in troughs
      let bnx = nx * 0.75 + (-ty / tLen) * 0.25;
      let bny = ny * 0.75 + (tx / tLen) * 0.25;
      const bLen = Math.hypot(bnx, bny) || 1;
      bnx = (bnx / bLen) * toothSide;
      bny = (bny / bLen) * toothSide;
      const tL = baseLen * (i % 2 === 0 ? 1.0 : 0.80);
      el(g, 'line', {
        x1: pCur[0].toFixed(2),
        y1: pCur[1].toFixed(2),
        x2: (pCur[0] + bnx * tL).toFixed(2),
        y2: (pCur[1] + bny * tL).toFixed(2),
        stroke: basePalette[i % basePalette.length],
        'stroke-width': Math.max(0.62, width * 0.58).toFixed(2),
        'stroke-linecap': 'round',
        opacity: 0.86,
      });
    }
  }

  // Smooth sugar-phosphate wavy backbone
  el(g, 'path', {
    d: pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(' '),
    fill: 'none',
    stroke: color,
    'stroke-width': width,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  });

  // 3D radial-gradient 5'-m7G cap sphere
  if (opts.cap !== false) {
    const capColor = opts.capColor ?? '#E5A068';
    const capStroke = opts.capStroke ?? '#7C4D1E';
    const capR = width * 1.75;
    el(g, 'circle', {
      cx: a[0].toFixed(2),
      cy: a[1].toFixed(2),
      r: (capR + 0.6).toFixed(2),
      fill: '#FFFFFF',
      opacity: 0.85,
    });
    el(g, 'circle', {
      cx: a[0].toFixed(2),
      cy: a[1].toFixed(2),
      r: capR.toFixed(2),
      fill: _sphereGrad(svgRoot, capColor, capStroke),
      stroke: capStroke,
      'stroke-width': 0.45,
    });
    el(g, 'circle', {
      cx: (a[0] - capR * 0.28).toFixed(2),
      cy: (a[1] - capR * 0.28).toFixed(2),
      r: (capR * 0.25).toFixed(2),
      fill: '#FFFFFF',
      opacity: 0.55,
    });
  }

  // Optional 3' poly(A) micro-beads (opts.tailBeads or opts.tail === 'beads')
  if (opts.tailBeads || opts.tail === 'beads') {
    const beadN = typeof opts.tailBeads === 'number' ? opts.tailBeads : 3;
    const beadColor = opts.tailColor ?? _mixHex(color, '#F59E0B', 0.28);
    const beadStroke = _mixHex(beadColor, '#1E293B', 0.38);
    const beadGrad = _sphereGrad(svgRoot, beadColor, beadStroke);
    for (let k = 0; k < beadN; k++) {
      const dist = 3.2 + k * 3.1;
      const br = Math.max(0.95, width * (1.05 - k * 0.12));
      const bx = b[0] + ux * dist;
      const by = b[1] + uy * dist;
      el(g, 'circle', {
        cx: bx.toFixed(2),
        cy: by.toFixed(2),
        r: br.toFixed(2),
        fill: beadGrad,
        stroke: beadStroke,
        'stroke-width': 0.32,
        opacity: (0.92 - k * 0.1).toFixed(2),
      });
    }
  }
  if (opts.tail && opts.tail !== 'beads') {
    text(g, b[0] + ux * 4, b[1] + uy * 4 + 2, 'AAA...', { size: 5.2, color, weight: 'bold' });
  }
  return { node: g, ports: { start: a, end: b, center: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] } };
}

/**
 * Gene locus / transcription construct: horizontal DNA axis, BioRender swallowtail TSS promoter arrow,
 * and 2.5D rounded cylindrical gradient exon capsules.
 */
export function geneTrack(parent, x0, x1, y, exons = [], opts = {}) {
  const svgRoot = _getSvgRoot(parent);
  const g = el(parent, 'g', { 'data-part': 'gene-track' });
  const color = opts.color ?? '#334155';
  const trackW = opts.width ?? 1.35;
  line(g, [x0, y], [x1, y], { color, width: trackW });
  line(g, [x0, y - 0.35], [x1, y - 0.35], { color: _mixHex(color, '#FFFFFF', 0.45), width: 0.45, opacity: 0.55 });

  if (opts.promoter !== false) {
    const px = x0 + (opts.promoterX ?? 16);
    const ph = opts.promoterH ?? 10.5;
    const pw = opts.promoterW ?? 12.5;
    const rBend = 2.6;
    const head = 4.5;
    const tipX = px + pw + 3.2;
    const tipY = y - ph;
    const shaftEndX = tipX - head * 0.58;
    el(g, 'path', {
      d: `M${px.toFixed(2)},${y.toFixed(2)} L${px.toFixed(2)},${(tipY + rBend).toFixed(2)} Q${px.toFixed(2)},${tipY.toFixed(2)} ${(px + rBend).toFixed(2)},${tipY.toFixed(2)} L${shaftEndX.toFixed(2)},${tipY.toFixed(2)}`,
      fill: 'none',
      stroke: color,
      'stroke-width': 1.05,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
    el(g, 'path', {
      d: _stealthHeadPath(tipX, tipY, 1, 0, head, head * 0.56),
      fill: color,
      stroke: color,
      'stroke-width': 0.22,
      'stroke-linejoin': 'round',
    });
  }

  const eh = opts.exonH ?? 8.8;
  const er = Math.min(3.2, eh * 0.36);
  for (const ex of exons) {
    const exX = x0 + ex.x;
    const exW = ex.w ?? 20;
    const exFill = ex.fill ?? '#5299B0';
    const exStroke = ex.stroke ?? _mixHex(exFill, '#1E293B', 0.42);
    // Subtle pure-vector shadow pad
    el(g, 'rect', {
      x: (exX + 0.35).toFixed(2),
      y: (y - eh / 2 + 0.95).toFixed(2),
      width: exW.toFixed(2),
      height: eh.toFixed(2),
      rx: er.toFixed(2),
      ry: er.toFixed(2),
      fill: '#334155',
      opacity: 0.08,
      'data-role': 'shadow',
    });
    // 2.5D cylindrical vertical-gradient exon capsule
    rect(g, exX, y - eh / 2, exW, eh, {
      r: er,
      fill: _cylinderGrad(svgRoot, exFill, exStroke, true),
      stroke: exStroke,
      width: 0.65,
    });
    // Top specular highlight streak (softened opacity so white Exon labels retain high contrast)
    if (exW > 6) {
      el(g, 'line', {
        x1: (exX + er).toFixed(2),
        y1: (y - eh / 2 + 1.15).toFixed(2),
        x2: (exX + exW - er).toFixed(2),
        y2: (y - eh / 2 + 1.15).toFixed(2),
        stroke: '#FFFFFF',
        'stroke-width': 0.75,
        'stroke-linecap': 'round',
        opacity: 0.26,
      });
    }
    if (ex.label) {
      text(g, exX + exW / 2, y, ex.label, {
        size: ex.size ?? 5.5,
        weight: 'bold',
        color: ex.textColor ?? '#FFFFFF',
        anchor: 'middle',
        valign: 'middle',
      });
    }
  }
  if (opts.ends) {
    text(g, x0 - 4, y, "5'", { size: 5.5, anchor: 'end', valign: 'middle', color: '#475569' });
    text(g, x1 + 4, y, "3'", { size: 5.5, anchor: 'start', valign: 'middle', color: '#475569' });
  }
  return { node: g, ports: { left: [x0, y], right: [x1, y], center: [(x0 + x1) / 2, y] } };
}

/**
 * Transmembrane 3D barrel pore / ion channel / perforin pore spanning a bilayer.
 * Uses clean backing mask pad, soft gradient inner lumen, and horizontally-shaded 3D cylindrical helices.
 */
export function channel(parent, cx, cy, opts = {}) {
  const svgRoot = _getSvgRoot(parent);
  const n = opts.n ?? 5;
  const w = opts.w ?? 16.5;
  const h = opts.h ?? 17.5;
  const fill = opts.fill ?? '#5299B0';
  const stroke = opts.stroke ?? '#255263';
  const lumen = opts.lumen ?? '#E8F4F8';
  const g = el(parent, 'g', {
    'data-part': 'channel',
    transform: opts.rotate ? `rotate(${opts.rotate} ${cx} ${cy})` : undefined,
  });

  const lumenW = Math.min(w * 0.62, opts.lumenWidth ?? Math.max(4.4, w * 0.28));
  const sideCount = Math.max(1, Math.floor(n / 2));
  const sideSpan = Math.max(2.0, (w - lumenW) / 2);
  const staveW = Math.max(1.8, Math.min(sideSpan, (sideSpan / sideCount) * 1.12));
  const cylGrad = _cylinderGrad(svgRoot, fill, stroke, false);

  // Clean backing pad behind staves so phospholipid tails never poke through inter-helix seams
  el(g, 'rect', {
    x: (cx - w * 0.45).toFixed(2),
    y: (cy - h * 0.44).toFixed(2),
    width: (w * 0.90).toFixed(2),
    height: (h * 0.88).toFixed(2),
    rx: 2.2,
    fill: opts.backing ?? _mixHex(lumen, '#FFFFFF', 0.45),
    stroke: 'none',
  });

  // Soft 3D recessed inner lumen light channel (opaque stops so macOS/Linux Skia PDF stays 100% vector)
  const lumenEdge = _mixHex(lumen, _mixHex(fill, stroke, 0.25), 0.55);
  const lumenGrad = _ensureGrad(
    svgRoot,
    'linearGradient',
    `chlum|${lumen}|${lumenEdge}`,
    { x1: '0%', y1: '0%', x2: '100%', y2: '0%', gradientUnits: 'objectBoundingBox' },
    [
      ['0%', lumenEdge, 1],
      ['28%', lumen, 1],
      ['50%', '#FFFFFF', 1],
      ['72%', lumen, 1],
      ['100%', lumenEdge, 1],
    ]
  );

  // Helper to draw one vertical 3D cylindrical helix stave centered at centerX
  const drawStaveAt = (centerX, distFromCenter) => {
    const sh = h * (0.94 + (1 - Math.min(1, distFromCenter)) * 0.08);
    el(g, 'rect', {
      x: (centerX - staveW / 2).toFixed(2),
      y: (cy - sh / 2).toFixed(2),
      width: staveW.toFixed(2),
      height: sh.toFixed(2),
      rx: (staveW / 2).toFixed(2),
      ry: (staveW / 2).toFixed(2),
      fill: cylGrad,
      stroke,
      'stroke-width': 0.48,
      'data-part': 'channel-stave',
    });
  };

  // Compute symmetric left & right wall stave centers guaranteeing net clear lumen === lumenW for BOTH even & odd n
  const outerMaxX = w / 2 - staveW / 2;
  const innerMinX = lumenW / 2 + staveW / 2;
  const sideOffsets = [];
  for (let i = 0; i < sideCount; i++) {
    const f = sideCount === 1 ? 0 : i / (sideCount - 1);
    // f=0 -> outermost stave, f=1 -> innermost flanking stave flush with lumen boundary
    const dx = outerMaxX + (innerMinX - outerMaxX) * f;
    sideOffsets.push({ dx, isInner: i === sideCount - 1, distNorm: 1 - f * 0.55 });
  }

  // 1. Background outer staves + optional recessed center back stave (when odd n >= 3)
  for (const s of sideOffsets) {
    if (!s.isInner || sideCount === 1) {
      drawStaveAt(cx - s.dx, s.distNorm);
      drawStaveAt(cx + s.dx, s.distNorm);
    }
  }
  if (n % 2 === 1 && n >= 3) {
    drawStaveAt(cx, 0);
  }

  // 2. Clear recessed glowing inner pore lumen (strictly width = lumenW >= 4.4 pt)
  el(g, 'rect', {
    x: (cx - lumenW / 2).toFixed(2),
    y: (cy - h * 0.45).toFixed(2),
    width: lumenW.toFixed(2),
    height: (h * 0.90).toFixed(2),
    rx: 1.4,
    fill: lumenGrad,
    stroke: 'none',
    'data-part': 'channel-lumen',
    'data-lumen-width': lumenW.toFixed(2),
  });

  // 3. Foreground flanking staves framing the open pore lumen (inner edges at cx +/- lumenW/2)
  if (sideCount > 1) {
    const inner = sideOffsets[sideCount - 1];
    drawStaveAt(cx - inner.dx, inner.distNorm);
    drawStaveAt(cx + inner.dx, inner.distNorm);
  }

  const rotCh = (dx, dy) => {
    if (!opts.rotate) return [cx + dx, cy + dy];
    const rad = (opts.rotate * Math.PI) / 180;
    return [+(cx + dx * Math.cos(rad) - dy * Math.sin(rad)).toFixed(3), +(cy + dx * Math.sin(rad) + dy * Math.cos(rad)).toFixed(3)];
  };
  return { node: g, ports: { center: [cx, cy], top: rotCh(0, -h / 2), bottom: rotCh(0, h / 2), left: rotCh(-w / 2, 0), right: rotCh(w / 2, 0) } };
}

/**
 * Phosphorylation or PTM 3D gemstone badge ("P", "Ub", "Ac", "Me") with crisp white outer protection ring.
 */
export function ptmTag(parent, cx, cy, label = 'P', opts = {}) {
  const svgRoot = _getSvgRoot(parent);
  const r = opts.r ?? 4.8;
  const fill = opts.fill ?? '#E06055';
  const stroke = opts.stroke ?? '#8F2420';
  const g = el(parent, 'g', { 'data-part': 'ptm' });

  // Soft shadow pad
  el(g, 'circle', {
    cx: (cx + 0.4).toFixed(2),
    cy: (cy + 0.85).toFixed(2),
    r: (r + 0.4).toFixed(2),
    fill: '#334155',
    opacity: 0.10,
    'data-role': 'shadow',
  });
  // Crisp white outer protective ring so tag pops cleanly from badge edges
  el(g, 'circle', {
    cx: cx.toFixed(2),
    cy: cy.toFixed(2),
    r: (r + 0.85).toFixed(2),
    fill: '#FFFFFF',
    stroke: '#FFFFFF',
    'stroke-width': 0.25,
    opacity: 0.96,
  });
  // 3D radial-gradient gemstone sphere
  el(g, 'circle', {
    cx: cx.toFixed(2),
    cy: cy.toFixed(2),
    r: r.toFixed(2),
    fill: _sphereGrad(svgRoot, fill, stroke),
    stroke,
    'stroke-width': 0.55,
  });
  // Top-left specular glint dot
  el(g, 'ellipse', {
    cx: (cx - r * 0.28).toFixed(2),
    cy: (cy - r * 0.34).toFixed(2),
    rx: (r * 0.24).toFixed(2),
    ry: (r * 0.16).toFixed(2),
    transform: `rotate(-28 ${(cx - r * 0.28).toFixed(2)} ${(cy - r * 0.34).toFixed(2)})`,
    fill: '#FFFFFF',
    opacity: 0.46,
  });
  text(g, cx, cy, label, { size: opts.size ?? Math.max(5, +(r * 1.15).toFixed(2)), weight: 'bold', color: opts.color ?? '#FFFFFF', anchor: 'middle', valign: 'middle' });
  return { node: g, ports: { center: [cx, cy], top: [cx, cy - r], bottom: [cx, cy + r], left: [cx - r, cy], right: [cx + r, cy] } };
}

/**
 * Membrane-bound vesicle / exosome / autophagosome (supports double membrane and clipped cargo).
 */
export function vesicle(parent, cx, cy, r, opts = {}) {
  const fill = opts.fill ?? '#F8EFE6';
  const stroke = opts.stroke ?? '#B88755';
  const g = el(parent, 'g', { 'data-part': 'vesicle' });
  circle(g, cx, cy, r, { fill, stroke, width: opts.width ?? 1.1 });
  if (opts.double) {
    circle(g, cx, cy, r * 0.82, { fill: opts.innerFill ?? fill, stroke, width: 0.8, opacity: 0.9 });
  }
  const inner = el(g, 'g');
  return { node: g, inner, ports: { center: [cx, cy], top: [cx, cy - r], bottom: [cx, cy + r], left: [cx - r, cy], right: [cx + r, cy] } };
}

/**
 * Render a single 2.5D shaded micro-particle ('sphere' | 'capsule' | 'diamond' | 'hex').
 */
export function drawMicroParticle(parent, px, py, r, opts = {}) {
  const svgRoot = _getSvgRoot(parent);
  const color = opts.color ?? '#E07A5F';
  const stroke = opts.stroke ?? _mixHex(color, '#1E293B', 0.38);
  const shape = opts.shape ?? 'sphere';
  const rot = opts.rotate ?? 0;
  const sw = opts.strokeWidth ?? 0.30;
  const op = opts.opacity !== undefined ? +opts.opacity.toFixed(2) : 0.92;

  if (shape === 'capsule') {
    const cw = r * 2.35;
    const ch = r * 1.38;
    const cg = el(parent, 'g', {
      transform: `translate(${px.toFixed(2)} ${py.toFixed(2)}) rotate(${rot.toFixed(1)})`,
      opacity: op,
    });
    el(cg, 'rect', {
      x: (-cw / 2).toFixed(2),
      y: (-ch / 2).toFixed(2),
      width: cw.toFixed(2),
      height: ch.toFixed(2),
      rx: (ch / 2).toFixed(2),
      ry: (ch / 2).toFixed(2),
      fill: _cylinderGrad(svgRoot, color, stroke, true),
      stroke,
      'stroke-width': sw,
    });
    el(cg, 'line', {
      x1: (-cw * 0.24).toFixed(2),
      y1: (-ch * 0.22).toFixed(2),
      x2: (cw * 0.24).toFixed(2),
      y2: (-ch * 0.22).toFixed(2),
      stroke: '#FFFFFF',
      'stroke-width': Math.max(0.35, r * 0.22).toFixed(2),
      'stroke-linecap': 'round',
      opacity: 0.56,
    });
    return cg;
  }

  // Lazily register sphere radialGradient only for shapes that actually use it
  const gradFill = _sphereGrad(svgRoot, color, stroke);

  if (shape === 'diamond') {
    const rx = r * 1.26, ry = r * 1.06;
    const cg = el(parent, 'g', {
      transform: `translate(${px.toFixed(2)} ${py.toFixed(2)}) rotate(${rot.toFixed(1)})`,
      opacity: op,
    });
    const rd = `M0,${(-ry).toFixed(2)} L${rx.toFixed(2)},0 L0,${ry.toFixed(2)} L${(-rx).toFixed(2)},0 Z`;
    el(cg, 'path', {
      d: rd,
      fill: gradFill,
      stroke,
      'stroke-width': sw,
      'stroke-linejoin': 'round',
    });
    el(cg, 'circle', {
      cx: (-rx * 0.16).toFixed(2),
      cy: (-ry * 0.22).toFixed(2),
      r: (r * 0.22).toFixed(2),
      fill: '#FFFFFF',
      opacity: 0.54,
    });
    return cg;
  }

  if (shape === 'hex') {
    const hr = r * 1.08;
    const pts = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
      pts.push(`${(Math.cos(a) * hr).toFixed(2)},${(Math.sin(a) * hr).toFixed(2)}`);
    }
    const cg = el(parent, 'g', {
      transform: `translate(${px.toFixed(2)} ${py.toFixed(2)}) rotate(${rot.toFixed(1)})`,
      opacity: op,
    });
    el(cg, 'polygon', {
      points: pts.join(' '),
      fill: gradFill,
      stroke,
      'stroke-width': sw,
      'stroke-linejoin': 'round',
    });
    el(cg, 'circle', {
      cx: (-hr * 0.24).toFixed(2),
      cy: (-hr * 0.24).toFixed(2),
      r: (r * 0.22).toFixed(2),
      fill: '#FFFFFF',
      opacity: 0.52,
    });
    return cg;
  }

  // Default: 3D glossy sphere
  const cg = el(parent, 'g', { opacity: op });
  el(cg, 'circle', {
    cx: px.toFixed(2),
    cy: py.toFixed(2),
    r: r.toFixed(2),
    fill: gradFill,
    stroke,
    'stroke-width': sw,
  });
  el(cg, 'circle', {
    cx: (px - r * 0.29).toFixed(2),
    cy: (py - r * 0.29).toFixed(2),
    r: (r * 0.25).toFixed(2),
    fill: '#FFFFFF',
    opacity: 0.55,
  });
  return cg;
}

/**
 * Secreted 2.5D cytokine / chemokine / ion particle burst along a cone or cloud (deterministic seed).
 * Supports multi-species shapes ('sphere' | 'capsule' | 'diamond' | 'hex' | 'mixed') and optional pure-vector plume.
 */
export function cytokines(parent, x, y, angleDeg, len, opts = {}) {
  const svgRoot = _getSvgRoot(parent);
  const n = opts.n ?? 12;
  const spreadDeg = opts.spread ?? 42;
  const spread = (spreadDeg * Math.PI) / 180;
  const rad = (angleDeg * Math.PI) / 180;
  const color = opts.color ?? '#E07A5F';
  const stroke = opts.stroke ?? _mixHex(color, '#1E293B', 0.36);
  const baseR = opts.r ?? 1.85;
  const shapeOpt = opts.shape ?? 'sphere';
  const mixedCycle = ['sphere', 'capsule', 'diamond', 'hex'];
  const speciesList = Array.isArray(opts.species) && opts.species.length > 0 ? opts.species : null;

  let seed = (opts.seed ?? 42) >>> 0;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const g = el(parent, 'g', { 'data-part': 'cytokines' });

  // Optional pure-vector soft secretion diffusion plume (layered concentric ellipses -> 0 bitmaps on macOS & Linux PDF)
  if (opts.plume) {
    const plumeColor = typeof opts.plume === 'string' ? opts.plume : (speciesList ? (speciesList[0].color ?? color) : color);
    const pcx = x + Math.cos(rad) * len * 0.50;
    const pcy = y + Math.sin(rad) * len * 0.50;
    const prx = Math.max(8, len * 0.62);
    const pry = Math.max(7, len * Math.max(0.28, Math.sin(Math.min(Math.PI * 0.45, spread * 0.58))));
    for (const [scale, op] of [[1.0, 0.022], [0.76, 0.032], [0.52, 0.038], [0.30, 0.034]]) {
      el(g, 'ellipse', {
        cx: pcx.toFixed(2),
        cy: pcy.toFixed(2),
        rx: (prx * scale).toFixed(2),
        ry: (pry * scale).toFixed(2),
        transform: `rotate(${angleDeg.toFixed(1)} ${pcx.toFixed(2)} ${pcy.toFixed(2)})`,
        fill: plumeColor,
        'fill-opacity': op,
        stroke: 'none',
        'data-role': 'shadow',
      });
    }
  }

  const placed = [];
  const minDist = opts.minDist ?? baseR * 2.45;
  const densityBias = Number(opts.densityBias ?? 1) || 1;
  for (let i = 0; i < n; i++) {
    const sp = speciesList ? speciesList[i % speciesList.length] : null;
    const pColor = sp?.color ?? color;
    const pStroke = sp?.stroke ?? (sp?.color ? _mixHex(sp.color, '#1E293B', 0.36) : stroke);
    const pShape = sp?.shape ?? (shapeOpt === 'mixed' ? mixedCycle[i % mixedCycle.length] : shapeOpt);
    const sizeScale = sp?.scale ?? 1;

    // Deterministic seeded minimum-spacing rejection sampling (prevents particle clumping/overlap)
    let bestX = x, bestY = y, bestF = 0.5, bestClearance = -Infinity;
    for (let attempt = 0; attempt < 24; attempt++) {
      const u = densityBias !== 1 ? Math.pow(rand(), densityBias) : rand();
      const fDist = 0.14 + 0.84 * u;
      const dist = fDist * len;
      const a = rad + (rand() - 0.5) * spread;
      const cx = x + Math.cos(a) * dist;
      const cy = y + Math.sin(a) * dist;
      let minClear = Infinity;
      for (const prev of placed) {
        const d = Math.hypot(cx - prev.x, cy - prev.y) - (prev.r + baseR * sizeScale);
        if (d < minClear) minClear = d;
      }
      const reqClear = Math.max(0.55, minDist - baseR * 2 * sizeScale);
      if (minClear >= reqClear) {
        bestX = cx;
        bestY = cy;
        bestF = fDist;
        bestClearance = minClear;
        break;
      }
      if (minClear > bestClearance) {
        bestClearance = minClear;
        bestX = cx;
        bestY = cy;
        bestF = fDist;
      }
    }

    // Gentle diffusion attenuation in size & opacity with distance
    const decay = 1.06 - 0.28 * bestF;
    const pr = baseR * sizeScale * decay * (0.84 + 0.32 * rand());
    const pOp = Math.max(0.55, Math.min(0.96, (0.94 - 0.26 * bestF) + (rand() - 0.5) * 0.08));
    placed.push({ x: bestX, y: bestY, r: pr });
    drawMicroParticle(g, bestX, bestY, pr, {
      color: pColor,
      stroke: pStroke,
      shape: pShape,
      rotate: angleDeg + (rand() - 0.5) * 54,
      strokeWidth: opts.strokeWidth ?? 0.30,
      opacity: pOp,
    });
  }
  return { node: g };
}

/**
 * Compact horizontal or vertical legend strip.
 */
export function legend(parent, x, y, items, opts = {}) {
  const svgRoot = _getSvgRoot(parent);
  const horizontal = opts.horizontal !== false;
  const gap = opts.gap ?? (horizontal ? 72 : 12);
  const size = opts.size ?? 5.8;
  const g = el(parent, 'g', { 'data-part': 'legend' });
  items.forEach((it, idx) => {
    const ix = horizontal ? x + idx * gap : x;
    const iy = horizontal ? y : y + idx * gap;
    if (it.kind === 'line') {
      line(g, [ix, iy], [ix + 11, iy], { color: it.color ?? '#334155', width: 1.25, dash: it.dash });
    } else if (it.kind === 'swatch') {
      const col = it.color ?? '#D67B9D';
      const stk = it.stroke ?? _mixHex(col, '#1E293B', 0.36);
      rect(g, ix, iy - 3.0, 9.5, 6.0, { r: 2.2, fill: _capsuleGrad(svgRoot, col, stk), stroke: stk, width: 0.55 });
    } else if (it.kind === 'cluster') {
      const col = it.color ?? '#D67B9D';
      const stk = it.stroke ?? _mixHex(col, '#1E293B', 0.38);
      const fillG = _sphereGrad(svgRoot, col, stk);
      circle(g, ix + 2.6, iy + 1.1, 2.2, { fill: fillG, stroke: stk, width: 0.42 });
      circle(g, ix + 6.4, iy + 1.1, 2.2, { fill: fillG, stroke: stk, width: 0.42 });
      circle(g, ix + 4.5, iy - 1.5, 2.3, { fill: fillG, stroke: stk, width: 0.42 });
    } else {
      const col = it.color ?? '#4A90A4';
      const stk = it.stroke ?? _mixHex(col, '#1E293B', 0.38);
      circle(g, ix + 4, iy, 3.2, { fill: _sphereGrad(svgRoot, col, stk), stroke: stk, width: 0.45 });
      el(g, 'circle', { cx: (ix + 3.1).toFixed(2), cy: (iy - 0.9).toFixed(2), r: 0.8, fill: '#FFFFFF', opacity: 0.52 });
    }
    text(g, ix + 13, iy, it.label, { size, color: '#334155', valign: 'middle' });
  });
  return { node: g };
}

export function manifest(F) {
  const texts = [...F.svg.querySelectorAll('text')].map((t) => {
    const b = t.getBBox();
    return { text: t.textContent, size: Number(t.getAttribute('font-size') || 0), bbox: { x: b.x, y: b.y, w: b.width, h: b.height } };
  });
  const assets = [...F.svg.querySelectorAll('[data-bio-asset]')].map((g) => g.getAttribute('data-bio-asset'));
  const strokes = [...new Set(
    [...F.svg.querySelectorAll('[stroke-width]')]
      .map((el) => Number(el.getAttribute('stroke-width')))
      .filter((n) => Number.isFinite(n) && n > 0)
  )].sort((a, b) => a - b);
  return {
    name: F.name,
    widthMM: F.widthMM,
    heightMM: F.heightMM,
    texts,
    assets,
    strokes,
  };
}
