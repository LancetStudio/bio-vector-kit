---
name: biorender-vector-composer
description: >
  Compose BioRender-grade, zero-AI-artifact, true-vector scientific mechanism figures,
  graphical abstracts, and cellular pathways using the 300 unified BioRender-style
  `lancet-core/*` pure-vector flagship SVGs (49 bundled offline + 251 auto-cached flagship
  pack across 13 scientific disciplines; Apache-2.0, 0 bitmaps/filters, locked as the
  default search scope), with 9,078 external open-source medical illustrator SVGs
  (Bioicons, DBCLS TogoTV, Reactome, NIH/NIAID BioArt) available via explicit
  `includeExternal: true` fallback for niche long-tail items, plus procedural bio-layout
  primitives (`L.openCanvas`, `L.bilayer`, `L.peptideStream`, `L.zoomCircle`,
  `L.prohibitionBadge`, `L.callout`) via the bio-vector-kit MCP server or biofig CLI.
  Use whenever the user requests BioRender-style diagrams, SCI graphical abstracts, NSFC
  grant schematics, or editable SVG/PDF/AI biology figures.
compatibility: Requires Node.js >= 22 and Chrome, Chromium, or Edge installed locally.
metadata:
  author: Lancet Studio
  version: "0.5.0"
  repository: https://github.com/LancetStudio/bio-vector-kit
---

# BioRender-Grade True-Vector Scientific Figure Composer (`biorender-vector-composer`)

Use this skill whenever the user asks for a **BioRender-style scientific mechanism diagram, graphical abstract, cellular pathway, organ/microenvironment schematic, or NSFC/journal schematic** with **zero AI bitmap artifacts** (crisp editable vector paths, live text, publication-ready typography, exact biological topology, 0 embedded raster bitmaps in PDF).

## Core Principle: 300 Unified `lancet-core/*` Flagship Library (Default Search Lock) + Procedural Bio-Layout Primitives

