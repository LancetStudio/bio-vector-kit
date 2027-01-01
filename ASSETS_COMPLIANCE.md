# Open-Source Biomedical Asset Licensing & Publication Compliance

`bio-vector-kit` is designed from the ground up to be **100% safe for academic publication** (*Nature*, *Cell*, *Science*, *Lancet*, grant proposals, theses, and posters).

## Repository Boundary
- This GitHub repository contains **only original software code** (GNU GPL-3.0-or-later).
- **No third-party SVG illustrations are committed or redistributed in this repository.**
- When a user runs `biofig sync`, the tool fetches open-access illustrations directly from their official upstream hosts into the user's local cache (`~/.bio-vector-kit/`).

## Upstream Open-Access Sources & Required Attribution

Every figure rendered by `bio-vector-kit` automatically inspects the DOM for all placed `[data-bio-asset]` elements and records the exact required citations in `out/manifest.json` (`attributions` array):

| Source | Official Host | License | Publication Attribution Guidance |
| :--- | :--- | :--- | :--- |
| **Bioicons** | `github.com/duerrsimon/bioicons` | CC0 / MIT / CC BY 3.0 & 4.0 | Follow per-icon author attribution listed in `manifest.json` (CC0 items require none). |
| **DBCLS TogoTV** | `togotv.dbcls.jp` / `dbarchive.biosciencedbc.jp` | CC BY 4.0 | Credit: *"© DBCLS TogoTV / CC-BY-4.0"*. |
| **Reactome Icon Library** | `reactome.org/icon-lib` | CC BY 4.0 | Credit: *"Reactome Icon Library (CC BY 4.0)"*. |
| **NIH / NIAID BioArt Source** | `bioart.niaid.nih.gov` | Public Domain (US Gov) | Free for any use; citing *"NIH / NIAID BioArt Source"* is appreciated. |
| **Servier Medical Art (SMART)** | `smart.servier.com` | CC BY 4.0 | Credit: *"Servier Medical Art (smart.servier.com), CC BY 4.0"*. Do not redistribute raw kits as a public icon pack. |

## Private Mirrors (Optional)
If you use `biofig pack-mirror` to store your local normalized library in a cloud bucket (e.g., Cloudflare R2 or S3) for fast sync across your own devices, keep that bucket **private** so you do not inadvertently redistribute third-party artwork publicly.
