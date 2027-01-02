// Template 2: Intracellular Signaling Cascade (Extracellular -> Membrane -> Cytoplasm -> Nucleus -> Translation)
// Combines bundled `lancet-core/*` pure-vector assets (7-TM GPCR, Healthy Mitochondrion,
// Rough Endoplasmic Reticulum, Golgi Apparatus) with curved phospholipid bilayer,
// phosphorylation P-tags, gene promoter track, and wavy mRNA -> 100% pure-vector SVG & PDF.

import * as A from '/bio-kit/assets.js';

export const figure = {
  name: 'intracellular-signaling',
  widthMM: 183,
  heightMM: 105,
  background: '#FFFFFF',
};

export default async function draw(F, L) {
  const palette = 'biorender';
  const W = F.W;
  const H = F.H;

  // Soft radial gradient for enlarged nuclear envelope dome (per-SVG namespaced ID, zero flat-blob warnings)
  const defs = F.svg.querySelector('defs') || L.el(F.svg, 'defs');
  const nucGradId = `bvk-${L.getSvgNamespace(F.svg)}-sig-nuc-grad`;
  const nucGrad = L.el(defs, 'radialGradient', { id: nucGradId, cx: '45%', cy: '38%', r: '62%' });
  L.el(nucGrad, 'stop', { offset: '0%', 'stop-color': '#FAF8FE' });
  L.el(nucGrad, 'stop', { offset: '70%', 'stop-color': '#EFEAF9' });
  L.el(nucGrad, 'stop', { offset: '100%', 'stop-color': '#E3DBF4' });

  // Header
  L.text(F.root, W / 2, 14, 'GPCR-Driven Transcriptional Reprogramming & Protein Synthesis', {
    size: 9.6,
    weight: 'bold',
    anchor: 'middle',
    color: '#1E293B',
    role: 'panel',
  });

  // Outer card frame
  const card = L.group(F.root, { id: 'signaling-card' });
  card.setAttribute('data-part', 'panel-card');
  card.setAttribute('data-label-container', 'true');
  L.rect(card, 10, 23, W - 20, H - 31, { r: 8, fill: '#F8FBFC', stroke: '#CBD5E1', width: 0.85 });

  // Cytoplasm warm tint band below plasma membrane
  const memY = 78;
  L.el(F.root, 'path', {
    d: `M11,${memY + 8} Q${W / 2},${memY - 12} ${W - 11},${memY + 8} L${W - 11},${H - 16} Q${W - 11},${H - 9} ${W - 18},${H - 9} L18,${H - 9} Q11,${H - 9} 11,${H - 16} Z`,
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

  // Ligand cloud approaching 7-TM GPCR (min-spacing sampled multi-species ligands + soft plume)
  L.cytokines(F.root, 118, 29, 90, 21, {
    n: 8,
    spread: 64,
    minDist: 4.8,
    species: [
      { color: '#E07A5F', stroke: '#9B3D26', shape: 'sphere' },
      { color: '#F0A868', stroke: '#8F511A', shape: 'capsule', scale: 0.9 },
    ],
    plume: true,
    r: 1.95,
    seed: 13,
  });
  L.badge(F.root, 182, 41, 'Ligand / Agonist', { size: 6.0, fill: '#FDECE7', stroke: '#E07A5F', color: '#8F311B' });
  await A.place(F.root, 'lancet-core/molecules/gpcr-receptor', 118, memY - 1, {
    h: 44,
    palette,
  });
  L.text(F.root, 152, memY - 12, 'GPCR (7-TM)', { size: 6.2, weight: 'bold', color: '#24586B' });

  // 3D Ion channel / co-transporter on right membrane + glowing Ca2+ micro-ions above & below pore
  L.channel(F.root, 392, memY, { w: 18.5, h: 18.5, fill: '#81B29A', stroke: '#2F684D', lumen: '#ECF8F2' });
  L.curveArrow(F.root, [[392, 42], [392, memY + 28]], { color: '#2F684D', width: 1.1 });
  L.cytokines(F.root, 392, 34, 90, 26, {
    n: 4,
    spread: 46,
    color: '#52B788',
    stroke: '#246648',
    shape: 'hex',
    plume: true,
    r: 1.55,
    seed: 41,
  });
  L.cytokines(F.root, 392, memY + 12, 90, 22, {
    n: 4,
    spread: 52,
    color: '#52B788',
    stroke: '#246648',
    shape: 'hex',
    plume: true,
    r: 1.45,
    seed: 47,
  });
  L.badge(F.root, 434, 48, 'Ca^{2+} influx', { size: 6.0, fill: '#E4F3EC', stroke: '#6FB094', color: '#1F543D' });

  // Signaling kinase cascade: Gαq/PLCβ -> MEK1/2 (-| MEKi) -> ERK1/2 (+P)
  const gprot = L.badge(F.root, 118, 118, 'Gα_{q} / PLCβ', { size: 6.2, fill: '#E2EFF4', stroke: '#4A90A4', color: '#1E4E5F' });
  L.curveArrow(F.root, [[118, memY + 21], [118, gprot.ports.top[1] - 2]], { color: '#334155', width: 1.05 });

  const mek = L.badge(F.root, 118, 148, 'MEK1/2', { size: 6.2, fill: '#FBF0E4', stroke: '#D48C4E', color: '#7A4212' });
  L.curveArrow(F.root, [[118, gprot.ports.bottom[1] + 2], [118, mek.ports.top[1] - 2]], { color: '#334155', width: 1.05 });

  // Small-molecule inhibitor precisely blocking MEK1/2 (T-bar)
  const inh = L.badge(F.root, 46, 148, 'MEKi', { size: 6.0, fill: '#FDE8E8', stroke: '#D96B6B', color: '#9B2C2C' });
  L.curveArrow(F.root, [[inh.ports.right[0] + 2, 148], [mek.ports.left[0] - 4, 148]], { color: '#C53030', width: 1.1, end: 'bar' });

  const erk = L.badge(F.root, 118, 179, 'ERK1/2', { size: 6.2, fill: '#F7E7DA', stroke: '#D48C4E', color: '#7A4212' });
  L.ptmTag(F.root, erk.ports.right[0] + 2, erk.ports.top[1] + 1, 'P', { r: 4.3 });
  L.curveArrow(F.root, [[118, mek.ports.bottom[1] + 2], [118, erk.ports.top[1] - 2]], { color: '#334155', width: 1.05 });

  // Healthy mitochondrion supplying ATP on lower-left
  await A.place(F.root, 'lancet-core/organelles/mitochondria-healthy', 68, 229, {
    w: 62,
    palette,
    rotate: -10,
    shadow: true,
  });
  L.text(F.root, 68, 261, 'Mitochondrial ATP', { size: 5.9, anchor: 'middle', color: '#7C5332' });

  // Enlarged 2.5D shaded nuclear envelope dome (bottom center) containing gene locus
  const nucCx = 252, nucCy = 228, nucRx = 104, nucRy = 58;
  L.el(F.root, 'ellipse', {
    cx: nucCx,
    cy: nucCy,
    rx: nucRx,
    ry: nucRy,
    fill: `url(#${nucGradId})`,
    stroke: '#8E7DBE',
    'stroke-width': 1.4,
    'stroke-dasharray': '8 3',
  });
  L.text(F.root, nucCx, nucCy - 44, 'Nucleus', { size: 6.6, weight: 'bold', anchor: 'middle', color: '#534380' });

  // Nuclear translocation arrow ERK1/2 -> CREB / TF (+ single 3D red P tag)
  const tf = L.badge(F.root, 206, 206, 'CREB / TF', { size: 6.1, fill: '#E8E2F7', stroke: '#8E7DBE', color: '#473673' });
  L.ptmTag(F.root, tf.ports.right[0] + 2, tf.ports.top[1] + 1, 'P', { r: 4.3 });
  L.curveArrow(F.root, [[erk.ports.right[0] + 6, 182], [156, 195], [tf.ports.left[0] - 3, 205]], {
    color: '#473673',
    width: 1.1,
    halo: true,
  });

  // Ca2+ / CaMKIV convergence closely targeting CREB / TF
  L.curveArrow(F.root, [[382, memY + 30], [322, 158], [tf.ports.right[0] + 5, 209]], {
    color: '#2F684D',
    width: 1.0,
    dash: [3, 2],
    halo: true,
  });
  L.text(F.root, 304, 140, 'CaMKIV', { size: 5.9, weight: 'bold', color: '#2F684D' });

  // Transcription gene track inside nucleus + nascent transcription arc to exported mRNA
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
  L.curveArrow(F.root, [[296, 245], [312, 238], [322, 228]], {
    color: '#B85560',
    width: 0.9,
    dash: [2.4, 1.8],
    head: 3.6,
  });
  L.text(F.root, 252, 271, 'Target gene transcription', { size: 5.8, italic: true, anchor: 'middle', color: '#534380' });

  // mRNA export from nucleus -> ribosome docking & Rough ER translation -> Golgi secretion (right side)
  L.mrna(F.root, [324, 224], [388, 180], { amp: 2.8, waves: 5, color: '#D96B6B', tail: false, tailBeads: 3 });
  await A.place(F.root, 'lancet-core/organelles/ribosome-translating', 373, 188, {
    w: 24,
    rotate: -28,
    palette,
  });
  L.text(F.root, 365, 215, 'mRNA', { size: 5.8, weight: 'bold', color: '#9B2C2C' });

  await A.place(F.root, 'lancet-core/organelles/endoplasmic-reticulum', 436, 170, {
    w: 70,
    palette,
    shadow: true,
  });
  L.text(F.root, 436, 205, 'Rough ER translation', { size: 5.9, weight: 'bold', anchor: 'middle', color: '#395586' });

  await A.place(F.root, 'lancet-core/organelles/golgi-apparatus', 436, 247, {
    w: 58,
    palette,
    shadow: true,
  });
  L.curveArrow(F.root, [[436, 211], [436, 223]], { color: '#334155', width: 1.0 });
  L.text(F.root, 436, 278, 'Golgi secretion', { size: 5.9, anchor: 'middle', color: '#475569' });
}