BioRender achieves unmistakable publication polish through visual consistency across every cell, receptor, organelle, organ, instrument, and layout element:
1. **Default Search Scope — 300 Unified `lancet-core/*` Pure-Vector Flagship Assets (`A.place`)**:
   - Unified BioRender 2.5D hand-illustrated style (`Apache-2.0`, 0 bitmaps, 0 SVG `<filter>`, guaranteed 0-bitmap PDFs).
   - **49 bundled offline** in `core-assets/` (instant zero-network load, covering all 5 built-in templates) + **251 flagship pack** (free GitHub Release `lancet-core-300.tar.gz`, automatically lazy-cached into `~/.bio-vector-kit/assets/lancet-core/` via pure-Node safe tar.gz extraction on first use).
   - **Default Search Lock**: `bio_search_assets`, `/api/search`, and `biofig search` default to `includeExternal: false` (`searchScope: "lancet-core"`), returning ONLY the 300 unified BioRender-style pure vectors so mixed-style clutter never creeps into your figure.
   - Covers **13 scientific disciplines**:
     - **Cells (32)**: cancer cluster, single/lysing/apoptotic cancer cells, ferroptosis, pyroptosis, necrosis, senescence, mitosis, autophagy, MSC/HSC/CSC/CTC, osteoblast, osteoclast, osteocyte, chondrocyte, cardiomyocyte, smooth muscle, hepatocyte, adipocyte, RBC, platelet, megakaryocyte, fibroblast, endothelial, pericyte, columnar/squamous/cuboidal epithelia, plant cell.
     - **Immunology (26)**: CD8+ T, exhausted T, CD4+ helper T, Treg, CAR-T, memory T, γδ T, TIL, B cell, activated B, plasma cell, NK, ILC, macrophage, M1/M2 TAM, phagocytosing macrophage, monocyte, cDC1, FDC, Langerhans, neutrophil, eosinophil, basophil, mast cell, MDSC.
     - **Molecules & Receptors (67)**: IgG (teal/purple), IgM, bispecific antibody, ADC, Fab/nanobody, pMHC-I/TCR, MHC-II/TCR/CD4, PD-1/PD-L1, CTLA-4/CD80, CD80/CD28, CAR, TLR, FcγR, GPCR, RTK dimer, cytokine receptor, integrin, Cx43 gap junction, hemichannel, open/closed ion channels, ABC transporter, NLRP3 inflammasome, cGAS-STING, perforin/MAC/granzyme, 20S proteasome, E3 ligase, ubiquitin chain, ATP synthase, CRISPR-Cas9, DNA double helix, DSB, DNA methylation, plasmid, mRNA, tRNA, siRNA, circRNA, lncRNA, nucleosome, histone acetylation, chromosome, spliceosome, TF-DNA, kinase, enzyme-substrate/inhibitor, glucose, fatty acid, ROS, Fe ion, LNP, liposome, micelle, gold NP, hydrogel, AAV, lentivirus, exosome, drug capsule, small molecule.
     - **Organelles (14)**: cutaway nucleus, healthy/damaged mitochondria, rough ER, Golgi, lysosome/autophagosome, 80S ribosome, peroxisome, centrosome, early endosome, MVB, lipid droplet, microtubule, actin filament.
     - **Anatomy & Tissues (49)**: heart (whole/cutaway), coronary stent, artery plaque, blood vessel, capillary bed, lungs, alveoli, liver, gallbladder, stomach, GI tract, intestine/colon, intestinal villi, pancreas, islet, kidney, nephron/glomerulus, bladder, spleen, lymph node, thymus, thyroid, adrenal, prostate, breast/mammary, uterus/ovaries, placenta, skin layers, femur, trabecular bone, bone marrow cavity, bone resorption pit, osteoblast matrix, knee joint, inflamed synovial joint, spine, cartilage, skeletal muscle, tendon, ECM collagen, eye, cochlea, tooth, nasal airway, solid tumor, hypoxic core, metastatic colony.
     - **Labware & Instruments (34)**: syringe, micropipette, multichannel pipette, 96-well/6-well plates, Petri dish, T75 flask, Erlenmeyer flask, beaker, Eppendorf/Falcon/cryovial tubes, Transwell, cell strainer, dialysis cassette, histology slide, Western blot gel, gel electrophoresis tank, vortex mixer, surgical tools, benchtop centrifuge, PCR thermocycler, fluorescence microscope, TEM electron microscope, flow cytometer (FACS), LC-MS mass spectrometer, NGS sequencer, plate reader, CO2 incubator, biosafety cabinet, HPLC column, bioreactor, liquid nitrogen dewar, vaccine vial.
     - **Clinical & Medical (16)**: human silhouette, torso with organs, male/female patients, patient cohort, EDTA blood draw tube, IV infusion bag, tissue biopsy core, liquid biopsy blood drop, radiotherapy beam, MRI/CT scanner, PET-CT hotspot, pill bottle, tablet blister, inhaler, dissolving microneedle patch.
     - **Neuroscience (12)**: pyramidal neuron, astrocyte, resting/activated microglia, oligodendrocyte, Schwann cell, chemical synapse, brain (lateral/sagittal/coronal), spinal cord, blood-brain barrier (BBB).
     - **Microbiology (13)**: coronavirus, T4 bacteriophage, influenza, HIV, adenovirus, E. coli, Staphylococcus, Streptococcus, spirochete, gut microbiota, microbial biofilm, budding yeast, Plasmodium parasite.
     - **Models & Organoids (12)**: lab mouse, C57BL/6 black mouse, nude mouse, mouse xenograft, tail-vein IV injection, lab rat, zebrafish, Drosophila, C. elegans, 3D organoid, 3D tumor spheroid, organ-on-a-chip.
     - **Biological Processes (10)**: endocytosis, exocytosis, 3D bilayer patch, nuclear pore mRNA export, migrating cell, EMT, leukocyte extravasation, angiogenesis sprout, fibrin blood clot, NETosis.
     - **Omics & Bioinformatics (10)**: UMAP cluster, expression heatmap, spatial transcriptomics, volcano plot, single-cell droplet (10x), AI neural network, aligned DNA reads, Kaplan-Meier survival curve, boxplot, FACS sorting stream.
     - **Plants (5)**: Arabidopsis, rice/wheat cereal stalk, leaf cross-section, cutaway chloroplast, root system.
   - **Native Palette & Clean Strokes**: When `palette: 'biorender'` is passed (without `tint`/`strokeColor`), `lancet-core/*` retains its exact native BioRender color grading with zero HSL shift. Do NOT force `strokeMode: 'normalize'` on `lancet-core/*` (they are already fine-tuned vector paths) and prefer `shadow: false` on pure-white open canvases.
