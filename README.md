# bio-vector-kit

**Zero-dependency AI-native BioRender-grade true-vector scientific illustration MCP server, CLI, and open biomedical SVG composer.**

> Stop letting AI models hallucinate muddy raster bitmaps or mangled Bezier organs.  
> `bio-vector-kit` gives AI coding & research agents (**T3 Code, Claude Code, Codex, Antigravity, Cursor**) direct programmatic access to **thousands of real medical-illustrator open-source SVG components** combined with **procedural biological brushes** (curved phospholipid bilayers, cell clusters, DNA, pathways) and **one-click journal palette harmonization** (*BioRender Classic*, *Nature Reviews*, *Cell*, *NSFC Grant*, *Grayscale*).

Every output is **100% true vector** — native editable `.svg`, print-ready vector `.pdf`, 600 DPI `.png`, and optional one-click handoff to Adobe Illustrator (`.ai`) with zero AI bitmap artifacts.

### Live Output Showcase (100% True Vector, Zero AI Bitmaps)

Rendered directly from [`examples/tme-immunotherapy-demo.mjs`](./examples/tme-immunotherapy-demo.mjs) in standalone mode using open-source NIH/NIAID BioArt, Bioicons (Servier), and Reactome SVGs + procedural phospholipid bilayers:

![BioRender-grade True-Vector Mechanism Demo](./docs/assets/tme-immunotherapy-demo.png)

**Visual Asset Contact Sheet** (`biofig preview --palette biorender`) — heterogeneous open-source SVGs automatically harmonized to one cohesive journal palette before composing:

![Visual Asset Contact Sheet](./docs/assets/preview-contact-sheet.png)

---

## Why This Works

BioRender's signature polish comes from four pillars, not magic:
1. **Curated medical-artist SVG vectors** (organs, bones, mice, immune cells, labware)
2. **Procedural curve brushes** (phospholipid bilayers, DNA/RNA, smooth signaling arrows)
3. **Cohesive muted color harmonization** (unified shading & stroke weights)
4. **Clean vector typography & alignment**

`bio-vector-kit` replicates all four deterministically in pure **Node.js >= 22 ESM** (zero `npm install` bloat) + Headless Chrome CDP:

```text
Open-Source Vector Libraries (synced locally via `biofig sync`)
  ├── Bioicons (github.com/duerrsimon/bioicons)           ~2,830 SVGs (CC0 / MIT / CC-BY)
  ├── DBCLS TogoTV (dbarchive.biosciencedbc.jp)           ~2,100 SVGs (CC BY 4.0)
  ├── Reactome Icon Library (reactome.org/icon-lib)       ~2,570 SVGs (CC BY 4.0)
  ├── NIH / NIAID BioArt Source (bioart.niaid.nih.gov)    Public Domain medical vectors
  └── Servier Medical Art (smart.servier.com, optional)   CC BY 4.0 PPTX->SVG converter
                          │
                          ▼
        SVG Normalizer + ID Isolator + Palette Harmonizer
        (BioRender / Nature Reviews / Cell / NSFC / Grayscale)
                          │
                          ▼
     MCP Server (`bio-vector-kit`) + CLI (`biofig`) + Agent Skill
     • bio_search_assets   — Bilingual (ZH/EN) semantic search
     • bio_preview_assets  — Labeled visual contact-sheet PNG
     • bio_render_figure   — Hybrid real-SVG + procedural bio.js renderer + QA gate
     • bio_open_illustrator — Instant macOS Adobe Illustrator editable vector handoff
```

---

## Quick Start

### Requirements
- **Node.js >= 22** (uses built-in `fetch`, `WebSocket`, ESM — **zero `npm install` dependencies**)
- **Google Chrome / Chromium / Edge** installed locally (for headless SVG DOM layout, PDF/PNG rendering, and exact text bounding-box QA)
- **git** (for shallow sparse sync of Bioicons)

### 1. Clone & Start Drawing Immediately (Zero Bulk Download!)
`bio-vector-kit` ships with a compact, license-clean **URL metadata index (~400 KB gzipped)** covering **~9,000 open-access biomedical SVGs** (zero third-party image files stored in Git).

```bash
git clone https://github.com/LancetStudio/bio-vector-kit.git
cd bio-vector-kit

# Instant bilingual search across ~9,000 icons (0 downloads needed!)
node ./bin/biofig.mjs search "巨噬细胞"
node ./bin/biofig.mjs search "femur bone" --limit 12
```

When you preview or render a figure, **`bio-vector-kit` automatically fetches only the exact SVGs your figure uses on demand** from their official upstream URLs, normalizes them, and caches them locally in `~/.bio-vector-kit/assets/` for instant reuse.

