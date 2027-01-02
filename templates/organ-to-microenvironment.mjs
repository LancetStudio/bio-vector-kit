// Template 3: Multi-Scale Organ-to-Microenvironment Zoom Schematic
// Classic Nature / Cell macro-to-micro figure: Whole organism / organ -> Zoom magnifier inset -> Cellular niche.
// Built 100% with bundled offline `lancet-core/*` pure-vector assets -> 100% pure-vector SVG & PDF.

import * as A from '/bio-kit/assets.js';

export const figure = {
  name: 'organ-to-microenvironment',
  widthMM: 183,
  heightMM: 98,
  background: '#FFFFFF',
};

export default async function draw(F, L) {
  const palette = 'biorender';
  const W = F.W;
  const H = F.H;

  L.text(F.root, W / 2, 14, 'Multi-Scale Dissection: From Organ Metastasis to Vascular Immune Niche', {
    size: 9.5,
    weight: 'bold',
    anchor: 'middle',
    color: '#1E293B',
    role: 'panel',
  });

  // Left card: Macroscopic Organ & Model Level
  L.panelCard(F.root, 10, 24, 152, H - 32, '**a**  Organ-Level Metastasis', {
    fill: '#F8FAFC',
    stroke: '#CBD5E1',
    headerFill: '#E3EDF4',
    titleColor: '#1E3A5F',
  });

  // Lab mouse (top) + Human Liver (bottom) with pure-vector grounding shadows
  await A.place(F.root, 'lancet-core/models/lab-mouse', 84, 74, { w: 88, palette, shadow: true });
  L.text(F.root, 84, 111, 'Syngeneic tumor model', { size: 5.9, anchor: 'middle', color: '#475569' });

  L.curveArrow(F.root, [[84, 117], [84, 138]], { color: '#475569', width: 1.0 });

  await A.place(F.root, 'lancet-core/tissue/liver-organ', 82, 184, { w: 98, palette, shadow: true });
  L.text(F.root, 82, 232, 'Hepatic metastatic lesion', { size: 6.1, weight: 'bold', anchor: 'middle', color: '#7C2D2D' });

  // Right card: Cellular Microenvironment Zoom Inset
  L.panelCard(F.root, 178, 24, W - 188, H - 32, '**b**  Zoomed Perivascular Microenvironment', {
    fill: '#FBFDFB',
    stroke: '#C6DCD3',
    headerFill: '#DCEFE7',
    titleColor: '#1B5242',
  });

  // Magnifier zoom callout from lesion on liver -> circular cellular niche inside panel b
  const zoom = L.zoomCircle(F.root, [104, 176, 11], [296, 158], 82, {
    fill: '#FFFFFF',
    stroke: '#3B7EA1',
    dash: '3 2',
  });

  // Clipped cellular niche inside zoom circle (aligned to right-side leader lines, zero arrow-cell crossings)
  await A.place(zoom.inner, 'lancet-core/tissue/blood-vessel', 296, 106, { w: 110, palette, rotate: -4 });
  await A.place(zoom.inner, 'lancet-core/cells/macrophage', 340, 144, { w: 39, palette, shadow: true });
  await A.place(zoom.inner, 'lancet-core/cells/t-cell', 334, 189, { w: 32, palette, shadow: true });
  await A.place(zoom.inner, 'lancet-core/cells/cancer-cluster', 268, 184, { w: 72, palette, shadow: true });

  // Decreasing-density chemokine gradient radiating from tumor cluster toward the sinusoidal vessel
  L.cytokines(zoom.inner, 281, 158, -48, 42, {
    n: 12,
    spread: 44,
    densityBias: 1.65,
    minDist: 3.6,
    species: [
      { color: '#9D88CC', stroke: '#584486', shape: 'sphere' },
      { color: '#B7A4DF', stroke: '#665294', shape: 'capsule', scale: 0.85 },
    ],
    plume: true,
    r: 1.6,
    seed: 19,
  });
  // Clean immune extravasation path closely tracking the chemokine gradient from vessel -> CD8+ T cell
  L.curveArrow(zoom.inner, [[306, 123], [301, 154], [318, 180]], { color: '#3B7EA1', width: 1.15, halo: true });

  // Crisp callout annotations outside the zoom rim with white-haloed leader lines & ringed anchor dots
  const drawLeader = (from, to, dotColor) => {
    L.line(F.root, from, to, { color: '#FFFFFF', width: 2.4, opacity: 0.85 });
    L.line(F.root, from, to, { color: '#8395A7', width: 0.78, dash: '2.2 1.6' });
    L.circle(F.root, from[0], from[1], 2.5, { fill: '#FFFFFF', opacity: 0.96 });
    L.circle(F.root, from[0], from[1], 1.45, { fill: dotColor });
  };
  const colX = 444;
  const b1 = L.badge(F.root, colX, 94, 'Sinusoidal vessel', { size: 6.0, fill: '#F9E6EA', stroke: '#C8646E', color: '#7C2D2D' });
  drawLeader([352, 104], [b1.ports.left[0] - 3, 94], '#C8646E');

  const b2 = L.badge(F.root, colX, 140, 'Kupffer / TAM', { size: 6.0, fill: '#FCEEE2', stroke: '#D89660', color: '#7E4D1F' });
  drawLeader([360, 144], [b2.ports.left[0] - 3, 140], '#D89660');

  const b3 = L.badge(F.root, colX, 185, 'Infiltrating CD8^{+} T', { size: 6.0, fill: '#E0F2EC', stroke: '#5A9B85', color: '#1B5242' });
  drawLeader([352, 189], [b3.ports.left[0] - 3, 185], '#5A9B85');

  const b4 = L.badge(F.root, colX, 224, 'Tumor cluster', { size: 6.0, fill: '#FBEAEF', stroke: '#D67B9D', color: '#843046' });
  drawLeader([297, 200], [b4.ports.left[0] - 3, 224], '#D67B9D');

  // Legend strip at bottom of Panel b (Metastatic niche uses distinct multi-cell cluster icon, never confused with anchor dot)
  L.legend(
    F.root,
    194,
    256,
    [
      { color: '#3B7EA1', label: 'Immune infiltration', kind: 'line' },
      { color: '#9580C4', label: 'Chemokine gradient' },
      { color: '#D67B9D', label: 'Metastatic niche', kind: 'cluster' },
    ],
    { gap: 100, size: 5.7 }
  );
}