2. **Opt-In Fallback — 9,078 External Open-Access SVGs (Long-Tail Extension Only)**:
   - Only when a niche organism, specialized chemical apparatus, or rare organ is absent from the 300 `lancet-core/*` flagship assets, pass `includeExternal: true` (or an explicit external `source` such as `"niaid-bioart"`) to `bio_search_assets(..., { includeExternal: true, style: 'biorender' })`.
   - Pick style-compatible items (`styleHint: 'clean-vector'`) and place external icons with `strokeMode: 'normalize'`, `tintBlackStrokes: true`, and `palette: 'biorender' | 'nature' | 'cell' | 'nsfc'` so they harmonize seamlessly.
   - Avoid mixing untinted `togotv` (borderless pseudo-3D) with outlined vectors on the same canvas.
3. **Bio-Layout, Membranes & Dynamic Connectors (`L.*`)**:
   - **Open-canvas & cards**: `L.openCanvas(F, spec)` (BioRender's signature pure-white 2/3/4-column narrative with pastel header/footer pills and dashed dividers), `L.panelCard`, `L.zoomCircle`, `L.badge`, `L.legend`, `L.callout`, `L.prohibitionBadge`.
   - **Membranes & signaling**: `L.bilayer` (curved phospholipid bilayer with `.pointAt(t)` / `.normalAt(t)`), `L.peptideStream` (curved particle/cytokine flux), `L.curveArrow`, `L.channel`, `L.mrna`, `L.geneTrack`, `L.ptmTag`, `L.cytokines`, `L.boneTrabecula`, `L.adhesionPair` (e.g. separated/blocked PD-1 & PD-L1 clefts).

## Mandatory 5-Step Workflow

### Step 1 — Pick a Verified Template Skeleton
- Call `bio_list_templates` (and `bio_get_template`) to adapt one of the 5 pure-vector `lancet-core`-powered templates:
  - `open-canvas-mechanism` (pure-white 3-stage open-canvas mechanism & therapy — preferred for multi-stage biological stories!)
  - `two-panel-comparison` (side-by-side untreated vs. treatment TME comparison)
  - `intracellular-signaling` (extracellular → GPCR/membrane → cytoplasm → nucleus → Rough ER/Golgi)
  - `organ-to-microenvironment` (mouse & organ → circular magnifier zoom → cellular niche)
  - `experimental-workflow` (4-step preclinical/multi-omics horizontal roadmap)

### Step 2 — Search the 300 Unified `lancet-core/*` Library First (Default Locked)
- Call `bio_search_assets` with Chinese or English queries (`"T cell"`, `"巨噬细胞"`, `"神经元"`, `"CRISPR"`, `"大脑"`, `"心脏"`, `"流式"`, `"类器官"`, `"移液枪"`, `"铁死亡"`, `"斑马鱼"`, `"水稻"`).
- By default (`includeExternal: false`), every returned result is guaranteed to belong to the 300 unified BioRender-style `lancet-core/*` library (`searchScope: "lancet-core"`, `styleHint: "biorender-core"`).
- Only if a needed niche item is missing from the 300 flagship assets (`returned === 0`), re-query with `includeExternal: true` (or explicit `source`) and call `bio_preview_assets` to verify orientation and silhouette before placing external SVGs.

### Step 3 — Compose with Zero-Gap Membrane Docking & Proper Z-Order
- **Zero-Gap Transmembrane Docking Tip**: Place transmembrane complexes (`pmhc-tcr-complex`, `pd1-pdl1-checkpoint`, `cytokine-receptor`) **BEFORE** the cell SVGs in DOM order so their cytoplasmic stems tuck cleanly behind both cell membranes — guaranteeing **0 px white gap** AND **0 px nucleus poke-through**!
- **Orientation Checklist**:
  - `pmhc-tcr-complex`: default vertical has teal **TCR** on TOP and purple **pMHC-I** on BOTTOM (`rotate: 90` puts pMHC-I left / TCR right; `rotate: -90` puts TCR left / pMHC-I right).
  - `pd1-pdl1-checkpoint`: default vertical has purple **PD-1** on TOP and coral **PD-L1** on BOTTOM (`rotate: 0` docks PD-1 to upper T cell & PD-L1 to lower bilayer; `rotate: 90` puts PD-L1 left / PD-1 right).
  - `antibody-igg` / `antibody-purple`: default upright Y has **Fab arms** pointing UP (`-90°`) and **Fc stem** pointing DOWN (`+90°`); always orient the Fab arms directly toward the target antigen (e.g. PD-1 on the T-cell side, NOT PD-L1 on the tumor side!).

```js
import * as A from '/bio-kit/assets.js';

export const figure = { name: 'mechanism_fig', widthMM: 224, heightMM: 126 };

export default async function draw(F, L) {
  const palette = 'biorender';
  const layout = L.openCanvas(F, {
    title: 'Tumor–Bone Microenvironment Vicious Cycle & Combination Immunotherapy',
    columns: [
      { title: '1. Colonization & Priming', footer: 'Paracrine tumor–osteoblast coupling' },
      { title: '2. Remodeling & Evasion', footer: 'Osteolysis & PD-1/PD-L1 exhaustion' },
      { title: '3. Combination Therapy', footer: 'Bone protection & restored CTL killing' },
    ],
  });

  const c2 = layout.cols[1].content;
  // Place receptors BEFORE cells so transmembrane stems dock cleanly into both membranes!
  await A.place(F.root, 'lancet-core/molecules/pmhc-tcr-complex', c2.x + 96, c2.y + 56, { h: 64, rotate: 90, palette });
  await A.place(F.root, 'lancet-core/molecules/pd1-pdl1-checkpoint', c2.x + 96, c2.y + 82, { h: 64, rotate: 90, palette });
  await A.place(F.root, 'lancet-core/cells/cancer-cell-single', c2.x + 44, c2.y + 68, { w: 58, palette });
  await A.place(F.root, 'lancet-core/cells/exhausted-t-cell', c2.x + 146, c2.y + 68, { w: 46, palette });
}
```

### Step 4 — Render, Verify Pure-Vector QA, and Pixel-Inspect Every Detail
- Call `bio_render_figure` (`dpi: 600`).
- Verify ALL automated QA gates pass:
  - `qa.passed === true` (0 text overlaps, 0 clipped labels, all text ≥ 5 pt).
  - `qa.vectorPassed === true` and `qa.embeddedRasters === 0` (0 `<image>`, 0 `<filter>`, 0 `mix-blend-mode` -> guaranteed 0 embedded bitmaps in PDF!).
  - `qa.textBoxCollisions.length === 0` (no label straddles a membrane, zoom rim, bone surface, or column divider).
  - `qa.visualWarnings.length === 0`.
- **Mandatory Art-Director Visual Audit**: inspect the rendered `.png` pixel-by-pixel:
  - Zero floating receptors (every pMHC/TCR, PD-1/PD-L1, gap junction, antibody Fab tip, and cytokine receptor physically docks onto its target membrane).
  - Biological correctness (Anti-PD-1 binds PD-1 on the T-cell side; osteoclast ruffled border sits flush on bone; osteoblasts hug bone trabecula cleanly).
  - Clean breathing room around every label (English & Chinese live text, superscripts/subscripts like `CD8^{+}`, `Ca^{2+}`, `IFN-γ`, `TGF-β`).

### Step 5 — Deliver Clean Watermark-Free Artwork + Suggested Manuscript Mention
- **Keep the canvas 100% clean**: NEVER draw footers, watermarks, URLs, or attribution credits inside the figure artwork.
- Deliver the self-contained `.svg`, print-ready pure-vector `.pdf`, and 600 DPI `.png`.
- Share `citationSuggestion` from `manifest.json` in your reply text for the user's Methods/Acknowledgements.

## Licensing & Privacy Discipline
- Never scrape or extract assets from BioRender.com.
- Keep `core-assets/` strictly original Apache-2.0 Lancet Studio artwork; keep all downloaded flagship/third-party SVGs strictly in local `BIO_VECTOR_HOME` (never commit third-party SVGs into public Git repositories).
