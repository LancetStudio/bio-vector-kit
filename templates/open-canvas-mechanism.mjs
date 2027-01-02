// Template 5: BioRender-Style Open-Canvas 3-Stage Mechanism & Therapy Schematic
// Pure-white open-canvas 3-column layout illustrating the classic textbook Tumor–Bone
// Microenvironment Vicious Cycle and Targeted + Checkpoint Combination Blockade.
// Powered by the bundled offline `lancet-core/*` BioRender-style pure-vector library
// (0 embedded bitmaps, 0 filters -> 100% editable pure-vector SVG & PDF).

import * as A from '/bio-kit/assets.js';

export const figure = {
  name: 'open-canvas-mechanism',
  widthMM: 224,
  heightMM: 126,
  background: '#FFFFFF',
};

export default async function draw(F, L) {
  const palette = 'biorender';
  const layout = L.openCanvas(F, {
    title: 'Tumor–Bone Microenvironment Vicious Cycle & Combination Immunotherapy',
    titleStyle: 'capsule',
    titleHeight: 20,
    titleGap: 8,
    headerH: 20,
    footerH: 22,
    padX: 11,
    padTop: 8,
    padBottom: 8,
    colGap: 14,
    columns: [
      {
        title: '1. Tumor–Bone Colonization & Priming',
        fill: '#EAF3FB',
        stroke: '#B5CFE8',
        titleColor: '#1E4A75',
        footer: 'Paracrine priming & tumor–osteoblast coupling',
        footerFill: '#F4F9FD',
        footerStroke: '#C6DBEE',
        footerColor: '#2B567D',
      },
      {
        title: '2. Microenvironment Remodeling & Evasion',
        fill: '#FAECF0',
        stroke: '#E4BDC8',
        titleColor: '#843046',
        footer: 'Osteolytic vicious cycle & PD-1/PD-L1 exhaustion',
        footerFill: '#FDF5F7',
        footerStroke: '#ECCBD4',
        footerColor: '#843046',
      },
      {
        title: '3. Targeted & Checkpoint Combination Therapy',
        fill: '#E8F6EF',
        stroke: '#B1DCC6',
        titleColor: '#1C5D45',
        footer: 'Bone barrier protection & restored CTL killing',
        footerFill: '#F2FAF6',
        footerStroke: '#C1E4D3',
        footerColor: '#1C5D45',
      },
    ],
  });

  const c1 = layout.cols[0].content;
  const c2 = layout.cols[1].content;
  const c3 = layout.cols[2].content;

  // ══════════════════════════════════════════════════════════════════════════
  // COLUMN 1: TUMOR–BONE COLONIZATION & PARACRINE PRIMING
  // ══════════════════════════════════════════════════════════════════════════

  // Left trabecular bone wall (curved bone matrix slice)
  await A.place(F.root, 'lancet-core/tissue/bone-trabecula-vertical', c1.x + 25, c1.y + 132, {
    w: 52,
    h: 196,
    palette,
  });

  // 6 cuboidal osteoblasts tightly hugging the curved bone trabecula surface
  const obSpecs = [
    { x: c1.x + 51, y: c1.y + 52, rot: -11 },
    { x: c1.x + 56, y: c1.y + 77, rot: -6 },
    { x: c1.x + 58, y: c1.y + 102, rot: -1 },
    { x: c1.x + 57, y: c1.y + 127, rot: 2 },
    { x: c1.x + 53, y: c1.y + 152, rot: 6 },
    { x: c1.x + 47, y: c1.y + 177, rot: 11 },
  ];
  for (const ob of obSpecs) {
    await A.place(F.root, 'lancet-core/cells/osteoblast', ob.x, ob.y, {
      w: 23,
      rotate: ob.rot,
      palette,
    });
  }

  L.text(F.root, c1.x + 26, c1.y + 18, 'Trabecular bone', {
    size: 5.9,
    weight: 'bold',
    anchor: 'middle',
    color: '#7A6443',
  });
  L.text(F.root, c1.x + 76, c1.y + 30, 'Osteoblast lining', {
    size: 5.9,
    weight: 'bold',
    anchor: 'middle',
    color: '#345A7C',
  });

  // Compact rose-pink breast cancer cell cluster beside the osteoblast lining
  await A.place(F.root, 'lancet-core/cells/cancer-cluster', c1.x + 120, c1.y + 104, {
    w: 65,
    palette,
    shadow: true,
  });
  L.text(F.root, c1.x + 122, c1.y + 60, 'Tumor cell cluster', {
    size: 6.2,
    weight: 'bold',
    anchor: 'middle',
    color: '#8E364A',
  });

  // Cx43 gap junction seamlessly bridging osteoblast #2 and the tumor cell cluster
  await A.place(F.root, 'lancet-core/molecules/gap-junction-cx43', c1.x + 81, c1.y + 100, {
    w: 28,
    palette,
  });
  L.callout(F.root, [c1.x + 81, c1.y + 89], [c1.x + 92, c1.y + 44], 'Cx43 gap junction', {
    size: 5.6,
    weight: 'bold',
    color: '#8F6522',
    anchor: 'start',
    elbow: 'vertical',
  });

  // 20S proteasome nestled on the foreground tumor cell + crisp callout (generous right margin)
  await A.place(F.root, 'lancet-core/molecules/proteasome-20s', c1.x + 132, c1.y + 104, {
    h: 22,
    palette,
  });
  L.callout(F.root, [c1.x + 141, c1.y + 100], [c1.x + 151, c1.y + 82], 'Intracellular\n20S proteasome', {
    size: 5.1,
    weight: 'bold',
    color: '#493975',
    anchor: 'start',
    elbow: 'horizontal',
  });

  // Paracrine osteoblast secretion of RANKL / IL-6 driving osteoclast activation (no hemichannel!)
  L.peptideStream(
    F.root,
    [
      [c1.x + 68, c1.y + 157],
      [c1.x + 92, c1.y + 167],
      [c1.x + 116, c1.y + 175],
    ],
    {
      material: 'gold',
      species: [
        { material: 'gold', shape: 'diamond' },
        { material: 'gold', shape: 'sphere' },
      ],
      plume: true,
      count: 6,
      r: 1.7,
      jitter: 2.1,
      arrow: true,
      head: 3.8,
      seed: 33,
    }
  );
  L.text(F.root, c1.x + 93, c1.y + 188, 'RANKL / IL-6', {
    size: 5.6,
    weight: 'bold',
    anchor: 'middle',
    color: '#8F6522',
  });
  L.text(F.root, c1.x + 93, c1.y + 197, 'Paracrine osteoclast priming', {
    size: 5.1,
    italic: true,
    anchor: 'middle',
    color: '#7A5A3A',
  });

  // Paracrine PTHrP peptide stream from tumor cluster toward osteoblasts
  L.peptideStream(
    F.root,
    [
      [c1.x + 112, c1.y + 136],
      [c1.x + 94, c1.y + 141],
      [c1.x + 73, c1.y + 133],
    ],
    {
      material: 'coral',
      shape: 'capsule',
      plume: true,
      count: 5,
      r: 1.65,
      jitter: 1.6,
      arrow: true,
      head: 3.7,
      seed: 51,
    }
  );
  L.text(F.root, c1.x + 109, c1.y + 150.5, 'PTHrP', {
    size: 5.5,
    italic: true,
    anchor: 'middle',
    color: '#8E412B',
  });

  // Recruited CD8+ T cell infiltrating the bone marrow niche
  await A.place(F.root, 'lancet-core/cells/t-cell', c1.x + 151, c1.y + 206, {
    w: 42,
    palette,
    shadow: true,
  });
  L.curveArrow(F.root, [[c1.x + 189, c1.y + 221], [c1.x + 173, c1.y + 214]], {
    color: '#38785B',
    width: 1.0,
    dash: [3, 2],
  });
  L.text(F.root, c1.x + 151, c1.y + 237, 'Recruited CD8^{+} T cell', {
    size: 5.8,
    weight: 'bold',
    anchor: 'middle',
    color: '#2B6249',
  });

  // ══════════════════════════════════════════════════════════════════════════
  // COLUMN 2: MICROENVIRONMENT REMODELING & IMMUNE EVASION
  // ══════════════════════════════════════════════════════════════════════════

  // Upper immune synapse: place transmembrane complexes FIRST so stalks embed 3-5 pt INTO both cell membranes!
  // Zero-gap horizontal pMHC-I (left, tumor) <-> TCR (right, T cell): rotate +90
  await A.place(F.root, 'lancet-core/molecules/pmhc-tcr-complex', c2.x + 94, c2.y + 56, {
    h: 72,
    rotate: 90,
    palette,
  });
  // Zero-gap horizontal PD-L1 (left, tumor) <-> PD-1 (right, exhausted T cell): rotate +90
  await A.place(F.root, 'lancet-core/molecules/pd1-pdl1-checkpoint', c2.x + 94, c2.y + 82, {
    h: 70,
    rotate: 90,
    palette,
  });

  await A.place(F.root, 'lancet-core/cells/cancer-cell-single', c2.x + 48.5, c2.y + 68, {
    w: 58,
    palette,
    shadow: true,
  });
  L.text(F.root, c2.x + 46, c2.y + 30, 'Tumor cell', {
    size: 6.1,
    weight: 'bold',
    anchor: 'middle',
    color: '#8E364A',
  });

  await A.place(F.root, 'lancet-core/cells/exhausted-t-cell', c2.x + 140, c2.y + 68, {
    w: 46,
    palette,
    shadow: true,
  });
  L.text(F.root, c2.x + 140, c2.y + 30, 'Exhausted CD8^{+} T cell', {
    size: 6.0,
    weight: 'bold',
    anchor: 'middle',
    color: '#3A5872',
  });

  L.text(F.root, c2.x + 95, c2.y + 38, 'pMHC-I / TCR', {
    size: 5.6,
    weight: 'bold',
    anchor: 'middle',
    color: '#2B567D',
  });
  L.text(F.root, c2.x + 95, c2.y + 98, 'PD-L1 / PD-1', {
    size: 5.6,
    weight: 'bold',
    anchor: 'middle',
    color: '#843046',
  });

  // Inhibitory T-bar beneath exhausted T cell
  L.curveArrow(F.root, [[c2.x + 140, c2.y + 94], [c2.x + 140, c2.y + 112]], {
    color: '#C94A4A',
    width: 1.05,
    end: 'bar',
  });
  L.text(F.root, c2.x + 140, c2.y + 123, 'CTL inhibited', {
    size: 5.7,
    weight: 'bold',
    anchor: 'middle',
    color: '#9B2C2C',
  });

  // Lower-left: Shallow trabecular bone bed + Activated Osteoclast + stressed osteoblast target
  L.boneTrabecula(
    F.root,
    [
      [c2.x + 4, c2.y + 215],
      [c2.x + 46, c2.y + 220],
      [c2.x + 94, c2.y + 214],
    ],
    { side: 'bottom', edgeY: c2.y + 242, depth: 25, lacunae: 4, seed: 62 }
  );

  // Small stressed osteoblast sitting on the right flank of the bone bed (zoom source)
  await A.place(F.root, 'lancet-core/cells/osteoblast', c2.x + 81, c2.y + 209, {
    w: 17,
    rotate: -6,
    palette,
    opacity: 0.9,
  });

  // Multinucleated resorbing osteoclast seated flush onto the bone resorption pit
  await A.place(F.root, 'lancet-core/cells/osteoclast', c2.x + 42, c2.y + 203.5, {
    w: 50,
    palette,
    shadow: true,
  });
  L.text(F.root, c2.x + 50, c2.y + 174, 'Activated osteoclast', {
    size: 5.8,
    weight: 'bold',
    anchor: 'middle',
    color: '#843E24',
  });
  L.text(F.root, c2.x + 47, c2.y + 233, 'Bone resorption', {
    size: 5.6,
    anchor: 'middle',
    color: '#7A6443',
  });

  // Vicious-cycle matrix TGF-β / Ca2+ release stream curving up to the tumor cell
  L.peptideStream(
    F.root,
    [
      [c2.x + 18, c2.y + 207],
      [c2.x + 10, c2.y + 152],
      [c2.x + 25, c2.y + 98],
    ],
    {
      material: 'gold',
      species: [
        { material: 'gold', shape: 'sphere' },
        { color: '#6AAED6', stroke: '#2F6587', shape: 'hex', scale: 0.78 },
      ],
      plume: true,
      count: 7,
      r: 1.85,
      jitter: 1.9,
      arrow: true,
      head: 3.9,
      seed: 77,
    }
  );
  L.text(F.root, c2.x + 42, c2.y + 132, 'TGF-β / Ca^{2+}', {
    size: 5.7,
    weight: 'bold',
    anchor: 'middle',
    color: '#8F6522',
  });

  // Lower-right: Circular Magnifier Zoom Inset focusing on stressed/apoptotic osteoblast
  const zoom2 = L.zoomCircle(F.root, [c2.x + 81, c2.y + 209, 9.5], [c2.x + 148, c2.y + 186], 41, {
    fill: '#FAFDFE',
    stroke: '#4B7294',
    width: 1.15,
    dash: '2.5 2',
  });
  // Place receptor before cell so intracellular tails dock seamlessly behind membrane
  await A.place(zoom2.inner, 'lancet-core/molecules/cytokine-receptor', c2.x + 136, c2.y + 179, {
    h: 18,
    rotate: -46,
    palette,
  });
  await A.place(zoom2.inner, 'lancet-core/cells/apoptotic-cell', c2.x + 154, c2.y + 193, {
    w: 42,
    palette,
  });
  L.peptideStream(
    zoom2.inner,
    [
      [c2.x + 119, c2.y + 167],
      [c2.x + 129, c2.y + 174],
    ],
    {
      material: 'coral',
      species: [
        { material: 'coral', shape: 'capsule' },
        { material: 'gold', shape: 'sphere' },
      ],
      count: 4,
      r: 1.4,
      jitter: 1.0,
      arrow: true,
      head: 3.4,
      seed: 84,
    }
  );
  L.text(zoom2.inner, c2.x + 150, c2.y + 157, 'IFN-γ / TGF-β', {
    size: 5.2,
    weight: 'bold',
    anchor: 'middle',
    color: '#8E412B',
  });
  L.text(F.root, c2.x + 146, c2.y + 237, 'Stressed / apoptotic osteoblast', {
    size: 5.6,
    weight: 'bold',
    anchor: 'middle',
    color: '#4B6B86',
  });

  // ══════════════════════════════════════════════════════════════════════════
  // COLUMN 3: TARGETED + CHECKPOINT COMBINATION THERAPY
  // ══════════════════════════════════════════════════════════════════════════

  // Top therapeutic triad: Anti-RANKL mAb -| RANKL-RANK / Osteolysis halted + Anti-PD-1 mAb -> Activated CTL / lysis
  await A.place(F.root, 'lancet-core/molecules/antibody-purple', c3.x + 33, c3.y + 35, {
    w: 27,
    rotate: 120,
    palette,
  });
  L.text(F.root, c3.x + 33, c3.y + 11, 'Anti-RANKL mAb', {
    size: 5.7,
    weight: 'bold',
    anchor: 'middle',
    color: '#4A3678',
  });

  // Anti-RANKL mAb inhibition T-bar pointing directly to RANKL-RANK / osteolysis node (never Cx43!)
  L.curveArrow(F.root, [[c3.x + 48, c3.y + 35], [c3.x + 71, c3.y + 35]], {
    color: '#5D4B8C',
    width: 1.05,
    end: 'bar',
  });

  // RANKL-RANK blockade node + crisp prohibition badge + Osteolysis halted
  const ranklNode = L.badge(F.root, c3.x + 100, c3.y + 35, 'RANKL–RANK', {
    size: 5.5,
    fill: '#FDECE4',
    stroke: '#C97B4B',
    color: '#7C3A18',
    px: 5.5,
    py: 3.0,
  });
  L.prohibitionBadge(F.root, ranklNode.ports.right[0] + 1.5, ranklNode.ports.top[1] - 1.5, 5.2);
  L.text(F.root, c3.x + 100, c3.y + 11, 'RANKL blockade', {
    size: 5.6,
    weight: 'bold',
    anchor: 'middle',
    color: '#9B2C2C',
  });
  L.text(F.root, c3.x + 100, c3.y + 53, 'Osteolysis halted', {
    size: 5.4,
    weight: 'bold',
    anchor: 'middle',
    color: '#9B2C2C',
  });

  await A.place(F.root, 'lancet-core/molecules/antibody-igg', c3.x + 163, c3.y + 34, {
    w: 27,
    rotate: 185,
    palette,
  });
  L.text(F.root, c3.x + 163, c3.y + 11, 'Anti-PD-1 mAb', {
    size: 5.7,
    weight: 'bold',
    anchor: 'middle',
    color: '#1C5D45',
  });

  // Anti-PD-1 mAb pathway arrow routing cleanly down right flank directly to restored CTL / tumor lysis zone
  L.curveArrow(
    F.root,
    [
      [c3.x + 167, c3.y + 51],
      [c3.x + 185, c3.y + 112],
      [c3.x + 164, c3.y + 168],
    ],
    {
      color: '#2F6E6A',
      width: 1.0,
      dash: [3.2, 2.2],
      head: 4.4,
    }
  );

  // Middle zone: Protected Trabecular Long Bone + Intact Osteoblast Lining Barrier (using real lancet-core osteoblast!)
  await A.place(F.root, 'lancet-core/tissue/bone-shaft', c3.cx, c3.y + 120, {
    w: 146,
    palette,
    shadow: true,
  });
  const barrierObs = [
    { dx: -40, y: c3.y + 96.5, rot: -94 },
    { dx: -20, y: c3.y + 97.5, rot: -91 },
    { dx: 0, y: c3.y + 98.0, rot: -90 },
    { dx: 20, y: c3.y + 97.5, rot: -89 },
    { dx: 40, y: c3.y + 96.5, rot: -86 },
  ];
  for (const ob of barrierObs) {
    await A.place(F.root, 'lancet-core/cells/osteoblast', c3.cx + ob.dx, ob.y, {
      w: 20.5,
      rotate: ob.rot,
      palette,
    });
  }
  L.text(F.root, c3.cx, c3.y + 77, 'Protected osteoblast barrier', {
    size: 5.8,
    weight: 'bold',
    anchor: 'middle',
    color: '#345A7C',
  });
  L.text(F.root, c3.cx, c3.y + 148, 'Intact cortical & trabecular bone', {
    size: 5.6,
    anchor: 'middle',
    color: '#7A6443',
  });

  // Bottom zone: place transmembrane pMHC-I/TCR & PD-1 receptor FIRST so stalks embed cleanly into both cells!
  // Zero-gap horizontal TCR (left, CTL) <-> pMHC-I (right, lysing tumor): rotate -90
  await A.place(F.root, 'lancet-core/molecules/pmhc-tcr-complex', c3.x + 94, c3.y + 193, {
    h: 70,
    rotate: -90,
    palette,
  });
  // Purple PD-1 receptor anchored cleanly into upper-left CTL membrane
  const pd1Rec = L.cytokineReceptor(F.root, c3.x + 35, c3.y + 183, -132, {
    material: 'purple',
    scale: 0.62,
  });
  // Anti-PD-1 mAb with Fab arms clasping directly onto PD-1 on the T-cell side
  await A.place(F.root, 'lancet-core/molecules/antibody-igg', pd1Rec.ports.tip[0] - 6.5, pd1Rec.ports.tip[1] - 5.5, {
    w: 22,
    rotate: 136,
    palette,
  });

  await A.place(F.root, 'lancet-core/cells/t-cell', c3.x + 47, c3.y + 198, {
    w: 44,
    palette,
    shadow: true,
  });
  await A.place(F.root, 'lancet-core/cells/lysing-cancer-cell', c3.x + 136, c3.y + 195, {
    w: 56,
    palette,
    shadow: true,
  });

  // Cytotoxic Perforin / Granzyme B dual-species stream from CTL into lysing tumor cell
  L.peptideStream(
    F.root,
    [
      [c3.x + 68, c3.y + 208],
      [c3.x + 93, c3.y + 214],
      [c3.x + 117, c3.y + 208],
    ],
    {
      material: 'coral',
      species: [
        { color: '#DC5353', stroke: '#8F2420', shape: 'sphere' },
        { color: '#3E9AB0', stroke: '#1E5466', shape: 'diamond' },
      ],
      plume: '#DC5353',
      count: 6,
      r: 1.75,
      jitter: 1.8,
      arrow: true,
      arrowColor: '#B83B3B',
      head: 3.8,
      seed: 99,
    }
  );

  L.text(F.root, c3.x + 93, c3.y + 173, 'TCR engaged', {
    size: 5.5,
    weight: 'bold',
    anchor: 'middle',
    color: '#1C5D45',
  });
  L.text(F.root, c3.x + 93, c3.y + 227, 'Perforin / GzmB', {
    size: 5.5,
    weight: 'bold',
    anchor: 'middle',
    color: '#9B2C2C',
  });
  L.text(F.root, c3.x + 47, c3.y + 234, 'Activated CD8^{+} CTL', {
    size: 5.8,
    weight: 'bold',
    anchor: 'middle',
    color: '#1C5D45',
  });
  L.text(F.root, c3.x + 141, c3.y + 237, 'Tumor cell lysis', {
    size: 5.9,
    weight: 'bold',
    anchor: 'middle',
    color: '#8E364A',
  });
}
