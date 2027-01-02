// Template 3: Multi-Scale Organ-to-Microenvironment Zoom Schematic
// Classic Nature / Cell macro-to-micro figure: Whole organism / organ -> Zoom magnifier inset -> Cellular niche.

import * as A from '/bio-kit/assets.js';

export const figure = {
  name: 'organ-to-microenvironment',
  widthMM: 183,
  heightMM: 102,
  background: '#FFFFFF',
};

export default async function draw(F, L) {
  const palette = 'nature';
  const W = F.W;
  const H = F.H;

  L.text(F.root, W / 2, 14, 'Multi-Scale Dissection: From Organ Metastasis to Vascular Immune Niche', {
    size: 9.5,
    weight: 'bold',
    anchor: 'middle',
    color: '#1E293B',
  });

  // Left card: Macroscopic Organ & Model Level
  L.panelCard(F.root, 10, 24, 152, H - 40, '**a**  Organ-Level Metastasis', {
    fill: '#F8FAFC',
    stroke: '#CBD5E1',
    headerFill: '#E3EDF4',
    titleColor: '#1E3A5F',
  });

  // Lab mouse (top) + Liver (bottom)
  await A.place(F.root, 'niaid-bioart/organisms/lab-mouse', 84, 72, { w: 84, palette, shadow: true });
  L.text(F.root, 84, 110, 'Syngeneic tumor model', { size: 5.9, anchor: 'middle', color: '#475569' });

  L.curveArrow(F.root, [[84, 116], [84, 136]], { color: '#475569', width: 1.0 });

  await A.place(F.root, 'niaid-bioart/anatomy/human-liver', 82, 184, { w: 104, palette, shadow: true });
  L.text(F.root, 82, 232, 'Hepatic metastatic lesion', { size: 6.1, weight: 'bold', anchor: 'middle', color: '#7C2D2D' });

  // Right card: Cellular Microenvironment Zoom Inset
  L.panelCard(F.root, 178, 24, W - 188, H - 40, '**b**  Zoomed Perivascular Microenvironment', {
    fill: '#FBFDFB',
    stroke: '#C6DCD3',
    headerFill: '#DCEFE7',
    titleColor: '#1B5242',
  });

  // Magnifier zoom callout from lesion on liver -> circular cellular niche inside panel b
  const zoom = L.zoomCircle(F.root, [104, 178, 12], [298, 158], 84, {
    fill: '#FFFFFF',
    stroke: '#3B7EA1',
    dash: '3 2',
  });

  // Populate clipped cellular niche inside zoom circle (aligned cleanly to right-side leader lines!)
  await A.place(zoom.inner, 'niaid-bioart/anatomy/blood-vessel', 298, 104, { w: 112, palette, rotate: -4 });
  await A.place(zoom.inner, 'niaid-bioart/immunology/macrophage-2', 336, 144, { w: 46, palette, shadow: true });
  await A.place(zoom.inner, 'niaid-bioart/immunology/t-cell-2', 346, 186, { w: 28, palette, shadow: true });
  await A.place(zoom.inner, 'bioicons/oncology/cancerous-cell-1', 260, 168, { w: 44, palette, shadow: true });
  await A.place(zoom.inner, 'bioicons/oncology/cancerous-cell-3', 300, 206, { w: 42, palette, shadow: true });

  // Extravasation & cytokine cues inside niche
  L.curveArrow(zoom.inner, [[320, 118], [336, 168]], { color: '#3B7EA1', width: 1.05 });
  L.cytokines(zoom.inner, 314, 148, 165, 34, { n: 10, spread: 45, color: '#9580C4', stroke: '#5B4E7A', r: 1.6, seed: 11 });

  // Crisp callout annotations outside the zoom rim pointing directly to each cell type
  const colX = 444;
  const b1 = L.badge(F.root, colX, 92, 'Sinusoidal vessel', { size: 6.0, fill: '#F9E6EA', stroke: '#C8646E', color: '#7C2D2D' });
  L.line(F.root, [354, 102], [b1.ports.left[0] - 3, 92], { color: '#94A3B8', width: 0.75, dash: '2 1.5' });

  const b2 = L.badge(F.root, colX, 138, 'Kupffer / TAM', { size: 6.0, fill: '#ECE8F7', stroke: '#7C6FA6', color: '#473673' });
  L.line(F.root, [362, 144], [b2.ports.left[0] - 3, 138], { color: '#94A3B8', width: 0.75, dash: '2 1.5' });

  const b3 = L.badge(F.root, colX, 184, 'Infiltrating CD8^{+} T', { size: 6.0, fill: '#E0F2EC', stroke: '#5A9B85', color: '#1B5242' });
  L.line(F.root, [362, 186], [b3.ports.left[0] - 3, 184], { color: '#94A3B8', width: 0.75, dash: '2 1.5' });

  const b4 = L.badge(F.root, colX, 224, 'Tumor cluster', { size: 6.0, fill: '#F7E7DA', stroke: '#C86D51', color: '#7A3B1E' });
  L.line(F.root, [324, 210], [b4.ports.left[0] - 3, 224], { color: '#94A3B8', width: 0.75, dash: '2 1.5' });

  // Legend strip at bottom of Panel b
  L.legend(
    F.root,
    194,
    258,
    [
      { color: '#3B7EA1', label: 'Immune infiltration', kind: 'line' },
      { color: '#9580C4', label: 'Chemokine gradient' },
      { color: '#C86D51', label: 'Metastatic niche' },
    ],
    { gap: 100, size: 5.7 }
  );

  // Footer
  L.text(
    F.root,
    W / 2,
    H - 6,
    '100% True Vector · Open Assets: NIH/NIAID BioArt (Public Domain), Bioicons (CC BY) · bio-vector-kit',
    { size: 5.2, anchor: 'middle', color: '#64748B' }
  );
}