#### Optional: Full Offline Sync or Private Mirror
```bash
# Refresh the URL index from upstream open APIs (takes ~15 seconds)
node ./bin/biofig.mjs sync

# Optional: pre-download all SVGs for 100% offline workstations
node ./bin/biofig.mjs sync --download-all

# Optional: pack your local cache for a private Cloudflare R2 / S3 mirror across your own devices
node ./bin/biofig.mjs pack-mirror bio-assets-mirror.tar.gz
# Restore on another machine:
BIO_VECTOR_MIRROR_URL="https://<your-private-r2>/bio-assets-mirror.tar.gz" node ./bin/biofig.mjs sync
```

### 2. Search & Visually Preview Assets
```bash
# Bilingual (English or Chinese) search
node ./bin/biofig.mjs search "巨噬细胞"
node ./bin/biofig.mjs search "femur bone" --limit 12

# Generate a visual contact sheet harmonized to the BioRender palette
node ./bin/biofig.mjs preview bioicons/cells/macrophage togotv/anatomy/femur --palette biorender --out preview.png
```

### 3. Render a Hybrid True-Vector Mechanism Figure
Write a clean ESM figure script combining real medical-artist SVGs (`A.place`) with procedural lipid bilayers & arrows:

```js
import * as A from '/bio-kit/assets.js';
// When companion schematic-figure (bio.js) is installed, you can also import:
// import * as D from '/engine/bio.js';

export const figure = { name: 'example_mechanism', widthMM: 183, heightMM: 105 };

export default async function draw(F, L) {
  const palette = 'biorender';
  const cell = await A.place(F.root, 'bioicons/cells/macrophage', 120, 120, {
    w: 75,
    palette,
    shadow: true,
    F,
    name: 'mac',
  });
  L.bilayer(F.root, [[30, 210], [220, 200], [420, 210]], { half: 6 });
  L.arrow(F.root, cell.ports.right, [260, 120], { color: '#334155', width: 1.2 });
  L.text(F.root, 120, 72, 'Macrophage', { size: 8, weight: 'bold', anchor: 'middle' });
}
```

Render to `.svg`, `.pdf`, 600 DPI `.png`, thumbnail, and automated overlap QA:
```bash
node ./bin/biofig.mjs render ./examples/tme-cytotoxicity-demo.mjs --out ./out --dpi 600
```

---

## Register as an AI Agent MCP Plugin

`bio-vector-kit` speaks standard stdio **Model Context Protocol (MCP)**.

### T3 Code / Claude Code / Cursor / Antigravity
Add the MCP server configuration pointing to `src/mcp-server.mjs`:

```json
{
  "mcpServers": {
    "bio-vector-kit": {
      "command": "node",
      "args": ["/absolute/path/to/bio-vector-kit/src/mcp-server.mjs"],
      "env": {
        "BIO_VECTOR_HOME": "/absolute/path/to/.bio-vector-kit"
      }
    }
  }
}
```

### Exposed MCP Tools
| Tool | Purpose |
| :--- | :--- |
| `bio_catalog_stats` | Inspect synced library counts, themes, and companion `bio.js` engine status |
| `bio_search_assets` | Search thousands of local pure-vector SVGs in Chinese or English |
| `bio_preview_assets` | Render a numbered visual contact-sheet PNG (with live palette preview) |
| `bio_render_figure` | Render an inline or file-based ESM figure script to SVG + PDF + 600 DPI PNG + QA |
| `bio_sync_assets` | Sync upstream open libraries or restore from a personal mirror URL |
| `bio_open_illustrator` | macOS: Open rendered `.svg` directly in Adobe Illustrator as editable vector layers |

### Agent Skill
Copy `skill/biorender-vector-composer/SKILL.md` into your agent skills directory (`~/.t3/skills/sci-figure/` or `~/.claude/skills/`) so your agents automatically follow the 5-step visual inspection and QA workflow.

---

## Upstream Attributions & Compliance

This toolkit strictly avoids scraping or reverse-engineering commercial tools like BioRender. All supported upstream sources are official open-access biomedical libraries. Every rendered `manifest.json` automatically lists the exact attributions of every asset used in your figure:

- **Bioicons** — Simon Dürr & contributors ([github.com/duerrsimon/bioicons](https://github.com/duerrsimon/bioicons)), CC0 / MIT / CC BY
- **DBCLS Togo Picture Gallery (TogoTV)** — Database Center for Life Science ([togotv.dbcls.jp](https://togotv.dbcls.jp/en/pics.html)), CC BY 4.0
- **Reactome Icon Library** — Reactome Consortium ([reactome.org/icon-lib](https://reactome.org/icon-lib)), CC BY 4.0
- **NIH / NIAID BioArt Source** — National Institute of Allergy and Infectious Diseases ([bioart.niaid.nih.gov](https://bioart.niaid.nih.gov)), Public Domain (US Government work)
- **Servier Medical Art (SMART)** — Servier ([smart.servier.com](https://smart.servier.com)), CC BY 4.0

## License

Code in this repository is licensed under **GNU GPL-3.0-or-later**. See [LICENSE](./LICENSE).
