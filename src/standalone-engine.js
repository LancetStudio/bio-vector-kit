// Built-in standalone BioRender-style SVG schematic engine for bio-vector-kit.
// Ensures anyone cloning the open-source repo can render publication-grade mechanisms
// with ZERO external dependencies (automatically enhanced by companion bio.js when present).
// Units: 1 unit = 1 pt at final print size (1 mm = 72 / 25.4 pt).

export const MM = 72 / 25.4;
export const mm = (v) => v * MM;
const NS = 'http://www.w3.org/2000/svg';
let uid = 0;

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
    'font-family': opts.family ?? 'Arial, Helvetica, sans-serif',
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
 * Clean pill/callout label box (BioRender protein/pathway badge).
 */
export function badge(parent, cx, cy, label, opts = {}) {
  const size = opts.size ?? 7;
  const px = opts.px ?? 6;
  const py = opts.py ?? 3.2;
  const g = el(parent, 'g');
  const tmp = text(g, cx, cy, label, { size, weight: opts.weight ?? 'bold', anchor: 'middle', valign: 'middle', color: opts.color ?? '#1E293B' });
  const b = tmp.getBBox();
  const w = opts.w ?? b.width + px * 2;
  const h = opts.h ?? b.height + py * 2;
  const r = el(null, 'rect', {
    x: cx - w / 2,
    y: cy - h / 2,
    width: w,
    height: h,
    rx: opts.r ?? h / 2,
    ry: opts.r ?? h / 2,
    fill: opts.fill ?? '#E2EEF4',
    stroke: opts.stroke ?? '#4A90A4',
    'stroke-width': opts.width ?? 0.8,
  });
  g.insertBefore(r, tmp);
  return {
    node: g,
    ports: { center: [cx, cy], left: [cx - w / 2, cy], right: [cx + w / 2, cy], top: [cx, cy - h / 2], bottom: [cx, cy + h / 2] },
  };
}

// Catmull-Rom smooth polyline sampler
function sampleSmooth(pts, step, closed = false) {
  if (pts.length < 2) return [];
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
  if (!closed) dense.push(pts[pts.length - 1]);

  // Arc-length resample
  const cum = [0];
  for (let i = 1; i < dense.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  }
  const total = cum[cum.length - 1];
  const n = Math.max(2, Math.floor(total / step));
  const out = [];
  let j = 0;
  for (let k = 0; k <= n; k++) {
    const s = (k / n) * total;
    while (j < cum.length - 2 && cum[j + 1] < s) j++;
    const span = cum[j + 1] - cum[j] || 1;
    const f = (s - cum[j]) / span;
    const x = dense[j][0] + (dense[j + 1][0] - dense[j][0]) * f;
    const y = dense[j][1] + (dense[j + 1][1] - dense[j][1]) * f;
    const dx = dense[j + 1][0] - dense[j][0];
    const dy = dense[j + 1][1] - dense[j][1];
    const d = Math.hypot(dx, dy) || 1;
    out.push({ x, y, tx: dx / d, ty: dy / d, nx: -dy / d, ny: dx / d });
  }
  return out;
}

/**
 * Smooth procedural phospholipid bilayer brush along any open or closed curve.
 */
