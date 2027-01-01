// Browser-side ESM asset loader & true-vector SVG injector.
// Imported inside figure scripts as: import * as A from '/bio-kit/assets.js';
// Embeds local open-source SVGs as native, editable, ID-isolated <g> vector trees
// (never rasterized, never <image> linked), so exported SVG/PDF/AI stay 100% vector-editable.

const NS = 'http://www.w3.org/2000/svg';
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

/**
 * Place a normalized, harmonized true-vector SVG asset onto the live figure canvas.
 *
 * @param {SVGElement|{node:SVGElement}} parent Target SVG container/group
 * @param {string} assetId Catalog asset ID (e.g. 'bioicons/cells/macrophage' or 'togotv/anatomy/femur')
 * @param {number} x Anchor X coordinate (center by default, or top-left if anchor='top-left')
 * @param {number} y Anchor Y coordinate (center by default, or top-left if anchor='top-left')
 * @param {object} opts
 *   w?: number        Target width in pt (auto-computes height preserving aspect)
 *   h?: number        Target height in pt (auto-computes width preserving aspect)
 *   scale?: number    Explicit scale factor (if neither w nor h is set)
 *   anchor?: 'center' | 'top-left' | 'bottom-center'
 *   palette?: 'biorender' | 'nature' | 'cell' | 'nsfc' | 'grayscale' | null
 *   tint?: string     Optional hex tint (shifts chromatic hues to one family while preserving shading!)
 *   strength?: number Palette harmonization strength 0..1 (default 0.65)
 *   strokeColor?: string Optional unified stroke override
 *   flipX?: boolean
 *   flipY?: boolean
 *   rotate?: number   Degrees clockwise around anchor
 *   opacity?: number
 *   shadow?: boolean
 *   F?: object        Figure object (registers named anchor ports if `name` is provided)
 *   name?: string     Anchor registry name (creates name.center, name.left, name.right, name.top, name.bottom)
 */
export async function place(parent, assetId, x, y, opts = {}) {
  const parentNode = (parent && parent.node) || parent;
  const svgRoot = parentNode.ownerSVGElement || (parentNode.tagName === 'svg' ? parentNode : document.querySelector('#host svg'));

  const q = new URLSearchParams();
  q.set('id', assetId);
  if (opts.palette) q.set('palette', String(opts.palette));
  if (opts.tint) q.set('tint', String(opts.tint));
  if (opts.strength !== undefined) q.set('strength', String(opts.strength));
  if (opts.strokeColor) q.set('strokeColor', String(opts.strokeColor));
  q.set('prefix', `bvk${++instanceCounter}`);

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
  outer.setAttribute('data-bio-asset', assetId);
  if (opts.name) outer.setAttribute('data-name', opts.name);
  if (opts.opacity !== undefined) outer.setAttribute('opacity', String(opts.opacity));
  if (opts.shadow && svgRoot) {
    outer.setAttribute('filter', ensureSoftShadowFilter(svgRoot));
  }

  const transforms = [`translate(${cx.toFixed(3)} ${cy.toFixed(3)})`];
  if (opts.rotate) transforms.push(`rotate(${opts.rotate})`);
  transforms.push(`scale(${sx.toFixed(5)} ${sy.toFixed(5)})`);
  transforms.push(`translate(${(-(vbX + vbW / 2)).toFixed(3)} ${(-(vbY + vbH / 2)).toFixed(3)})`);

  const inner = document.createElementNS(NS, 'g');
  inner.setAttribute('transform', transforms.join(' '));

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
  const ports = {
    center: [cx, cy],
    left: [cx - hw, cy],
    right: [cx + hw, cy],
    top: [cx, cy - hh],
    bottom: [cx, cy + hh],
    topLeft: [cx - hw, cy - hh],
    topRight: [cx + hw, cy - hh],
    bottomLeft: [cx - hw, cy + hh],
    bottomRight: [cx + hw, cy + hh],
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
    width: targetW,
    height: targetH,
    bbox: { x: cx - hw, y: cy - hh, w: targetW, h: targetH },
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
