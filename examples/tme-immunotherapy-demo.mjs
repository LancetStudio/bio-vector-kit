// Showcase demonstration figure for bio-vector-kit (runs 100% standalone, zero external dependencies).
// Combines real medical-illustrator open-source SVGs (NIH/NIAID BioArt, Bioicons, Reactome)
// harmonized to the BioRender Classic palette with procedural curved phospholipid bilayers,
// transmembrane checkpoint complexes, perforin pores, and publication-grade vector typography.
//
// Reproduce:
//   node ./bin/biofig.mjs render ./examples/tme-immunotherapy-demo.mjs --standalone --out ./docs/assets --dpi 600

import * as A from '/bio-kit/assets.js';

export const figure = {
  name: 'tme-immunotherapy-demo',
  widthMM: 183,
  heightMM: 112,
  background: '#FFFFFF',
};

function drawPerforinPore(L, parent, cx, cy) {
  const g = L.group(parent, { id: 'perforin-pore' });
  // Barrel staves spanning the phospholipid bilayer
  for (const dx of [-6.5, -3.3, 0, 3.3, 6.5]) {
    L.rect(g, cx + dx - 1.3, cy - 8.5, 2.6, 17, {
      r: 1.3,
      fill: '#5299B0',
      stroke: '#255263',
      width: 0.55,
    });
  }
  L.rect(g, cx - 2.2, cy - 7.5, 4.4, 15, { r: 1, fill: '#E8F4F8', stroke: 'none', opacity: 0.85 });
}

function drawGranules(L, parent, pts, color = '#D96B6B') {
  const g = L.group(parent);
  for (const [x, y, r] of pts) {
    L.circle(g, x, y, r, { fill: color, stroke: '#8C3232', width: 0.4, opacity: 0.92 });
  }
}

