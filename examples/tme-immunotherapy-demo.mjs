// Showcase demonstration figure for bio-vector-kit (runs 100% standalone & offline).
// Built with the bundled BioRender-style pure-vector `lancet-core/*` library combined with
// curved phospholipid bilayers, perforin pore, and biologically exact PD-1/PD-L1 checkpoint
// blockade -> 100% editable pure-vector SVG & PDF with zero embedded bitmaps.
//
// Reproduce:
//   node ./bin/biofig.mjs render ./examples/tme-immunotherapy-demo.mjs --standalone --out ./docs/assets --dpi 600

import * as A from '/bio-kit/assets.js';

export const figure = {
  name: 'tme-immunotherapy-demo',
  widthMM: 183,
  heightMM: 108,
  background: '#FFFFFF',
};

export default async function draw(F, L) {
  const palette = 'biorender';
  const W = F.W; // 518.74 pt
  const H = F.H; // 306.14 pt

  const margin = 10;
  const gap = 10;
  const panelW = (W - margin * 2 - gap) / 2; // ~244.37 pt
  const panelY = 26;
  const panelH = H - panelY - 8; // ~272 pt

  const xA = margin;
  const xB = margin + panelW + gap;

  // Main figure header
  L.text(F.root, W / 2, 14, 'Immune Checkpoint Blockade Reprograms the Tumor Microenvironment', {
    size: 9.8,
    weight: 'bold',
    anchor: 'middle',
    color: '#1E293B',
    role: 'panel',
  });

  // ── PANEL A & B 2.5D COMPARISON CARDS ───────────────────────────────────
  L.panelCard(F.root, xA, panelY, panelW, panelH, '**a**   Untreated TME — Immune Evasion', {
    r: 7,
    headerH: 18,
    titleSize: 7.8,
    fill: '#FDF9F8',
    stroke: '#E4CBC5',
    headerFill: '#F3DFDA',
    titleColor: '#7C2D2D',
  });

  L.panelCard(F.root, xB, panelY, panelW, panelH, '**b**   Anti-PD-1 Blockade — Cytotoxic Killing', {
    r: 7,
    headerH: 18,
    titleSize: 7.8,
    fill: '#F5FBF9',
    stroke: '#BFDCD3',
    headerFill: '#D8EFE7',
    titleColor: '#1D5B4B',
  });

  // ── CYTOPLASM SHADED REGIONS (LOWER HALF OF EACH PANEL) ─────────────────
  const memY = panelY + 132;
  L.el(F.root, 'path', {
    d: `M${xA + 4},${memY + 8} Q${xA + panelW / 2},${memY - 12} ${xA + panelW - 4},${memY + 8} L${xA + panelW - 4},${panelY + panelH - 5} Q${xA + panelW - 4},${panelY + panelH - 1} ${xA + panelW - 9},${panelY + panelH - 1} L${xA + 9},${panelY + panelH - 1} Q${xA + 4},${panelY + panelH - 1} ${xA + 4},${panelY + panelH - 5} Z`,
    fill: '#F9ECE8',
    stroke: 'none',
  });
  L.el(F.root, 'path', {
    d: `M${xB + 4},${memY + 8} Q${xB + panelW / 2},${memY - 12} ${xB + panelW - 4},${memY + 8} L${xB + panelW - 4},${panelY + panelH - 5} Q${xB + panelW - 4},${panelY + panelH - 1} ${xB + panelW - 9},${panelY + panelH - 1} L${xB + 9},${panelY + panelH - 1} Q${xB + 4},${panelY + panelH - 1} ${xB + 4},${panelY + panelH - 5} Z`,
    fill: '#EDF4F7',
    stroke: 'none',
  });

  // ════════════════════════════════════════════════════════════════════════
  // PANEL A: UNTREATED TME (IMMUNE EVASION)
  // ════════════════════════════════════════════════════════════════════════

  // Top-left anatomical origin inset: human lungs
  const insetA = L.group(F.root);
  insetA.setAttribute('data-label-container', 'true');
  L.rect(insetA, xA + 7, panelY + 23, 46, 46, {
    r: 5,
    fill: '#FFFFFF',
    stroke: '#E2D0CC',
    width: 0.65,
  });
  await A.place(insetA, 'lancet-core/tissue/lung-organ', xA + 30, panelY + 42, {
    w: 32,
    palette,
  });
  L.text(insetA, xA + 30, panelY + 64.5, 'Tumor niche', {
    size: 5.5,
    anchor: 'middle',
    color: '#64748B',
  });

  // Tumor vasculature cutaway
  await A.place(F.root, 'lancet-core/tissue/blood-vessel', xA + 190, panelY + 34, {
    w: 62,
    palette,
    rotate: -2,
  });
  L.text(F.root, xA + 190, panelY + 54, 'Tumor vasculature', {
    size: 5.6,
    anchor: 'middle',
    color: '#64748B',
  });

  // Curved phospholipid bilayer (Tumor cell membrane)
  const bilayerA = L.bilayer(
    F.root,
    [
      [xA + 8, memY + 7],
      [xA + panelW * 0.3, memY],
      [xA + panelW * 0.7, memY],
      [xA + panelW - 8, memY + 7],
    ],
    { half: 5.2, head: '#E3B078', headStroke: '#9A6B3E', tail: '#B88755' }
  );
  L.text(F.root, xA + 10, memY + 21, 'Tumor plasma membrane', {
    size: 5.6,
    italic: true,
    color: '#8C6239',
  });

  // Zero-gap PD-1 (top, exhausted T cell) <-> PD-L1 (bottom, tumor membrane) complex!
  // Deepened PD-L1 stalk traverses the phospholipid bilayer completely and exposes a short intracellular tail.
  const memPtA = bilayerA.pointAt(0.415);
  await A.place(F.root, 'lancet-core/molecules/pd1-pdl1-checkpoint', memPtA.x, (panelY + 94 + memPtA.y + 8) / 2, {
    h: 50,
    palette,
  });

  // Exhausted CD8+ T cell centered vertically above PD-1/PD-L1
  await A.place(F.root, 'lancet-core/cells/exhausted-t-cell', memPtA.x, panelY + 77, {
    w: 40,
    palette,
    shadow: true,
  });
  L.text(F.root, memPtA.x, panelY + 49, 'Exhausted CD8^{+} T cell', {
    size: 6.3,
    weight: 'bold',
    anchor: 'middle',
    color: '#475569',
  });

  L.badge(F.root, xA + 52, panelY + 112, 'PD-1 / PD-L1', {
    size: 5.8,
    fill: '#FDE8E8',
    stroke: '#D96B6B',
    color: '#9B2C2C',
    px: 4.5,
    py: 2,
  });

  // M2-like immunosuppressive TAM macrophage
  await A.place(F.root, 'lancet-core/cells/macrophage', xA + 194, panelY + 86, {
    w: 46,
    palette,
    shadow: true,
  });
  L.text(F.root, xA + 194, panelY + 117, 'M2-like TAM', {
    size: 6.2,
    weight: 'bold',
    anchor: 'middle',
    color: '#7E4D1F',
  });

  // Inhibitory cytokine secretion from TAM -> T cell (guiding T-bar drawn underneath floating particles)
  L.peptideStream(
    F.root,
    [
      [xA + 170, panelY + 82],
      [xA + 146, panelY + 78],
      [xA + 125, panelY + 79],
    ],
    {
      material: 'purple',
      species: [
        { color: '#9D88CC', stroke: '#584486', shape: 'sphere' },
        { color: '#B7A4DF', stroke: '#665294', shape: 'capsule', scale: 0.85 },
      ],
      plume: true,
      count: 5,
      r: 1.4,
      jitter: 1.4,
      arrowColor: '#8E7DBE',
      arrowWidth: 1.0,
      end: 'bar',
      dash: [2.5, 2],
      seed: 29,
    }
  );
  L.text(F.root, xA + 148, panelY + 69, 'IL-10 / TGF-β', {
    size: 5.6,
    anchor: 'middle',
    color: '#5D4B8C',
  });

  // Blocked cytotoxicity T-bar
  L.curveArrow(F.root, [[xA + 117, panelY + 94], [xA + 126, memY - 14]], {
    color: '#C53030',
    width: 1.05,
    end: 'bar',
  });
  L.text(F.root, xA + 150, memY - 14, 'TCR inhibited', {
    size: 5.7,
    anchor: 'middle',
    color: '#9B2C2C',
  });

  // Healthy tumor intracellular organelles
  await A.place(F.root, 'lancet-core/organelles/nucleus', xA + 58, panelY + 210, {
    w: 56,
    palette,
  });
  L.text(F.root, xA + 58, panelY + 247, 'Intact nucleus', {
    size: 6.0,
    anchor: 'middle',
    color: '#475569',
  });

  await A.place(F.root, 'lancet-core/organelles/mitochondria-healthy', xA + 140, panelY + 193, {
    w: 54,
    palette,
    rotate: -12,
    shadow: true,
  });
  L.text(F.root, xA + 140, panelY + 221, 'Healthy mitochondria', {
    size: 5.9,
    anchor: 'middle',
    color: '#7C5332',
  });

  await A.place(F.root, 'lancet-core/organelles/golgi-apparatus', xA + 205, panelY + 211, {
    w: 48,
    palette,
    shadow: true,
  });
  L.text(F.root, xA + 205, panelY + 239, 'Golgi', {
    size: 5.8,
    anchor: 'middle',
    color: '#475569',
  });

  L.badge(F.root, xA + 156, panelY + 256, 'ATP maintenance & Tumor survival', {
    size: 6.0,
    fill: '#F7E3DE',
    stroke: '#C9897B',
    color: '#7C2D2D',
    px: 6,
    py: 2.5,
  });

  // ════════════════════════════════════════════════════════════════════════
  // PANEL B: ANTI-PD-1 BLOCKADE (CYTOTOXIC REPROGRAMMING)
  // ════════════════════════════════════════════════════════════════════════

  // Antigen-presenting Dendritic Cell priming T cell
  await A.place(F.root, 'lancet-core/cells/dendritic-cell', xB + 42, panelY + 64, {
    w: 50,
    palette,
    shadow: true,
  });
  L.text(F.root, xB + 42, panelY + 95, 'cDC1 priming', {
    size: 6.0,
    weight: 'bold',
    anchor: 'middle',
    color: '#486090',
  });

  // Curved phospholipid bilayer (Target tumor membrane with Perforin pore)
  const bilayerB = L.bilayer(
    F.root,
    [
      [xB + 8, memY + 7],
      [xB + panelW * 0.3, memY],
      [xB + panelW * 0.7, memY],
      [xB + panelW - 8, memY + 7],
    ],
    { half: 5.2, head: '#E3B078', headStroke: '#9A6B3E', tail: '#B88755' }
  );

  // Biologically accurate checkpoint blockade:
  // PD-L1 transmembrane stalk traverses tumor bilayer with crisp intracellular tail (memPtB.y + 7.5),
  // PD-1 anchors on CTL membrane (top, separated), and Anti-PD-1 IgG clasps ONLY PD-1!
  const memPtB = bilayerB.pointAt(0.415);
  const synB = L.adhesionPair(F.root, [memPtB.x, memPtB.y + 7.5], [xB + 115, panelY + 84], {
    variant: 'checkpoint',
    materialA: 'coral',
    materialB: 'purple',
    blocked: true,
  });
  await A.place(F.root, 'lancet-core/molecules/antibody-igg', synB.ports.tipB[0] - 11.5, synB.ports.tipB[1] - 1.5, {
    w: 22,
    rotate: 52,
    palette,
  });
  L.badge(F.root, xB + 46, memY - 21, 'Anti-PD-1 mAb', {
    size: 5.8,
    fill: '#DCF4EB',
    stroke: '#4B9B7B',
    color: '#1D5B4B',
    px: 4.5,
    py: 2,
  });

  // Activated CD8+ CTL placed AFTER synB so PD-1 stalk emerges seamlessly from CTL membrane
  await A.place(F.root, 'lancet-core/cells/t-cell', xB + 126, panelY + 66, {
    w: 44,
    palette,
    shadow: true,
  });
  L.text(F.root, xB + 126, panelY + 37, 'Activated CD8^{+} CTL', {
    size: 6.4,
    weight: 'bold',
    anchor: 'middle',
    color: '#1D5B4B',
  });

  // Priming arrow cDC1 -> CTL
  L.curveArrow(F.root, [[xB + 67, panelY + 64], [xB + 101, panelY + 66]], {
    color: '#5B76A8',
    width: 1.0,
  });
  L.text(F.root, xB + 84, panelY + 56, 'IL-12', {
    size: 5.7,
    anchor: 'middle',
    color: '#486090',
  });

  // Synergistic NK cell
  await A.place(F.root, 'lancet-core/cells/nk-cell', xB + 206, panelY + 67, {
    w: 39,
    palette,
    shadow: true,
  });
  L.text(F.root, xB + 206, panelY + 95, 'NK cell', {
    size: 6.1,
    weight: 'bold',
    anchor: 'middle',
    color: '#235854',
  });
  L.peptideStream(
    F.root,
    [
      [xB + 184, panelY + 67],
      [xB + 151, panelY + 67],
    ],
    {
      material: 'teal',
      species: [{ color: '#4DA69C', stroke: '#235854', shape: 'sphere' }],
      plume: true,
      count: 4,
      r: 1.35,
      jitter: 1.4,
      arrowColor: '#3B817C',
      arrowWidth: 0.95,
      dash: [2.5, 1.8],
      head: 4.1,
      seed: 61,
    }
  );
  L.text(F.root, xB + 168, panelY + 57, 'IFN-γ', {
    size: 5.6,
    anchor: 'middle',
    color: '#235854',
  });

  // 3D Transmembrane Perforin pore embedded across bilayer + strictly centered single-species Granzyme B entry
  const poreX = xB + 142;
  L.channel(F.root, poreX, memY, {
    w: 17.6,
    h: 17.8,
    lumenWidth: 5.4,
    fill: '#5299B0',
    stroke: '#255263',
    lumen: '#E8F4F8',
  });
  L.peptideStream(
    F.root,
    [
      [poreX, panelY + 89],
      [poreX, memY + 34],
    ],
    {
      material: 'coral',
      species: [{ color: '#DC5353', stroke: '#8F2420', shape: 'sphere' }],
      plume: '#DC5353',
      count: 6,
      r: 1.42,
      jitter: 0,
      range: [0.12, 0.84],
      arrowColor: '#B83B3B',
      arrowWidth: 1.0,
      halo: true,
      seed: 42,
    }
  );
  L.text(F.root, xB + 195, memY - 19, 'Granzyme B (GzmB)', {
    size: 5.7,
    weight: 'bold',
    anchor: 'middle',
    color: '#9B2C2C',
  });
  L.text(F.root, xB + 188, memY + 17, 'Perforin pore', {
    size: 5.5,
    weight: 'bold',
    anchor: 'middle',
    color: '#255263',
  });

  // Damaged mitochondrion
  await A.place(F.root, 'lancet-core/organelles/mitochondria-damaged', xB + 62, panelY + 195, {
    w: 54,
    palette,
    rotate: 8,
    shadow: true,
  });
  L.text(F.root, xB + 62, panelY + 226, 'Mitochondrial damage', {
    size: 5.9,
    anchor: 'middle',
    color: '#475569',
  });

  // Arrow from Granzyme B entry -> Damaged mitochondria & Caspase-3
  L.curveArrow(F.root, [[poreX - 8, memY + 35], [xB + 95, panelY + 185]], {
    color: '#334155',
    width: 0.95,
  });

  const casp = L.badge(F.root, xB + 144, panelY + 196, 'Cyt c / Caspase-3', {
    size: 6.0,
    fill: '#E0F2F7',
    stroke: '#4A90A4',
    color: '#1E4E5F',
    px: 5,
    py: 2.5,
  });
  L.curveArrow(F.root, [[xB + 94, panelY + 196], [casp.ports.left[0] - 2, panelY + 196]], {
    color: '#334155',
    width: 0.95,
  });

  // Cleaved DNA double helix
  await A.place(F.root, 'lancet-core/molecules/dna-double-helix', xB + 212, panelY + 196, {
    h: 46,
    palette,
  });
  L.line(F.root, [xB + 197, panelY + 198], [xB + 227, panelY + 194], {
    color: '#C53030',
    width: 1.15,
    dash: [2.4, 1.8],
  });
  L.curveArrow(F.root, [[casp.ports.right[0] + 2, panelY + 196], [xB + 196, panelY + 196]], {
    color: '#334155',
    width: 0.95,
  });
  L.text(F.root, xB + 212, panelY + 229, 'DNA cleavage', {
    size: 5.8,
    anchor: 'middle',
    color: '#475569',
  });

  L.badge(F.root, xB + 122, panelY + 256, 'Tumor cell apoptosis & immune activation', {
    size: 6.0,
    fill: '#D8EFE7',
    stroke: '#4B9B7B',
    color: '#1D5B4B',
    px: 6,
    py: 2.5,
  });
}
