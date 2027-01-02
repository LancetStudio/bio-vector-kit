# Open-Source Biomedical Asset Licensing & Publication Compliance

`bio-vector-kit` is designed to keep scientific figures transparent, reproducible, and traceable to upstream open-access licenses for manuscripts, grant proposals, theses, and posters. Authors remain responsible for verifying that the specific icons used in a composite figure comply with their target publisher's requirements.

## Repository Boundary
- This GitHub repository contains **only original software code** (Apache-2.0).
- **No third-party SVG illustrations are committed or redistributed in this repository.**
- Individual SVGs are fetched lazily from their official upstream open hosts into the user's local cache (`~/.bio-vector-kit/`).

## Upstream Open-Access Sources & Required Attribution

Every figure rendered by `bio-vector-kit` inspects the DOM for all placed `[data-bio-asset]` elements and records per-asset license and attribution metadata (`assetDetails` and `attributions`) inside `out/manifest.json`:

| Source | Official Host | Upstream Licenses in Index | Publication Attribution Guidance |
| :--- | :--- | :--- | :--- |
| **Bioicons** | `github.com/duerrsimon/bioicons` | CC0 / MIT / BSD / CC BY 3.0 & 4.0 / CC BY-SA 3.0 & 4.0 *(39 SA items excluded by default in search)* | Follow per-icon author and exact license version listed in `manifest.json` (`assetDetails`). CC0 requires no attribution; opt in via `includeShareAlike: true` only if your publication license is compatible with ShareAlike. |
| **DBCLS TogoTV** | `togotv.dbcls.jp` / `dbarchive.biosciencedbc.jp` | CC BY 4.0 | Credit: *"© DBCLS TogoTV / CC-BY-4.0"*. |
| **Reactome Icon Library** | `reactome.org/icon-lib` | CC BY 4.0 | Credit: *"Reactome Icon Library (CC BY 4.0)"* (including designer credit when recorded in `manifest.json`). |
| **NIH / NIAID BioArt Source** | `bioart.niaid.nih.gov` | Public Domain (US Gov) | Free for any use; citing *"NIH / NIAID BioArt Source"* is appreciated. |
| **Servier Medical Art (SMART)** | `smart.servier.com` | CC BY 3.0 (via Bioicons) / CC BY 4.0 (direct SMART) | Follow the exact version recorded in `manifest.json`. Do not redistribute raw kits as a public icon pack. |

## Private Mirrors (Optional)
If you use `biofig pack-mirror` to store your local normalized library in a cloud bucket (e.g., Cloudflare R2 or S3) for fast sync across your own devices, keep that bucket **private** so you do not inadvertently redistribute third-party artwork publicly.
