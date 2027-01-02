// Browser-side ESM asset loader & true-vector SVG injector.
// Imported inside figure scripts as: import * as A from '/bio-kit/assets.js';
// Embeds local open-source SVGs as native, editable, ID/CSS-isolated <g> vector trees
// (never rasterized, never <image> linked), preserving root presentation attributes and
// computing exact rotated/flipped anchor ports.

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
let instanceCounter = 0;

function ensureSoftShadowFilter(svgRoot) {
  let defs = svgRoot.querySelector('defs');
  if (!defs) {
    defs = document.createElementNS(NS, 'defs');
    svgRoot.insertBefore(defs, svgRoot.firstChild);
  }
  if (!defs.querySelector('#bvk-soft-shadow')) {
    const f = document.createElementNS(NS, 'filter');
    f.setAttribute('id', 'bvk-soft-shadow');
    f.setAttribute('x', '-15%');
    f.setAttribute('y', '-15%');
    f.setAttribute('width', '130%');
    f.setAttribute('height', '130%');
    f.innerHTML =
      '<feDropShadow dx="0" dy="1.2" stdDeviation="1.6" flood-color="#1E293B" flood-opacity="0.14"/>';
    defs.appendChild(f);
  }
  return 'url(#bvk-soft-shadow)';
}

function rotatePoint(cx, cy, dx, dy, deg) {
  if (!deg) return [cx + dx, cy + dy];
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [+(cx + dx * c - dy * s).toFixed(3), +(cy + dx * s + dy * c).toFixed(3)];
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

  const res = await fetch(`/bio-kit/svg?${q.toString()}`);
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
  if (opts.name) outer.setAttribute('data-name', opts.name);
  if (opts.opacity !== undefined) outer.setAttribute('opacity', String(opts.opacity));
  if (opts.shadow && svgRoot) {
    outer.setAttribute('filter', ensureSoftShadowFilter(svgRoot));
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
    bbox: { x: minX, y: minY, w: +(maxX - minX).toFixed(3), h: +(maxY - minY).toFixed(3) },
    ports,
  };
}

/**
 * Fetch available journal palettes for reference inside figure scripts.
 */
export async function getThemes() {
  const res = await fetch('/bio-kit/themes.json');
  return res.json();
}
