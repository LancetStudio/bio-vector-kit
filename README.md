<div align="center">

# bio-vector-kit

**BioRender-grade true-vector scientific illustration plugin (MCP Server + Agent Skill + CLI) for AI coding & research agents.**

[English](./README.md) · [简体中文](./README_ZH.md)

[![CI](https://github.com/LancetStudio/bio-vector-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/LancetStudio/bio-vector-kit/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/bio-vector-kit.svg?color=cb3837&logo=npm)](https://www.npmjs.com/package/bio-vector-kit)
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25887985.svg)](https://doi.org/10.5281/zenodo.25887985)
[![MCP Registry](https://img.shields.io/badge/MCP_Registry-active-6B5CE7)](https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.LancetStudio/bio-vector-kit)
[![Glama MCP](https://img.shields.io/badge/Glama-MCP_Directory-111827)](https://glama.ai/mcp/servers/LancetStudio/bio-vector-kit)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](./LICENSE)
[![Node.js >= 22](https://img.shields.io/badge/Node.js-%3E%3D22-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-brightgreen)](#quick-install)
[![Open Vectors](https://img.shields.io/badge/Open_Biomedical_SVGs-9%2C078-4A90A4)](#open-access-asset-sources)
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-SKILL.md-0EA5E9)](#quick-install)

</div>

> **Stop letting AI generate blurry raster diagrams with garbled labels or mangled Bezier organs.**  
> `bio-vector-kit` equips **Claude Code, OpenAI Codex, Cursor, Claude Desktop, VS Code, and T3 Code** with **9,078 open-access medical-illustrator SVGs** (fetched lazily on demand — **0 MB upfront download**), **procedural biological brushes** (curved phospholipid bilayers, perforin pores, arrows, callouts), **one-click journal palette harmonization**, and **automated typography overlap QA**.

<p align="center">
  <img src="./docs/assets/tme-immunotherapy-demo.png" alt="BioRender-grade true-vector mechanism figure rendered by bio-vector-kit" width="100%" />
  <br />
  <em>Rendered 100% from code + open-source medical SVGs (<a href="./examples/tme-immunotherapy-demo.mjs">reproduce in 1 command</a>) — native editable SVG, print PDF &amp; 600 DPI PNG, zero AI bitmap artifacts.</em>
</p>

---

## Why `bio-vector-kit`?

| Dimension | BioRender (Paid SaaS) | AI Image Generators | Raw LLM Hand-Coded SVG | **`bio-vector-kit`** |
| :--- | :--- | :--- | :--- | :--- |
| **Cost & Watermarks** | Paid subscription for publication license | API credits; watermark/quality drift | Free | **100% Free & Open Source (Apache-2.0)** |
| **Visual Fidelity** | High (curated medical art) | High painterly look, **garbled text & artifacts** | Poor on complex organs/mice/cells | **Medical-artist SVGs + unified journal shading** |
| **Editability** | Locked in web canvas | Flat uneditable PNG pixels | Editable XML | **Native SVG, Vector PDF, 600 DPI PNG & Adobe Illustrator `.ai`** |
| **Upfront Download** | Cloud | Cloud | None | **0 MB upfront** (427 KB index → lazy-caches only used SVGs) |
| **Publication Compliance** | Requires active paid license ID | Unclear training provenance | Safe | **100% Open Licenses** (PD / CC0 / MIT / CC BY) + **auto attribution** |

---

## Built-In BioRender-Style Templates (`bio_list_templates` / `biofig templates`)

Just like BioRender's template library, `bio-vector-kit` ships **4 visually verified, 100% standalone true-vector templates** that AI agents can inspect (`bio_get_template`) and customize in seconds:

| Template ID | Best For | Built-In Showcase |
| :--- | :--- | :--- |
| `two-panel-comparison` | Untreated vs. intervention mechanisms (`a \| b`) | Shown in hero banner above ([source](./examples/tme-immunotherapy-demo.mjs)) |
| `intracellular-signaling` | GPCR/RTK, phosphorylation P-tags, gene promoter, mRNA & translation | [source](./templates/intracellular-signaling.mjs) |
| `organ-to-microenvironment` | Macro organ / animal model → circular magnifier zoom → cellular niche | [source](./templates/organ-to-microenvironment.mjs) |
| `experimental-workflow` | 4-step preclinical / multi-omics grant & Methods roadmap | [source](./templates/experimental-workflow.mjs) |

<p align="center">
  <img src="./docs/assets/templates/intracellular-signaling.png" alt="Intracellular Signaling Template" width="49%" />
  <img src="./docs/assets/templates/organ-to-microenvironment.png" alt="Organ to Microenvironment Zoom Template" width="49%" />
</p>
<p align="center">
  <img src="./docs/assets/templates/experimental-workflow.png" alt="Experimental Workflow Template" width="98%" />
</p>

---

## Visual Asset Picking (Zero Blind Guessing)

Before composing a figure, your AI agent searches **9,078 icons in English or Chinese** and renders a numbered **Visual Contact Sheet** harmonized to your target journal palette (*BioRender Classic*, *Nature Reviews*, *Cell*, *NSFC Grant*, or *Grayscale*):

<p align="center">
  <img src="./docs/assets/preview-contact-sheet.png" alt="Visual contact sheet with BioRender palette harmonization" width="92%" />
</p>

---

## Quick Install

**Prerequisites:** **Node.js >= 22** (zero `npm install` runtime dependencies) and **Google Chrome, Chromium, or Microsoft Edge**.

### Option 1 — Install from npm (Recommended — macOS / Linux / Windows)
```bash
npm install -g bio-vector-kit
biofig setup
```
Or run directly with zero install via **npx** (listed on the [Official MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.LancetStudio/bio-vector-kit) as `io.github.LancetStudio/bio-vector-kit`):
```bash
npx -y bio-vector-kit
```
`biofig setup` installs the portable `biorender-vector-composer` Agent Skill into `~/.agents/skills/` & `~/.claude/skills/` and registers the MCP server into detected AI clients (backing up any existing JSON config before modifying). Preview first with `biofig setup --dry-run`.

### Option 2 — Claude Code Plugin Marketplace (Skill + MCP in 2 Commands)
```bash
/plugin marketplace add LancetStudio/bio-vector-kit
/plugin install bio-vector-kit@bio-vector-kit
```

### Option 3 — Google Gemini CLI Official Extension (1 Command)
```bash
gemini extensions install https://github.com/LancetStudio/bio-vector-kit
```

### Option 4 — One-Line Shell Installer (macOS / Linux, No npm Publish Wait)
```bash
curl -fsSL https://raw.githubusercontent.com/LancetStudio/bio-vector-kit/main/install.sh | bash
biofig setup
```

### Option 5 — Agent Skills CLI (`skills.sh`)
```bash
npx skills add LancetStudio/bio-vector-kit
```

### Option 6 — Clone & Run Directly (Zero Install)
```bash
git clone https://github.com/LancetStudio/bio-vector-kit.git
cd bio-vector-kit
node ./bin/biofig.mjs doctor
node ./bin/biofig.mjs render ./examples/tme-immunotherapy-demo.mjs --standalone --out ./out
```

---

## Connect to Any AI Client (Local & Cloud)

| AI Platform | Integration Mode | Setup |
| :--- | :--- | :--- |
| **Claude Code** | Official Plugin Marketplace (`.claude-plugin/`) | `/plugin marketplace add LancetStudio/bio-vector-kit` |
| **Google Gemini CLI** | Official Extension (`gemini-extension.json`) | `gemini extensions install https://github.com/LancetStudio/bio-vector-kit` |
| **OpenAI Codex CLI** | Local stdio MCP + `skills/` | `biofig setup` or `codex mcp add` |
| **Cursor / VS Code / Windsurf / Claude Desktop / T3 Code / Antigravity** | Local stdio MCP (`server.json` / `smithery.yaml`) | `biofig setup` or paste MCP JSON below |
| **ChatGPT (Custom GPT Actions / Connectors)** | Remote OpenAPI 3.1 (`/openapi.json`) or Streamable HTTP MCP (`/mcp`) | `biofig serve` or `docker compose up -d` |
| **Claude.ai (Web / Mobile)** | Remote Streamable HTTP MCP (`/mcp`) | `biofig serve` or `docker compose up -d` |
| **Dify / Coze / FastGPT / n8n** | Import `/openapi.json` or Remote MCP (`/mcp`) | `biofig serve` or `docker compose up -d` |

### Try & Inspect on Glama

You can browse `bio-vector-kit`'s MCP tools, inspect its quality score, and test it online using [Glama MCP Inspector](https://glama.ai/mcp/inspector) via the [Glama MCP Server listing](https://glama.ai/mcp/servers/LancetStudio/bio-vector-kit):

<a href="https://glama.ai/mcp/servers/LancetStudio/bio-vector-kit">
  <img width="380" height="200" src="https://glama.ai/mcp/servers/LancetStudio/bio-vector-kit/badge" alt="bio-vector-kit MCP server" />
</a>

<details open>
<summary><b>Claude Code CLI</b></summary>

```bash
# Zero-install via npm / npx:
claude mcp add -s user bio-vector-kit -- npx -y bio-vector-kit

# Or if installed globally (`npm i -g bio-vector-kit`):
claude mcp add -s user bio-vector-kit -- biofig mcp
```
</details>

<details>
<summary><b>OpenAI Codex CLI</b></summary>

```bash
codex mcp add bio-vector-kit -- npx -y bio-vector-kit
# Or if installed globally:
codex mcp add bio-vector-kit -- biofig mcp
```
</details>

<details>
<summary><b>Cursor / Claude Desktop / T3 Code / Antigravity / VS Code</b></summary>

Add to your MCP config (`~/.cursor/mcp.json`, `claude_desktop_config.json`, or your IDE MCP settings):

```json
{
  "mcpServers": {
    "bio-vector-kit": {
      "command": "npx",
      "args": ["-y", "bio-vector-kit"]
    }
  }
}
```
</details>

<details>
<summary><b>Cloud AI: ChatGPT Actions, Claude.ai Web/Mobile, Dify, Coze &amp; n8n (Remote HTTP MCP + OpenAPI + Docker)</b></summary>

Run the built-in zero-dependency Streamable HTTP MCP & OpenAPI 3.1 server on your own server/VPS:

```bash
# Direct Node.js
BIO_VECTOR_API_KEY="your-secret-token" \
PUBLIC_BASE_URL="https://biofig.yourdomain.com" \
node ./bin/biofig.mjs serve --host 0.0.0.0 --port 3845

# Or one-command Docker Compose (includes Chromium + fonts)
BIO_VECTOR_API_KEY="your-secret-token" \
PUBLIC_BASE_URL="https://biofig.yourdomain.com" \
docker compose up -d
```

Endpoints exposed:
- **Remote Streamable HTTP MCP** (Claude.ai, ChatGPT Connectors, Cursor Remote MCP, n8n): `https://biofig.yourdomain.com/mcp`
- **OpenAPI 3.1 Schema** (import directly into ChatGPT Custom GPT Actions, Dify, Coze, FastGPT): `https://biofig.yourdomain.com/openapi.json`
- **Security**: Remote mode enforces Bearer/`X-API-Key` auth (when `BIO_VECTOR_API_KEY` is set), blocks local filesystem paths (`figPath`/`outDir`), disables macOS Illustrator tools, and auto-expires rendered artifacts after `BIO_VECTOR_JOB_TTL_MINUTES` (default 120 min).
</details>

---

## Try Asking Your AI Right Away

Once connected, just talk to your AI naturally — no coding needed:

> *"Use `bio-vector-kit` to draw a two-panel BioRender-style mechanism figure comparing untreated tumor immune evasion vs. anti-PD-1 cytotoxic killing. Preview candidate immune cell SVGs first, harmonize to the `biorender` palette, render 600 DPI PNG + editable SVG + PDF, and visually check that no text overlaps."*

> *"帮我用 `bio-vector-kit` 画一张 Nature Reviews 风格的机制图：巨噬细胞极化与 CD8+ T 细胞耗竭（左右对照版式），先搜素材看联系表确认画风统一，输出可编辑矢量 SVG、PDF 和 600 DPI PNG。"*

---

## MCP Tools & CLI Reference

| MCP Tool | CLI Equivalent | What It Does |
| :--- | :--- | :--- |
| `bio_catalog_stats` | `biofig stats` | Inspect indexed vector counts, themes, and local runtime status |
| `bio_search_assets` | `biofig search "<query>"` | Bilingual (EN/ZH) search across 9,078 open biomedical SVGs |
| `bio_preview_assets` | `biofig preview <id1> <id2>` | Generate a numbered contact-sheet PNG with live palette harmonization |
| `bio_list_templates` / `bio_get_template` | `biofig templates` / `biofig template <id>` | Browse & fetch 4 visually verified BioRender-style starter scripts |
| `bio_render_figure` | `biofig render <fig.mjs>` | Render true-vector `.svg`, `.pdf`, 600 DPI `.png`, thumbnail, QA & attributions |
| `bio_sync_assets` | `biofig sync [--download-all]` | Refresh upstream URL index (~10 s) or pre-download all SVGs for offline work |
| `bio_open_illustrator` | `biofig open-ai <fig.svg>` | macOS: Open `.svg` directly in Adobe Illustrator as editable vector layers |
| — | `biofig doctor` / `biofig setup` | Diagnose Node/Chrome/proxy setup & auto-configure AI clients |

### Built-In Journal Color Themes (`palettes/themes.json`)
`biorender` (BioRender Classic) · `nature` (Nature Reviews) · `cell` (Cell Graphical Abstract) · `nsfc` (NSFC Grant Clean) · `grayscale` (Print Monochrome) — plus per-asset `tint: "#hex"` monochrome shading that preserves 2.5D gradients!

---

## Open-Access Asset Sources

Zero third-party SVG binaries are committed to Git. `bio-vector-kit` ships a **427 KB** compressed URL metadata index and fetches individual SVGs directly from their official open hosts on demand (caching normalized copies in `~/.bio-vector-kit/assets/`):

| Source | Indexed SVGs | License |
| :--- | ---: | :--- |
| **[Bioicons](https://github.com/duerrsimon/bioicons)** (incl. Servier conversions) | 2,830 | CC0 / MIT / CC BY |
| **[Reactome Icon Library](https://reactome.org/icon-lib)** (live CDN release) | 2,571 | CC BY 4.0 |
| **[DBCLS TogoTV](https://togotv.dbcls.jp/en/pics.html)** (NBDC LSDB Archive) | 2,105 | CC BY 4.0 |
| **[NIH / NIAID BioArt Source](https://bioart.niaid.nih.gov)** (via Public Domain SVG archive) | 1,572 | Public Domain |
| **[Servier Medical Art](https://smart.servier.com)** *(optional local PPTX→SVG adapter)* | On-demand | CC BY 4.0 |

Every render automatically outputs exact required attributions in `manifest.json`. See [ASSETS_COMPLIANCE.md](./ASSETS_COMPLIANCE.md) for publication guidelines and private Cloudflare R2 / S3 mirror instructions.

---

## FAQ

- **Behind an HTTP(S) proxy?** `biofig` automatically activates Node 24 `--use-env-proxy` whenever `HTTPS_PROXY` / `HTTP_PROXY` is set.
- **Want 100% offline usage?** Run `biofig sync --download-all` once, or archive your local cache with `biofig pack-mirror` to restore across your own machines via `BIO_VECTOR_MIRROR_URL`.
- **Why does every SVG stay cleanly styled when combining 15 icons?** Our normalizer automatically strips `ns0:` XML namespace prefixes (common in NIH BioArt SVGs) and scopes every `id`, `url(#...)`, and `<style>` CSS class (`.cls-1`, `.st0`) per instance so embedded Illustrator SVGs never collide.

## Citation & Academic Mention

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25887985.svg)](https://doi.org/10.5281/zenodo.25887985)

All generated figures are **100% clean and watermark-free** — `bio-vector-kit` never stamps banners or attribution footers onto your figure canvas.

If `bio-vector-kit` helps create figures for a paper, thesis, or grant, we warmly encourage citing it in your **Methods**, **Acknowledgements**, or **References** (every render outputs a ready-to-paste `citationSuggestion` inside `manifest.json`, and GitHub provides one-click citation export via [`CITATION.cff`](./CITATION.cff)):

> *"Schematic figures were created using bio-vector-kit (https://github.com/LancetStudio/bio-vector-kit; doi:10.5281/zenodo.25887985) incorporating open-access vector assets from NIH/NIAID BioArt Source, Bioicons, and Reactome Icon Library."*

```bibtex
@software{lancetstudio_bio_vector_kit,
  author       = {{Lancet Studio}},
  title        = {{bio-vector-kit}: Zero-Dependency True-Vector Scientific Illustration Toolkit for AI Agents},
  year         = 2027,
  publisher    = {Zenodo},
  doi          = {10.5281/zenodo.25887985},
  url          = {https://doi.org/10.5281/zenodo.25887985}
}
```

## License & Trademarks

Self-authored code in this repository is licensed under the **Apache License, Version 2.0 (`Apache-2.0`)**. See [LICENSE](./LICENSE) and [NOTICE](./NOTICE).

In accordance with **Apache License 2.0 Section 6**, this license covers **source code only** and does **not** grant permission to use the **Lancet Studio** name/logo, official **bio-vector-kit** brand marks, or official icons; third-party forks or redistributions must use distinct branding and retain required notices — see [TRADEMARKS.md](./TRADEMARKS.md). Contributions are warmly welcomed under `Apache-2.0` (no CLA required) — see [CONTRIBUTING.md](./CONTRIBUTING.md).