export default async function draw(F, L) {
  const palette = 'biorender';
  const W = F.W; // 518.74 pt
  const H = F.H; // 317.48 pt

  // Subtle outer frame & two balanced comparison panels (a | b)
  const margin = 10;
  const gap = 10;
  const panelW = (W - margin * 2 - gap) / 2; // ~244.37 pt
  const panelY = 26;
  const panelH = H - panelY - 18; // ~273.5 pt

  const xA = margin;
  const xB = margin + panelW + gap;

  // Main figure header
  L.text(F.root, W / 2, 14, 'Immune Checkpoint Blockade Reprograms the Tumor Microenvironment', {
    size: 9.8,
    weight: 'bold',
    anchor: 'middle',
    color: '#1E293B',
  });

  // ── PANEL A BACKGROUND ──────────────────────────────────────────────────
  L.rect(F.root, xA, panelY, panelW, panelH, {
    r: 7,
    fill: '#FDF9F8',
    stroke: '#E4CBC5',
    width: 0.85,
  });
  // Panel A top header strip
  L.rect(F.root, xA, panelY, panelW, 18, {
    r: 7,
    fill: '#F3DFDA',
    stroke: 'none',
  });
  L.rect(F.root, xA, panelY + 11, panelW, 7, { fill: '#F3DFDA', stroke: 'none' });
  L.text(F.root, xA + 8, panelY + 12, '**a**   Untreated TME — Immune Evasion', {
    size: 7.8,
    color: '#7C2D2D',
    role: 'panel',
  });

  // ── PANEL B BACKGROUND ──────────────────────────────────────────────────
  L.rect(F.root, xB, panelY, panelW, panelH, {
    r: 7,
    fill: '#F5FBF9',
    stroke: '#BFDCD3',
    width: 0.85,
  });
  L.rect(F.root, xB, panelY, panelW, 18, {
    r: 7,
    fill: '#D8EFE7',
    stroke: 'none',
  });
  L.rect(F.root, xB, panelY + 11, panelW, 7, { fill: '#D8EFE7', stroke: 'none' });
  L.text(F.root, xB + 8, panelY + 12, '**b**   Anti-PD-1 Blockade — Cytotoxic Killing', {
    size: 7.8,
    color: '#1D5B4B',
    role: 'panel',
  });

  // ── CYTOPLASM SHADED REGIONS (LOWER HALF OF EACH PANEL) ─────────────────
  const memY = panelY + 132;
  // Panel A intact tumor cytoplasm
  L.el(F.root, 'path', {
    d: `M${xA + 4},${memY + 8} Q${xA + panelW / 2},${memY - 12} ${xA + panelW - 4},${memY + 8} L${xA + panelW - 4},${panelY + panelH - 5} Q${xA + panelW - 4},${panelY + panelH - 1} ${xA + panelW - 9},${panelY + panelH - 1} L${xA + 9},${panelY + panelH - 1} Q${xA + 4},${panelY + panelH - 1} ${xA + 4},${panelY + panelH - 5} Z`,
    fill: '#F9ECE8',
    stroke: 'none',
  });
  // Panel B apoptotic tumor cytoplasm (cooler stressed tint)
  L.el(F.root, 'path', {
    d: `M${xB + 4},${memY + 8} Q${xB + panelW / 2},${memY - 12} ${xB + panelW - 4},${memY + 8} L${xB + panelW - 4},${panelY + panelH - 5} Q${xB + panelW - 4},${panelY + panelH - 1} ${xB + panelW - 9},${panelY + panelH - 1} L${xB + 9},${panelY + panelH - 1} Q${xB + 4},${panelY + panelH - 1} ${xB + 4},${panelY + panelH - 5} Z`,
    fill: '#EDF4F7',
    stroke: 'none',
  });

  // ════════════════════════════════════════════════════════════════════════
  // PANEL A: UNTREATED TME (IMMUNE EVASION)
  // ════════════════════════════════════════════════════════════════════════

  // Top-left anatomical origin inset: lung lesion (Reactome CC BY 4.0)
  L.rect(F.root, xA + 7, panelY + 23, 48, 48, {
    r: 5,
    fill: '#FFFFFF',
    stroke: '#E2D0CC',
    width: 0.65,
  });
  await A.place(F.root, 'reactome/human-tissue/r-ico-013971', xA + 31, panelY + 44, {
    w: 34,
    palette,
  });
  L.text(F.root, xA + 31, panelY + 66.5, 'Tumor niche', {
    size: 5.5,
    anchor: 'middle',
    color: '#64748B',
  });

  // Blood vessel supplying immunosuppressive niche (NIH BioArt PD)
  await A.place(F.root, 'niaid-bioart/anatomy/blood-vessel', xA + 190, panelY + 32, {
    w: 64,
    palette,
    rotate: -2,
  });
  L.text(F.root, xA + 190, panelY + 55, 'Tumor vasculature', {
    size: 5.6,
    anchor: 'middle',
    color: '#64748B',
  });

  // Exhausted CD8+ T cell (muted grey-blue tint) positioned close to synapse
  await A.place(F.root, 'niaid-bioart/immunology/t-cell-2', xA + 96, panelY + 78, {
    w: 44,
    tint: '#8D99AE',
    shadow: true,
    F,
    name: 'exhT',
  });
  L.text(F.root, xA + 96, panelY + 49, 'Exhausted CD8^{+} T cell', {
    size: 6.5,
    weight: 'bold',
    anchor: 'middle',
    color: '#475569',
  });

  // M2 immunosuppressive TAM (NIH BioArt PD)
  await A.place(F.root, 'niaid-bioart/immunology/macrophage-2', xA + 196, panelY + 86, {
    w: 50,
    palette,
    shadow: true,
    F,
    name: 'tam',
  });
  L.text(F.root, xA + 196, panelY + 120, 'M2-like TAM', {
    size: 6.3,
    weight: 'bold',
    anchor: 'middle',
    color: '#5B4E7A',
  });

  // Inhibitory cytokine secretion from TAM -> T cell
  L.curveArrow(F.root, [[xA + 168, panelY + 83], [xA + 146, panelY + 78], [xA + 123, panelY + 78]], {
    color: '#9580C4',
    width: 1.0,
    end: 'bar',
    dash: [2.5, 2],
  });
  L.text(F.root, xA + 146, panelY + 71, 'IL-10 / TGF-β', {
    size: 5.7,
    anchor: 'middle',
    color: '#6B5A94',
  });

  // Curved phospholipid bilayer (Tumor cell membrane)
  L.bilayer(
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

  // PD-1 (anchored from T cell membrane) engaging PD-L1 (spanning tumor bilayer)
  await A.place(F.root, 'niaid-bioart/molecular/receptor-2', xA + 96, memY - 19, {
    h: 19,
    tint: '#7A869A',
    rotate: 180,
  });
  await A.place(F.root, 'niaid-bioart/molecular/receptor-2', xA + 96, memY - 1, {
    h: 19,
    tint: '#D96B6B',
  });
  L.badge(F.root, xA + 50, memY - 14, 'PD-1 / PD-L1', {
    size: 5.8,
    fill: '#FDE8E8',
    stroke: '#D96B6B',
    color: '#9B2C2C',
    px: 4.5,
    py: 2,
  });

  // Blocked cytotoxicity signal (clear gap before label)
  L.curveArrow(F.root, [[xA + 114, panelY + 98], [xA + 123, memY - 16]], {
    color: '#C53030',
    width: 1.1,
    end: 'bar',
  });
  L.text(F.root, xA + 152, memY - 15, 'TCR inhibited', {
    size: 5.8,
    anchor: 'middle',
    color: '#9B2C2C',
  });

  // Healthy tumor intracellular organelles (Bioicons + NIH BioArt)
  await A.place(F.root, 'bioicons/intracellular-components/nucleus', xA + 62, panelY + 214, {
    w: 58,
    palette,
    shadow: true,
  });
  L.text(F.root, xA + 62, panelY + 250, 'Intact nucleus', {
    size: 6.0,
    anchor: 'middle',
    color: '#475569',
  });

  await A.place(F.root, 'niaid-bioart/molecular/mitochondria', xA + 144, panelY + 195, {
    w: 54,
    palette,
    rotate: -12,
    shadow: true,
  });
  L.text(F.root, xA + 144, panelY + 217, 'Healthy mitochondria', {
    size: 5.9,
    anchor: 'middle',
    color: '#7C5332',
  });

  await A.place(F.root, 'bioicons/intracellular-components/golgi-2d-1', xA + 206, panelY + 218, {
    w: 44,
    palette,
  });
  L.text(F.root, xA + 206, panelY + 239, 'Golgi', {
    size: 5.8,
    anchor: 'middle',
    color: '#475569',
  });

  L.badge(F.root, xA + 158, panelY + 254, 'ATP maintenance & Tumor survival', {
    size: 6.1,
    fill: '#F7E3DE',
    stroke: '#C9897B',
    color: '#7C2D2D',
    px: 6,
    py: 2.5,
  });

  // ════════════════════════════════════════════════════════════════════════
  // PANEL B: ANTI-PD-1 BLOCKADE (CYTOTOXIC REPROGRAMMING)
  // ════════════════════════════════════════════════════════════════════════

  // Antigen-presenting Dendritic Cell priming T cell (NIH BioArt PD)
  await A.place(F.root, 'niaid-bioart/immunology/dendritic-cell-3', xB + 46, panelY + 62, {
    w: 56,
    palette,
    shadow: true,
  });
  L.text(F.root, xB + 46, panelY + 95, 'cDC1 priming', {
    size: 6.1,
    weight: 'bold',
    anchor: 'middle',
    color: '#9A5B25',
  });

  // Activated CD8+ CTL (vibrant BioRender teal-green)
  await A.place(F.root, 'niaid-bioart/immunology/t-cell-2', xB + 128, panelY + 66, {
    w: 46,
    palette,
    shadow: true,
  });
  L.text(F.root, xB + 128, panelY + 37, 'Activated CD8^{+} CTL', {
    size: 6.6,
    weight: 'bold',
    anchor: 'middle',
    color: '#1D5B4B',
  });

  // Priming arrow DC -> CTL
  L.curveArrow(F.root, [[xB + 74, panelY + 62], [xB + 101, panelY + 64]], {
    color: '#C77B3A',
    width: 1.0,
  });
  L.text(F.root, xB + 88, panelY + 55, 'IL-12', {
    size: 5.7,
    anchor: 'middle',
    color: '#9A5B25',
  });

  // Synergistic NK cell (NIH BioArt PD) + IFN-gamma synergy arrow
  await A.place(F.root, 'niaid-bioart/immunology/natural-killer-cell-2', xB + 206, panelY + 66, {
    w: 50,
    palette,
    shadow: true,
  });
  L.text(F.root, xB + 206, panelY + 96, 'NK cell', {
    size: 6.2,
    weight: 'bold',
    anchor: 'middle',
    color: '#2B6482',
  });
  L.curveArrow(F.root, [[xB + 180, panelY + 66], [xB + 155, panelY + 66]], {
    color: '#4A90A4',
    width: 0.95,
    dash: [2.5, 1.8],
  });
  L.text(F.root, xB + 168, panelY + 59, 'IFN-γ', {
    size: 5.6,
    anchor: 'middle',
    color: '#2B6482',
  });

  // Curved phospholipid bilayer (Target tumor membrane with Perforin pore!)
  L.bilayer(
    F.root,
    [
      [xB + 8, memY + 7],
      [xB + panelW * 0.3, memY],
      [xB + panelW * 0.7, memY],
      [xB + panelW - 8, memY + 7],
    ],
    { half: 5.2, head: '#E3B078', headStroke: '#9A6B3E', tail: '#B88755' }
  );

  // Blocked PD-L1 receptor + Anti-PD-1 Antibody (Fab arms oriented cleanly onto receptor pocket)
  await A.place(F.root, 'niaid-bioart/molecular/receptor-2', xB + 88, memY - 1, {
    h: 18,
    tint: '#D96B6B',
  });
  await A.place(F.root, 'niaid-bioart/molecular/antibody-2', xB + 88, memY - 17.5, {
    w: 22,
    palette,
    rotate: 135,
  });
  L.badge(F.root, xB + 42, memY - 18, 'Anti-PD-1 mAb', {
    size: 5.8,
    fill: '#DCF4EB',
    stroke: '#4B9B7B',
    color: '#1D5B4B',
    px: 4.5,
    py: 2,
  });

  // Perforin pore embedded across bilayer + Granzyme B flux
  drawPerforinPore(L, F.root, xB + 146, memY);
  drawGranules(
    L,
    F.root,
    [
      [xB + 139, panelY + 95, 2.0],
      [xB + 145, panelY + 103, 2.2],
      [xB + 150, panelY + 111, 1.9],
      [xB + 146, memY + 13, 2.1],
      [xB + 143, memY + 21, 1.8],
      [xB + 151, memY + 25, 2.0],
    ],
    '#D96B6B'
  );
  L.curveArrow(F.root, [[xB + 146, panelY + 93], [xB + 146, memY + 34]], {
    color: '#B83B3B',
    width: 1.15,
  });
  L.text(F.root, xB + 186, memY - 14, 'Perforin / GzmB', {
    size: 6.0,
    weight: 'bold',
    anchor: 'middle',
    color: '#9B2C2C',
  });

  // Damaged mitochondria (NIH BioArt PD) + ROS / Caspase cascade
  await A.place(F.root, 'niaid-bioart/molecular/damaged-mitochondria', xB + 74, panelY + 194, {
    w: 56,
    palette,
    rotate: 8,
    shadow: true,
  });
  L.text(F.root, xB + 74, panelY + 218, 'Mitochondrial damage', {
    size: 5.9,
    anchor: 'middle',
    color: '#2B5E7A',
  });

  // Arrow from Granzyme B entry -> Damaged mitochondria & Caspase-3
  L.curveArrow(F.root, [[xB + 136, memY + 35], [xB + 106, panelY + 184]], {
    color: '#334155',
    width: 0.95,
  });

  const casp = L.badge(F.root, xB + 146, panelY + 196, 'Cyt c / Caspase-3', {
    size: 6.0,
    fill: '#E0F2F7',
    stroke: '#4A90A4',
    color: '#1E4E5F',
    px: 5,
    py: 2.5,
  });
  L.curveArrow(F.root, [[xB + 104, panelY + 196], [casp.ports.left[0] - 2, panelY + 196]], {
    color: '#334155',
    width: 0.95,
  });

  // Fragmented DNA (NIH BioArt PD, crisp amber tint)
  await A.place(F.root, 'niaid-bioart/molecular/dna', xB + 210, panelY + 196, {
    h: 46,
    tint: '#C97B3A',
    rotate: 14,
  });
  // Crisp dashed cleavage line across DNA helix
  L.line(F.root, [xB + 198, panelY + 196], [xB + 222, panelY + 192], {
    color: '#C53030',
    width: 1.0,
    dash: [2.2, 1.8],
  });
  L.curveArrow(F.root, [[casp.ports.right[0] + 2, panelY + 196], [xB + 193, panelY + 196]], {
    color: '#334155',
    width: 0.95,
  });
  L.text(F.root, xB + 210, panelY + 228, 'DNA cleavage', {
    size: 5.8,
    anchor: 'middle',
    color: '#475569',
  });

  L.badge(F.root, xB + 122, panelY + 254, 'Tumor cell apoptosis & TME clearance', {
    size: 6.1,
    fill: '#D8EFE7',
    stroke: '#4B9B7B',
    color: '#1D5B4B',
    px: 6,
    py: 2.5,
  });

  // ── FOOTER ATTRIBUTION BAR ──────────────────────────────────────────────
  L.text(
    F.root,
    W / 2,
    H - 6,
    '100% True Vector (SVG / PDF / 600 DPI PNG) · Open Assets: NIH/NIAID BioArt (Public Domain), Bioicons (CC BY), Reactome (CC BY 4.0) · bio-vector-kit',
    {
      size: 5.2,
      anchor: 'middle',
      color: '#64748B',
    }
  );
}
