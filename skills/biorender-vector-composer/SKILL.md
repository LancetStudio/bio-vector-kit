---
name: biorender-vector-composer
description: >
  Compose BioRender-grade, zero-AI-artifact, true-vector scientific mechanism figures,
  graphical abstracts, and cellular pathways by combining 9,000+ open-source medical
  illustrator SVGs (Bioicons, DBCLS TogoTV, Reactome, NIH/NIAID BioArt) with procedural
  biological brushes (curved phospholipid bilayers, cell clusters, DNA, arrows) via the
  bio-vector-kit MCP server or biofig CLI. Use whenever the user requests BioRender-style
  diagrams, SCI graphical abstracts, NSFC grant schematics, or editable SVG/PDF/AI biology figures.
compatibility: Requires Node.js >= 22 and Chrome, Chromium, or Edge installed locally.
metadata:
  author: Lancet Studio
  version: "0.3.1"
  repository: https://github.com/LancetStudio/bio-vector-kit
---

# BioRender-Grade True-Vector Scientific Figure Composer (`biorender-vector-composer`)

Use this skill whenever the user asks for a **BioRender-style scientific mechanism diagram, graphical abstract, cellular pathway, organ/microenvironment schematic, or NSFC/journal schematic** with **zero AI bitmap artifacts** (crisp editable vector paths, live text, publication-ready typography, exact biological topology).

## Core Principle: Never Blind-Draw Complex Anatomy from Scratch

BioRender achieves publication polish by combining:
1. **Pre-illustrated medical-artist SVG components** (organs, bones, mice, complex immune cells, lab instruments) — retrieved from the 9,000+ open-source vector index via `bio_search_assets` (lazy-fetched and cached on demand), NOT hallucinated from raw Bezier coordinates.
2. **Procedural biological brushes & layout code** (curved phospholipid bilayers, smooth cell clusters, ion/perforin channels, DNA/mRNA, Transwell sections, curved activation/inhibition arrows, magnifier insets, exact typography) — drawn deterministically with `standalone-engine.js` or companion `bio.js`.
3. **Unified journal palette harmonization** — passing `palette: 'biorender' | 'nature' | 'cell' | 'nsfc'` (or `tint`) to `A.place(...)` so assets from different libraries (Bioicons, TogoTV, Reactome, NIH BioArt) share one cohesive, muted, publication-grade color harmony.

## Mandatory 5-Step Workflow

### Step 1 — Check Local Catalog, Pick a Template & Plan the Visual Skeleton
- Call `bio_list_templates` (and `bio_get_template`) to reuse a visually verified BioRender skeleton when it matches your figure type (`two-panel-comparison`, `intracellular-signaling`, `organ-to-microenvironment`, or `experimental-workflow`).
- Call `bio_catalog_stats` (or run `biofig stats`) to verify catalog status and available themes.
- Break the requested mechanism into **spatial zones** (e.g., Panel a vs Panel b comparison, Extracellular → Membrane → Cytoplasm → Nucleus, or Organ → Microenvironment zoom inset).
- Separate **Asset Elements** (organs, specialized cells, mice, instruments → search library) from **Procedural Elements** (`L.bilayer`, `L.channel`, `L.dna`, `L.mrna`, `L.geneTrack`, `L.ptmTag`, `L.vesicle`, `L.cytokines`, `L.zoomCircle`, `L.panelCard`, `L.badge`, `L.curveArrow`, `L.legend`).

### Step 2 — Search & Visually Inspect Candidate SVG Assets (Never Pick Blindly!)
- Call `bio_search_assets` with Chinese or English queries (`"巨噬细胞"`, `"T cell"`, `"femur bone"`, `"mitochondria"`, `"mouse"`, `"blood vessel"`, etc.).
- **Always call `bio_preview_assets`** on the top 4–12 candidate IDs (passing the target `palette`, e.g., `'biorender'` or `'nature'`), then inspect the generated contact-sheet PNG visually.
- Choose only clean, high-craft, stylistically compatible pure-vector assets (`hasRaster: false`). Avoid mixing greyscale wireframes with shaded 2.5D illustrations unless intentionally styled.

### Step 3 — Write a Hybrid ESM Figure Script
Place assets cleanly with `import * as A from '/bio-kit/assets.js'`:

