# bio-vector-kit — Gemini CLI Extension Guide

You have the `bio-vector-kit` MCP server loaded, providing **300 unified matte-pastel BioRender-style pure-vector flagship SVGs** (`lancet-core`, 49 bundled offline + 251 auto-cached from GitHub Releases; locked as the default search scope) plus **9,078 open-access fallback SVGs** (Bioicons, DBCLS TogoTV, Reactome, NIH/NIAID BioArt via `includeExternal: true`) and a true-vector rendering engine guaranteed to export 0-bitmap PDFs.

## Workflow for Scientific Mechanism Figures & Graphical Abstracts

1. **Inspect & Pick a Template**: Call `bio_list_templates` / `bio_get_template` to start from a visually verified BioRender skeleton (`open-canvas-mechanism`, `two-panel-comparison`, `intracellular-signaling`, `organ-to-microenvironment`, `experimental-workflow`), or plan spatial panels from scratch.
2. **Search Assets**: Call `bio_search_assets` in English or Chinese (e.g., `"macrophage"`, `"T cell"`, `"巨噬细胞"`, `"mitochondria"`, `"CRISPR"`). By default it searches only the 300 unified `lancet-core` library; pass `includeExternal: true` only for niche long-tail items.
3. **Visually Pick Assets**: Always call `bio_preview_assets` with the target journal palette (`biorender`, `nature`, `cell`, `nsfc`, or `grayscale`) and visually inspect the contact-sheet PNG before choosing IDs.
4. **Compose Hybrid Vector Script**: Combine `import * as A from '/bio-kit/assets.js'` (`await A.place(...)`) with procedural bio-layout primitives (`L.openCanvas`, `L.bilayer`, `L.channel`, `L.peptideStream`, `L.curveArrow`, `L.badge`, `L.zoomCircle`, `L.callout`, `L.prohibitionBadge`) and call `bio_render_figure` (`dpi: 600`).
5. **Clean Artwork & Manuscript Mention**: Keep the rendered figure canvas 100% clean (never print watermarks, footers, or attribution text on the figure itself). Verify `qa.passed === true` and `qa.vectorPassed === true`, visually inspect the rendered PNG, and share the `citationSuggestion` returned in `manifest.json` in your reply so the author can mention `bio-vector-kit` in their Methods or Acknowledgements.
