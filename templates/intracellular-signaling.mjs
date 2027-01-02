// Template 2: Intracellular Signaling Cascade (Extracellular -> Membrane -> Cytoplasm -> Nucleus -> Translation)
// Combines real open-source SVGs (7-TM GPCR, Nucleus, Mitochondria, Ribosome, Golgi)
// with procedural curved phospholipid bilayer, phosphorylation P-tags, gene promoter track, and wavy mRNA.

import * as A from '/bio-kit/assets.js';

export const figure = {
  name: 'intracellular-signaling',
  widthMM: 183,
  heightMM: 108,
  background: '#FFFFFF',
};

export default async function draw(F, L) {
  const palette = 'biorender';
  const W = F.W;
  const H = F.H;

  // Header
  L.text(F.root, W / 2, 14, 'GPCR-Driven Transcriptional Reprogramming & Protein Synthesis', {
    size: 9.6,
    weight: 'bold',
    anchor: 'middle',
    color: '#1E293B',
  });

  // Outer card frame
  L.rect(F.root, 10, 23, W - 20, H - 39, { r: 8, fill: '#F8FBFC', stroke: '#CBD5E1', width: 0.85 });

  // Extracellular tint band (top)
  const memY = 78;
  L.el(F.root, 'path', {
    d: `M11,${memY + 8} Q${W / 2},${memY - 12} ${W - 11},${memY + 8} L${W - 11},${H - 24} Q${W - 11},${H - 17} ${W - 18},${H - 17} L18,${H - 17} Q11,${H - 17} 11,${H - 24} Z`,
    fill: '#FDFBF7',
    stroke: 'none',
  });

  // Zone labels on far left
  L.text(F.root, 20, 39, 'Extracellular', { size: 6.4, weight: 'bold', color: '#4A90A4' });
  L.text(F.root, 20, 104, 'Cytoplasm', { size: 6.4, weight: 'bold', color: '#8C6239' });

  // Smooth curved plasma membrane bilayer
  L.bilayer(
    F.root,
    [
      [15, memY + 7],
      [W * 0.28, memY],
      [W * 0.72, memY],
      [W - 15, memY + 7],
    ],
    { half: 5.2, head: '#E3B078', headStroke: '#9A6B3E', tail: '#B88755' }
  );

  // Ligand cloud approaching 7-TM GPCR (Reactome CC BY 4.0)
  L.cytokines(F.root, 118, 34, 90, 22, { n: 8, spread: 50, color: '#E07A5F', stroke: '#9B3D26', r: 2.1, seed: 7 });
  L.badge(F.root, 178, 41, 'Ligand / Agonist', { size: 6.0, fill: '#FDECE7', stroke: '#E07A5F', color: '#8F311B' });
  await A.place(F.root, 'reactome/receptor/r-ico-012788', 118, memY - 1, {
    h: 44,
    palette,
    shadow: true,
  });
  L.text(F.root, 152, memY - 12, 'GPCR (7-TM)', { size: 6.2, weight: 'bold', color: '#24586B' });

  // Ion channel / co-transporter on right membrane
  L.channel(F.root, 392, memY, { w: 18, h: 18, fill: '#81B29A', stroke: '#2F684D' });
  L.curveArrow(F.root, [[392, 42], [392, memY + 26]], { color: '#2F684D', width: 1.1 });
  L.badge(F.root, 434, 48, 'Ca^{2+} influx', { size: 6.0, fill: '#E4F3EC', stroke: '#6FB094', color: '#1F543D' });

  // Signaling kinase cascade with PTM phosphorylation tags
  const gprot = L.badge(F.root, 118, 126, 'Gα_{q} / PLCβ', { size: 6.4, fill: '#E2EFF4', stroke: '#4A90A4', color: '#1E4E5F' });
  L.curveArrow(F.root, [[118, memY + 22], [118, 114]], { color: '#334155', width: 1.05 });

  const pkc = L.badge(F.root, 118, 162, 'MAPK / ERK1/2', { size: 6.4, fill: '#F7E7DA', stroke: '#D48C4E', color: '#7A4212' });
  L.ptmTag(F.root, pkc.ports.right[0] + 2, pkc.ports.top[1] + 1, 'P', { r: 4.5 });
  L.curveArrow(F.root, [[118, gprot.ports.bottom[1] + 2], [118, pkc.ports.top[1] - 2]], { color: '#334155', width: 1.05 });

  // Small-molecule inhibitor blocking kinase (demonstrates T-bar)
  const inh = L.badge(F.root, 46, 162, 'MEKi', { size: 6.0, fill: '#FDE8E8', stroke: '#D96B6B', color: '#9B2C2C' });
  L.curveArrow(F.root, [[inh.ports.right[0] + 2, 162], [pkc.ports.left[0] - 4, 162]], { color: '#C53030', width: 1.1, end: 'bar' });

  // Healthy mitochondrion supplying ATP on lower-left
  await A.place(F.root, 'niaid-bioart/molecular/mitochondria', 68, 232, { w: 62, palette, rotate: -10, shadow: true });
  L.text(F.root, 68, 257, 'Mitochondrial ATP', { size: 5.9, anchor: 'middle', color: '#7C5332' });

  // Enlarged shaded nuclear envelope dome (bottom center) containing gene locus
  const nucCx = 252, nucCy = 228, nucRx = 104, nucRy = 58;
  L.el(F.root, 'ellipse', {
    cx: nucCx,
    cy: nucCy,
    rx: nucRx,
    ry: nucRy,
    fill: '#F1EEF9',
    stroke: '#8E7DBE',
    'stroke-width': 1.4,
    'stroke-dasharray': '8 3',
  });
  L.text(F.root, nucCx, nucCy - 44, 'Nucleus', { size: 6.6, weight: 'bold', anchor: 'middle', color: '#534380' });

  // Nuclear translocation arrow ERK -> TF
  const tf = L.badge(F.root, 206, 206, 'p-CREB / TF', { size: 6.1, fill: '#E8E2F7', stroke: '#8E7DBE', color: '#473673' });
  L.ptmTag(F.root, tf.ports.right[0] + 2, tf.ports.top[1] + 1, 'P', { r: 4.3 });
  L.curveArrow(F.root, [[pkc.ports.right[0] + 6, 166], [176, 180], [tf.ports.left[0] - 3, 204]], { color: '#473673', width: 1.1 });

  // Ca2+ convergence onto TF
  L.curveArrow(F.root, [[382, memY + 30], [326, 154], [tf.ports.right[0] + 12, 200]], {
    color: '#2F684D',
    width: 1.0,
    dash: [3, 2],
  });
  L.text(F.root, 304, 140, 'CaMKIV', { size: 5.9, weight: 'bold', color: '#2F684D' });

  // Transcription gene track inside nucleus
  L.geneTrack(
    F.root,
    176,
    328,
    252,
    [
      { x: 34, w: 26, fill: '#4A90A4', label: 'Exon 1' },
      { x: 74, w: 24, fill: '#5E8AC7', label: 'Exon 2' },
      { x: 112, w: 26, fill: '#8E7DBE', label: 'Exon 3' },
    ],
    { promoter: true, promoterX: 12, ends: true }
  );
  L.curveArrow(F.root, [[tf.ports.bottom[0], tf.ports.bottom[1] + 2], [206, 237]], { color: '#534380', width: 1.0 });
  L.text(F.root, 252, 271, 'Target gene transcription', { size: 5.8, italic: true, anchor: 'middle', color: '#534380' });

  // mRNA export from nucleus -> Ribosome translation -> Golgi processing (right side)
  L.mrna(F.root, [318, 228], [386, 186], { amp: 2.8, waves: 5, color: '#D96B6B', tail: false });
  L.text(F.root, 355, 217, 'mRNA', { size: 5.8, weight: 'bold', color: '#9B2C2C' });

  await A.place(F.root, 'niaid-bioart/molecular/ribosome-2', 434, 174, { w: 68, palette, shadow: true });
  L.text(F.root, 434, 206, 'Ribosome translation', { size: 5.9, weight: 'bold', anchor: 'middle', color: '#24586B' });

  await A.place(F.root, 'bioicons/intracellular-components/golgi-2d-1', 434, 248, { w: 56, palette });
  L.curveArrow(F.root, [[434, 212], [434, 229]], { color: '#334155', width: 1.0 });
  L.text(F.root, 434, 274, 'Golgi secretion', { size: 5.9, anchor: 'middle', color: '#475569' });

  // Footer
  L.text(
    F.root,
    W / 2,
    H - 6,
    '100% True Vector · Open Assets: Reactome (CC BY 4.0), NIH/NIAID BioArt (Public Domain), Bioicons (CC BY) · bio-vector-kit',
    { size: 5.2, anchor: 'middle', color: '#64748B' }
  );
}
