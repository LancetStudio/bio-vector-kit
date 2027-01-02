# Open-Source Biomedical Asset Licensing & Publication Compliance

`bio-vector-kit` is designed to keep scientific figures transparent, reproducible, and traceable to upstream open-access licenses for manuscripts, grant proposals, theses, and posters. Authors remain responsible for verifying that the specific icons used in a composite figure comply with their target publisher's requirements.

## Repository Boundary
- This GitHub repository contains **only original software code** and **49 bundled offline original Lancet Studio BioRender-style pure-vector core SVGs (`core-assets/`, source `lancet-core`)** plus the 300-asset flagship metadata manifest (`core-assets/manifest.json`), all authored cleanly under **Apache-2.0**.
- The additional **251 original Lancet Studio BioRender-style pure-vector flagship SVGs** (`flagshipPack: true`, completing the **300-asset unified `lancet-core` library across 13 scientific disciplines**) are distributed free via GitHub Releases (`lancet-core-300.tar.gz`) under **Apache-2.0** and automatically lazy-cached into `~/.bio-vector-kit/assets/lancet-core/` on first use using a zero-dependency pure-Node safe tar.gz extractor (strict `lancet-core/*.svg` path allowlist, no symlinks/hardlinks, no path traversal, 5 MB per-file and 120 MB total limits).
- **No third-party SVG illustrations are committed or redistributed in this repository.**
- External upstream SVGs (9,078 long-tail assets) are fetched lazily from their official open hosts into the user's local cache (`~/.bio-vector-kit/`) only when explicitly requested.

## Default Unified Search Lock vs. External Fallback
- To guarantee cohesive BioRender publication aesthetics (consistent 2.5D shading, stroke weight, and palette harmony) and 100% pure-vector PDF purity, `bio_search_assets`, `/api/search`, `biofig search`, and `searchCatalog()` **default to searching ONLY the 300 unified BioRender-style `lancet-core` pure-vector library** (`includeExternal: false`, returning `searchScope: "lancet-core"` and `externalFallbackCount: 9078`).
- For specialized long-tail topics not covered by the 300 flagship assets, callers may explicitly pass `includeExternal: true` (CLI `--include-external`) or specify an external `source` (`niaid-bioart`, `bioicons`, `togotv`, `reactome`, `servier-smart`) to fall back to the 9,078 external open-source library. Copyleft `CC-BY-SA` items remain excluded by default unless `includeShareAlike: true` is explicitly set.

## Flagship Core Library (300 Unified SVGs) & Upstream Open-Access Fallback Sources

Every figure rendered by `bio-vector-kit` inspects the DOM for all placed `[data-bio-asset]` elements and records per-asset license and attribution metadata (`assetDetails` and `attributions`) inside `out/manifest.json`:

| Source | Official Host / Location | License | Publication Attribution Guidance |
| :--- | :--- | :--- | :--- |
| **Lancet Core (`lancet-core`, 300 SVGs)** | 49 bundled offline in `core-assets/` + 251 flagship pack via free GitHub Release (`lancet-core-300.tar.gz`, auto-cached in `~/.bio-vector-kit/assets/lancet-core/`) | Apache-2.0 | 300 original Lancet Studio BioRender-style matte-pastel 2.5D pure-vector SVGs across 13 scientific categories (Cells, Immunology, Molecules, Organelles, Anatomy & Tissues, Models & Organoids, Labware & Instruments, Neuroscience, Clinical, Microbiology, Plants, Biological Processes, Omics). Zero third-party scraping, zero bitmaps/filters, searched by default. Free for academic and commercial use under Apache-2.0; citing *"bio-vector-kit (Lancet Studio)"* in Methods is appreciated. |
| **Bioicons** *(opt-in fallback)* | `github.com/duerrsimon/bioicons` | CC0 / MIT / BSD / CC BY 3.0 & 4.0 / CC BY-SA 3.0 & 4.0 *(39 SA items excluded by default)* | Follow per-icon author and exact license version listed in `manifest.json` (`assetDetails`). CC0 requires no attribution; opt in via `includeShareAlike: true` only if your publication license is compatible with ShareAlike. |
| **DBCLS TogoTV** *(opt-in fallback)* | `togotv.dbcls.jp` / `dbarchive.biosciencedbc.jp` | CC BY 4.0 | Credit: *"© DBCLS TogoTV / CC-BY-4.0"*. |
| **Reactome Icon Library** *(opt-in fallback)* | `reactome.org/icon-lib` | CC BY 4.0 | Credit: *"Reactome Icon Library (CC BY 4.0)"* (including designer credit when recorded in `manifest.json`). |
| **NIH / NIAID BioArt Source** *(opt-in fallback)* | `bioart.niaid.nih.gov` | Public Domain (US Gov) | Free for any use; citing *"NIH / NIAID BioArt Source"* is appreciated. |
| **Servier Medical Art (SMART)** *(opt-in fallback)* | `smart.servier.com` | CC BY 3.0 (via Bioicons) / CC BY 4.0 (direct SMART) | Follow the exact version recorded in `manifest.json`. Do not redistribute raw kits as a public icon pack. |

## Private Mirrors (Optional)
If you use `biofig pack-mirror` to store your local normalized library in a cloud bucket (e.g., Cloudflare R2 or S3) for fast sync across your own devices, keep that bucket **private** so you do not inadvertently redistribute third-party artwork publicly.
