// Template 4: Biomedical Experimental Workflow / Grant Technical Roadmap
// 4-step horizontal BioRender pipeline: In vivo model -> Primary assay -> Confocal imaging -> Multi-omics sequencing.

import * as A from '/bio-kit/assets.js';

export const figure = {
  name: 'experimental-workflow',
  widthMM: 183,
  heightMM: 76,
  background: '#FFFFFF',
};

export default async function draw(F, L) {
  const palette = 'nsfc';
  const W = F.W;
  const H = F.H;

  L.text(F.root, W / 2, 14, 'Integrated Preclinical Validation & Multi-Omics Discovery Workflow', {
    size: 9.4,
    weight: 'bold',
    anchor: 'middle',
    color: '#1E293B',
  });

  const steps = [
    {
      num: 'Step 1',
      title: 'In Vivo Modeling',
      sub: 'Orthotopic implant &\ncheckpoint dosing',
      fill: '#F4F8FC',
      stroke: '#B9D2E8',
      headerFill: '#DCEAF7',
      titleColor: '#1E4E79',
    },
    {
      num: 'Step 2',
      title: 'Ex Vivo Co-Culture',
      sub: '96-well cytotoxicity &\ncytokine profiling',
      fill: '#F6FAF7',
      stroke: '#B8DEC8',
      headerFill: '#DAF0E3',
      titleColor: '#1C5B3F',
    },
    {
      num: 'Step 3',
      title: 'Spatial Imaging',
      sub: 'Multiplex IF &\nconfocal microscopy',
      fill: '#FAF7FC',
      stroke: '#CFC2E6',
      headerFill: '#E8DFF7',
      titleColor: '#4A3673',
    },
    {
      num: 'Step 4',
      title: 'Multi-Omics NGS',
      sub: 'scRNA-seq & spatial\ntranscriptomics',
      fill: '#FDF8F4',
      stroke: '#E8CCB4',
      headerFill: '#F7E5D6',
      titleColor: '#7C4218',
    },
  ];

  const margin = 10;
  const gap = 14;
  const cardW = (W - margin * 2 - gap * 3) / 4; // ~114 pt
  const cardY = 24;
  const cardH = H - 40; // ~175 pt

  const cards = [];
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    const x = margin + i * (cardW + gap);
    const c = L.panelCard(F.root, x, cardY, cardW, cardH, `**${s.num}**  ${s.title}`, {
      r: 7,
      headerH: 18,
      titleSize: 6.8,
      fill: s.fill,
      stroke: s.stroke,
      headerFill: s.headerFill,
      titleColor: s.titleColor,
    });
    cards.push({ x, c });

    // Subtle footer description inside each card
    L.text(F.root, x + cardW / 2, cardY + cardH - 22, s.sub, {
      size: 6.0,
      anchor: 'middle',
      color: '#475569',
      lineGap: 1.25,
    });

    // Step progression arrow between cards
    if (i > 0) {
      const prevRight = margin + (i - 1) * (cardW + gap) + cardW;
      L.curveArrow(F.root, [[prevRight + 2, cardY + cardH / 2 - 4], [x - 2, cardY + cardH / 2 - 4]], {
        color: '#475569',
        width: 1.3,
        head: 5.5,
      });
    }
  }

  // Step 1 artwork: Lab mouse + syringe
  await A.place(F.root, 'niaid-bioart/organisms/lab-mouse', cards[0].x + cardW * 0.48, cardY + 88, { w: 78, palette, shadow: true });
  await A.place(F.root, 'niaid-bioart/labware/syringe', cards[0].x + cardW * 0.68, cardY + 46, { w: 42, palette, rotate: 18 });

  // Step 2 artwork: 96-well plate + pipette
  await A.place(F.root, 'niaid-bioart/labware/96-well-plate', cards[1].x + cardW * 0.48, cardY + 90, { w: 76, palette, shadow: true });
  await A.place(F.root, 'niaid-bioart/labware/pipette', cards[1].x + cardW * 0.72, cardY + 50, { h: 42, palette, rotate: -18 });

  // Step 3 artwork: Confocal microscope
  await A.place(F.root, 'niaid-bioart/labware/confocal-microscope', cards[2].x + cardW * 0.50, cardY + 76, { h: 80, palette, shadow: true });

  // Step 4 artwork: Next-Gen Sequencer
  await A.place(F.root, 'niaid-bioart/general/next-gen-sequencer', cards[3].x + cardW * 0.50, cardY + 76, { w: 76, palette, shadow: true });

  // Footer
  L.text(
    F.root,
    W / 2,
    H - 5.5,
    '100% True Vector · Open Assets: NIH/NIAID BioArt Source (Public Domain) · bio-vector-kit',
    { size: 5.2, anchor: 'middle', color: '#64748B' }
  );
}