```js
import * as A from '/bio-kit/assets.js';

export const figure = { name: 'mechanism_fig', widthMM: 183, heightMM: 108 };

export default async function draw(F, L) {
  const palette = 'biorender'; // 'biorender' | 'nature' | 'cell' | 'nsfc' | 'grayscale'

  // Two-panel comparison cards
  L.rect(F.root, 10, 22, 244, 265, { r: 7, fill: '#FDF9F8', stroke: '#E4CBC5', width: 0.85 });
  L.rect(F.root, 264, 22, 244, 265, { r: 7, fill: '#F5FBF9', stroke: '#BFDCD3', width: 0.85 });

  // Place harmonized real open-source medical-artist SVG components
  const tcell = await A.place(F.root, 'niaid-bioart/immunology/t-cell-2', 95, 95, {
    w: 46,
    palette,
    shadow: true,
    F,
    name: 'tcell',
  });

  // Procedural curved phospholipid bilayer & activation/inhibition arrows
  L.bilayer(F.root, [[18, 165], [130, 158], [246, 165]], { half: 5.2 });
  L.curveArrow(F.root, [tcell.ports.bottom, [120, 155]], { color: '#334155', width: 1.1 });
  L.text(F.root, 95, 58, 'CD8^{+} T cell', { size: 7, weight: 'bold', anchor: 'middle' });
}
```

### Step 4 — Render, Run Automated QA, and Visually Inspect Every Pixel (Anti-AI-Slop Gate)
- Call `bio_render_figure` (with `figPath` or inline `code`, `outDir`, `dpi: 600`).
- Verify `qa.passed === true` (zero overlapping labels, zero clipped text, readable font sizes ≥ 5 pt).
- **Mandatory visual & journal-craft audit**: inspect the rendered `.png` and reject any "AI-slop infographic" look:
  - **Restraint over decoration**: Clean white (`#FFFFFF`) canvas, ultra-light muted panel backgrounds with thin `0.6–0.9 pt` hairlines, generous negative space (≥ 25–35% open canvas), and at most 2–3 muted semantic accents. Never add marketing-poster gimmicks (rainbow pills, glowing gradients, decorative background grids, dark banner headers/footers, heavy drop shadows on text boxes, or cluttered bento cards).
  - **Biological topology**: Transmembrane proteins actually span the bilayer; antibody Fab arms point toward their target; inhibitory T-bars vs activation arrows are biologically accurate; genes/mRNA follow standard italics and proper superscripts/subscripts (`CD8^{+}`, `Ca^{2+}`, `IFN-γ`).
  - **Asset cohesion**: All placed SVGs share unified line weight and journal shading (re-tune `palette`, `tint`, or `strength` on any outlier asset; never mix rough wireframes with shaded 2.5D art unintentionally).
  - **Typography clarity**: Zero cramped text, zero label collisions over artwork, effortless readability even at thumbnail size.
- Fix any visual blemishes in code and re-render until spotless.

### Step 5 — Deliver Clean Watermark-Free Artwork + Suggested Manuscript Mention
- **Keep the canvas 100% clean**: NEVER draw footers, watermarks, URLs, or software/asset attribution lines inside the figure canvas itself. The output `.svg`/`.pdf`/`.png` must contain ONLY the scientific illustration.
- Deliver the self-contained `.svg`, print-ready `.pdf`, and 600 DPI `.png`.
- In your text reply alongside the delivered files, politely share the ready-to-copy `citationSuggestion` from `manifest.json` (includes Zenodo DOI `10.5281/zenodo.25887985`, plus required upstream asset attributions such as DBCLS TogoTV / Reactome / Servier CC BY 4.0) so the user can mention `bio-vector-kit` and open-access asset sources in their manuscript's **Methods**, **Figure Legend**, or **Acknowledgements** if publishing.
- When the user wants manual drag-and-drop finishing on macOS, call `bio_open_illustrator` to open the `.svg` directly in Adobe Illustrator as native editable vector layers and live text.

## Licensing & Privacy Discipline
- Never scrape or extract assets from BioRender.com.
- Keep all downloaded third-party SVGs strictly in local `BIO_VECTOR_HOME` (never commit them into public Git repositories).