export function bilayer(parent, pts, opts = {}) {
  const half = opts.half ?? 6.0;
  const r = opts.r ?? half * 0.34;
  const step = opts.step ?? r * 2.18;
  const headFill = opts.head ?? '#E8B87D';
  const headStroke = opts.headStroke ?? '#9C6B3B';
  const tailColor = opts.tail ?? '#B58450';
  const g = el(parent, 'g', { 'data-part': 'bilayer' });
  const samples = sampleSmooth(pts, step, Boolean(opts.closed));

  // Optional soft hydrophobic core band
  if (opts.band !== false && samples.length > 2) {
    const d = samples.map((s, i) => `${i === 0 ? 'M' : 'L'}${s.x.toFixed(2)},${s.y.toFixed(2)}`).join(' ') + (opts.closed ? ' Z' : '');
    el(g, 'path', { d, fill: 'none', stroke: opts.bandColor ?? '#FFF8EE', 'stroke-width': half * 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  }

  for (const s of samples) {
    for (const side of opts.leaflets ?? [1, -1]) {
      const hx = s.x + s.nx * half * side;
      const hy = s.y + s.ny * half * side;
      const tx = s.x + s.nx * (half * 0.14) * side;
      const ty = s.y + s.ny * (half * 0.14) * side;
      const off = r * 0.38;
      for (const tSide of [-1, 1]) {
        el(g, 'line', {
          x1: (hx + s.tx * off * tSide).toFixed(2),
          y1: (hy + s.ty * off * tSide).toFixed(2),
          x2: (tx + s.tx * off * tSide).toFixed(2),
          y2: (ty + s.ty * off * tSide).toFixed(2),
          stroke: tailColor,
          'stroke-width': 0.55,
          'stroke-linecap': 'round',
        });
      }
      el(g, 'circle', {
        cx: hx.toFixed(2),
        cy: hy.toFixed(2),
        r: r.toFixed(2),
        fill: headFill,
        stroke: headStroke,
        'stroke-width': 0.45,
      });
    }
  }
  return g;
}

/**
 * Smooth curved or straight signaling arrow (supports activation arrowhead or inhibition T-bar).
 */
export function curveArrow(parent, pts, opts = {}) {
  const color = opts.color ?? '#334155';
  const width = opts.width ?? 1.1;
  const g = el(parent, 'g');
  let d = '';
  let endPt = pts[pts.length - 1];
  let prevPt = pts[pts.length - 2];

  if (pts.length === 2) {
    d = `M${pts[0][0]},${pts[0][1]} L${pts[1][0]},${pts[1][1]}`;
  } else if (pts.length === 3) {
    d = `M${pts[0][0]},${pts[0][1]} Q${pts[1][0]},${pts[1][1]} ${pts[2][0]},${pts[2][1]}`;
  } else if (pts.length === 4) {
    d = `M${pts[0][0]},${pts[0][1]} C${pts[1][0]},${pts[1][1]} ${pts[2][0]},${pts[2][1]} ${pts[3][0]},${pts[3][1]}`;
  } else {
    const smp = sampleSmooth(pts, 4, false);
    d = smp.map((s, i) => `${i === 0 ? 'M' : 'L'}${s.x.toFixed(2)},${s.y.toFixed(2)}`).join(' ');
    if (smp.length >= 2) {
      prevPt = [smp[smp.length - 2].x, smp[smp.length - 2].y];
      endPt = [smp[smp.length - 1].x, smp[smp.length - 1].y];
    }
  }

  const dx = endPt[0] - prevPt[0];
  const dy = endPt[1] - prevPt[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;

  el(g, 'path', {
    d,
    fill: 'none',
    stroke: color,
    'stroke-width': width,
    'stroke-linecap': 'round',
    'stroke-dasharray': opts.dash ? (Array.isArray(opts.dash) ? opts.dash.join(' ') : opts.dash) : undefined,
  });

  if (opts.end === 'bar') {
    const bw = opts.bar ?? 4.2;
    el(g, 'line', {
      x1: (endPt[0] - uy * bw).toFixed(2),
      y1: (endPt[1] + ux * bw).toFixed(2),
      x2: (endPt[0] + uy * bw).toFixed(2),
      y2: (endPt[1] - ux * bw).toFixed(2),
      stroke: color,
      'stroke-width': width * 1.25,
      'stroke-linecap': 'round',
    });
  } else if (opts.end !== 'none') {
    const head = opts.head ?? 5.2;
    const hw = opts.headWidth ?? head * 0.62;
    const bx = endPt[0] - ux * head, by = endPt[1] - uy * head;
    el(g, 'polygon', {
      points: `${endPt[0].toFixed(2)},${endPt[1].toFixed(2)} ${(bx - uy * hw).toFixed(2)},${(by + ux * hw).toFixed(2)} ${(bx + uy * hw).toFixed(2)},${(by - ux * hw).toFixed(2)}`,
      fill: color,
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
  const gid = `bvk-cell-grad-${++uid}`;
  if (defs) {
    const rg = el(defs, 'radialGradient', { id: gid, cx: '35%', cy: '30%', r: '70%' });
    el(rg, 'stop', { offset: '0%', 'stop-color': '#FFFFFF', 'stop-opacity': '0.55' });
    el(rg, 'stop', { offset: '45%', 'stop-color': fill, 'stop-opacity': '0.92' });
    el(rg, 'stop', { offset: '100%', 'stop-color': stroke, 'stop-opacity': '0.95' });
  }
  el(g, 'circle', { cx, cy, r, fill: defs ? `url(#${gid})` : fill, stroke, 'stroke-width': opts.width ?? 1.0 });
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
 */
export function zoomCircle(parent, [tx, ty, tr], [cx, cy], R, opts = {}) {
  const stroke = opts.stroke ?? '#475569';
  const g = el(parent, 'g');
  const dx = cx - tx, dy = cy - ty;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist, uy = dy / dist;
  const nx = -uy, ny = ux;
  el(g, 'line', { x1: tx + nx * tr, y1: ty + ny * tr, x2: cx + nx * R, y2: cy + ny * R, stroke, 'stroke-width': 0.7, 'stroke-dasharray': opts.dash ?? '2.5 2' });
  el(g, 'line', { x1: tx - nx * tr, y1: ty - ny * tr, x2: cx - nx * R, y2: cy - ny * R, stroke, 'stroke-width': 0.7, 'stroke-dasharray': opts.dash ?? '2.5 2' });
  el(g, 'circle', { cx: tx, cy: ty, r: tr, fill: 'none', stroke, 'stroke-width': 0.85, 'stroke-dasharray': '2 1.5' });
  el(g, 'circle', { cx, cy, r: R, fill: opts.fill ?? '#FFFFFF', stroke, 'stroke-width': 1.1 });
  const clipId = `bvk-zoom-clip-${++uid}`;
  const svgRoot = ((parent && parent.node) || parent).ownerSVGElement || document.querySelector('#host svg');
  let defs = svgRoot?.querySelector('defs');
  if (svgRoot && !defs) { defs = el(null, 'defs'); svgRoot.insertBefore(defs, svgRoot.firstChild); }
  if (defs) {
    const cp = el(defs, 'clipPath', { id: clipId });
    el(cp, 'circle', { cx, cy, r: R - 0.8 });
  }
  const inner = el(g, 'g', defs ? { 'clip-path': `url(#${clipId})` } : {});
  return { node: g, inner, ports: { target: [tx, ty], center: [cx, cy], left: [cx - R, cy], right: [cx + R, cy], top: [cx, cy - R], bottom: [cx, cy + R] } };
}

/**
 * BioRender-style rounded comparison panel card with a clean colored header band.
 */
export function panelCard(parent, x, y, w, h, title, opts = {}) {
  const r = opts.r ?? 7;
  const headerH = opts.headerH ?? 18;
  const fill = opts.fill ?? '#F8FAFC';
  const stroke = opts.stroke ?? '#CBD5E1';
  const headerFill = opts.headerFill ?? '#E2EEF4';
  const titleColor = opts.titleColor ?? '#1E293B';
  const g = el(parent, 'g', { 'data-part': 'panel-card' });
  rect(g, x, y, w, h, { r, fill, stroke, width: opts.width ?? 0.85 });
  if (title) {
    rect(g, x + 0.4, y + 0.4, w - 0.8, headerH, { r: r - 0.4, fill: headerFill });
    rect(g, x + 0.4, y + headerH - 7, w - 0.8, 7, { fill: headerFill });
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
 * Single-stranded wavy mRNA with optional 5' cap and 3' poly(A) tail.
 */
export function mrna(parent, a, b, opts = {}) {
  const amp = opts.amp ?? 3.2;
  const waves = opts.waves ?? 6;
  const color = opts.color ?? '#D96B6B';
  const width = opts.width ?? 1.25;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const nx = -uy, ny = ux;
  const g = el(parent, 'g', { 'data-part': 'mrna' });
  const n = Math.max(24, waves * 10);
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const s = Math.sin(f * waves * Math.PI * 2) * amp;
    pts.push([a[0] + ux * len * f + nx * s, a[1] + uy * len * f + ny * s]);
  }
  el(g, 'path', {
    d: pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(' '),
    fill: 'none',
    stroke: color,
    'stroke-width': width,
    'stroke-linecap': 'round',
  });
  if (opts.cap !== false) {
    el(g, 'circle', { cx: a[0], cy: a[1], r: width * 1.6, fill: opts.capColor ?? '#E5A068', stroke: '#7C4D1E', 'stroke-width': 0.5 });
  }
  if (opts.tail) {
    text(g, b[0] + ux * 4, b[1] + uy * 4 + 2, 'AAA...', { size: 5.2, color, weight: 'bold' });
  }
  return { node: g, ports: { start: a, end: b, center: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] } };
}

/**
 * Gene locus / transcription construct: horizontal DNA axis, bent TSS promoter arrow, and colored exons.
 */
export function geneTrack(parent, x0, x1, y, exons = [], opts = {}) {
  const g = el(parent, 'g', { 'data-part': 'gene-track' });
  const color = opts.color ?? '#334155';
  line(g, [x0, y], [x1, y], { color, width: opts.width ?? 1.2 });
  if (opts.promoter !== false) {
    const px = x0 + (opts.promoterX ?? 16);
    const ph = opts.promoterH ?? 10;
    const pw = opts.promoterW ?? 12;
    el(g, 'path', {
      d: `M${px},${y} L${px},${y - ph} L${px + pw},${y - ph}`,
      fill: 'none',
      stroke: color,
      'stroke-width': 1.0,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
    el(g, 'polygon', {
      points: `${px + pw + 3.5},${y - ph} ${px + pw - 0.5},${y - ph - 2.4} ${px + pw - 0.5},${y - ph + 2.4}`,
      fill: color,
    });
  }
  const eh = opts.exonH ?? 8.5;
  for (const ex of exons) {
    const exX = x0 + ex.x;
    const exW = ex.w ?? 20;
    rect(g, exX, y - eh / 2, exW, eh, {
      r: 1.8,
      fill: ex.fill ?? '#5299B0',
      stroke: ex.stroke ?? '#234E5E',
      width: 0.7,
    });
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
 * Transmembrane barrel pore / ion channel / gap junction complex spanning a bilayer.
 */
export function channel(parent, cx, cy, opts = {}) {
  const n = opts.n ?? 5;
  const w = opts.w ?? 16;
  const h = opts.h ?? 17;
  const fill = opts.fill ?? '#5299B0';
  const stroke = opts.stroke ?? '#255263';
  const lumen = opts.lumen ?? '#E8F4F8';
  const g = el(parent, 'g', {
    'data-part': 'channel',
    transform: opts.rotate ? `rotate(${opts.rotate} ${cx} ${cy})` : undefined,
  });
  const staveW = Math.max(1.8, (w / n) * 0.82);
  for (let i = 0; i < n; i++) {
    const f = n === 1 ? 0 : (i / (n - 1)) - 0.5;
    const sx = cx + f * (w - staveW) - staveW / 2;
    rect(g, sx, cy - h / 2, staveW, h, { r: staveW / 2, fill, stroke, width: 0.55 });
  }
  rect(g, cx - w * 0.16, cy - h * 0.44, w * 0.32, h * 0.88, { r: 1, fill: lumen, opacity: 0.88 });
  const rotCh = (dx, dy) => {
    if (!opts.rotate) return [cx + dx, cy + dy];
    const rad = (opts.rotate * Math.PI) / 180;
    return [+(cx + dx * Math.cos(rad) - dy * Math.sin(rad)).toFixed(3), +(cy + dx * Math.sin(rad) + dy * Math.cos(rad)).toFixed(3)];
  };
  return { node: g, ports: { center: [cx, cy], top: rotCh(0, -h / 2), bottom: rotCh(0, h / 2), left: rotCh(-w / 2, 0), right: rotCh(w / 2, 0) } };
}

/**
 * Phosphorylation or PTM glowing badge ("P", "Ub", "Ac", "Me").
 */
export function ptmTag(parent, cx, cy, label = 'P', opts = {}) {
  const r = opts.r ?? 4.8;
  const fill = opts.fill ?? '#E06055';
  const stroke = opts.stroke ?? '#8F2420';
  const g = el(parent, 'g', { 'data-part': 'ptm' });
  circle(g, cx, cy, r, { fill, stroke, width: 0.6 });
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
 * Secreted cytokine / chemokine / exosome particle burst along a cone or cloud (deterministic seed).
 */
export function cytokines(parent, x, y, angleDeg, len, opts = {}) {
  const n = opts.n ?? 12;
  const spread = ((opts.spread ?? 42) * Math.PI) / 180;
  const rad = (angleDeg * Math.PI) / 180;
  const color = opts.color ?? '#E07A5F';
  const stroke = opts.stroke ?? '#8F3F2B';
  const baseR = opts.r ?? 1.8;
  let seed = (opts.seed ?? 42) >>> 0;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const g = el(parent, 'g', { 'data-part': 'cytokines' });
  for (let i = 0; i < n; i++) {
    const dist = (0.2 + 0.8 * rand()) * len;
    const a = rad + (rand() - 0.5) * spread;
    const pr = baseR * (0.72 + 0.55 * rand());
    circle(g, x + Math.cos(a) * dist, y + Math.sin(a) * dist, pr, {
      fill: color,
      stroke,
      width: 0.35,
      opacity: 0.65 + 0.3 * rand(),
    });
  }
  return { node: g };
}

/**
 * Compact horizontal or vertical legend strip.
 */
export function legend(parent, x, y, items, opts = {}) {
  const horizontal = opts.horizontal !== false;
  const gap = opts.gap ?? (horizontal ? 72 : 12);
  const size = opts.size ?? 5.8;
  const g = el(parent, 'g', { 'data-part': 'legend' });
  items.forEach((it, idx) => {
    const ix = horizontal ? x + idx * gap : x;
    const iy = horizontal ? y : y + idx * gap;
    if (it.kind === 'line') {
      line(g, [ix, iy], [ix + 11, iy], { color: it.color ?? '#334155', width: 1.2, dash: it.dash });
    } else {
      circle(g, ix + 4, iy, 3.2, { fill: it.color ?? '#4A90A4', stroke: it.stroke ?? '#334155', width: 0.5 });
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
