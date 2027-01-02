<div align="center">

# bio-vector-kit

**BioRender-grade true-vector scientific illustration plugin (MCP Server + Agent Skill + CLI) for AI coding & research agents**  
**给 AI Agent 用的 BioRender 级真矢量科研绘图插件（MCP Server + Agent Skill + CLI）**

<p>
  <a href="#english"><b>English</b></a> · <a href="#chinese"><b>简体中文</b></a>
</p>

[![CI](https://github.com/LancetStudio/bio-vector-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/LancetStudio/bio-vector-kit/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/bio-vector-kit.svg?color=cb3837&logo=npm)](https://www.npmjs.com/package/bio-vector-kit)
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25887985.svg)](https://doi.org/10.5281/zenodo.25887985)
[![MCP Registry](https://img.shields.io/badge/MCP_Registry-active-6B5CE7)](https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.LancetStudio/bio-vector-kit)
[![Glama MCP](https://img.shields.io/badge/Glama-MCP_Directory-111827)](https://glama.ai/mcp/servers/LancetStudio/bio-vector-kit)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](./LICENSE)
[![Node.js >= 22](https://img.shields.io/badge/Node.js-%3E%3D22-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-brightgreen)](#quick-install)
[![Flagship Core SVGs](https://img.shields.io/badge/BioRender--Style_Core_SVGs-300-2D8F7B)](#open-access-asset-sources)
[![Fallback Open SVGs](https://img.shields.io/badge/Fallback_Open_SVGs-9%2C078-4A90A4)](#open-access-asset-sources)
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-SKILL.md-0EA5E9)](#quick-install)

</div>

<p align="center">
  <img src="./docs/assets/templates/open-canvas-mechanism.png" alt="Three-column BioRender-style open-canvas mechanism figure rendered by bio-vector-kit" width="100%" />
  <br />
  <em><b>New in v0.5.0:</b> Three-column open-canvas mechanism template (<a href="./templates/open-canvas-mechanism.mjs">reproduce in 1 command</a>) — composed from our <b>300 unified matte-pastel BioRender-style pure-vector SVGs</b> (<code>lancet-core</code>, Apache-2.0) + 2.5D procedural connectors. 100% native editable SVG, <b>0-bitmap print PDF</b> &amp; 600 DPI PNG.</em>
</p>

---

<a id="english"></a>

## English

> **Stop letting AI generate blurry raster diagrams with garbled labels or mismatched third-party clip art.**  
> `bio-vector-kit` equips **Claude Code, OpenAI Codex, Cursor, Claude Desktop, VS Code, and T3 Code** with **300 unified matte-pastel BioRender-style pure-vector flagship SVGs** (`lancet-core`, 49 bundled offline + 251 auto-cached from free GitHub Releases, locked as the default search scope for consistent publication style), **9,078 external open-access medical-illustrator fallback SVGs** (opt-in via `includeExternal: true`), **2.5D procedural bio-layout brushes** (phospholipid bilayers, transmembrane channels, swallowtail arrows, particle streams, magnifier cones, callouts), **one-click journal palette harmonization**, and **automated typography & 0-bitmap PDF QA**.  
> <sub>[切换到简体中文 ↓](#chinese)</sub>

### Why `bio-vector-kit`?

| Dimension | BioRender (Paid SaaS) | AI Image Generators | Raw LLM Hand-Coded SVG | **`bio-vector-kit`** |
| :--- | :--- | :--- | :--- | :--- |
| **Cost & Watermarks** | Paid subscription for publication license | API credits; watermark/quality drift | Free | **100% Free & Open Source (Apache-2.0)** |
| **Visual Fidelity** | High (curated medical art) | High painterly look, **garbled text & artifacts** | Poor on complex organs/mice/cells | **300 unified BioRender-style pure-vector SVGs + 2.5D connectors** |
| **Editability** | Locked in web canvas | Flat uneditable PNG pixels | Editable XML | **Native SVG, 0-Bitmap Vector PDF, 600 DPI PNG & Illustrator `.ai`** |
| **Offline & Footprint** | Cloud | Cloud | None | **49 core SVGs bundled offline** + **4 MB** auto-cached 300-icon flagship pack |
| **Publication Compliance** | Requires active paid license ID | Unclear training provenance | Safe | **100% Apache-2.0 Core + Open Fallback Licenses** + **auto attribution** |

### Built-In BioRender-Style Templates (`bio_list_templates` / `biofig templates`)

Just like BioRender's template library, `bio-vector-kit` ships **5 visually verified, 100% offline standalone true-vector templates** that AI agents can inspect (`bio_get_template`) and customize in seconds:

| Template ID | Best For | Built-In Showcase |
| :--- | :--- | :--- |
| `open-canvas-mechanism` | Multi-stage 3-column open-canvas mechanism & combination therapy | Shown in hero banner above ([source](./templates/open-canvas-mechanism.mjs)) |
| `two-panel-comparison` | Untreated vs. intervention mechanisms (`a \| b`) | [source](./examples/tme-immunotherapy-demo.mjs) |
| `intracellular-signaling` | GPCR/RTK, phosphorylation P-tags, gene promoter, mRNA & translation | [source](./templates/intracellular-signaling.mjs) |
| `organ-to-microenvironment` | Macro organ / animal model → circular magnifier zoom → cellular niche | [source](./templates/organ-to-microenvironment.mjs) |
| `experimental-workflow` | 4-step preclinical / multi-omics grant & Methods roadmap | [source](./templates/experimental-workflow.mjs) |

<p align="center">
  <img src="./docs/assets/tme-immunotherapy-demo.png" alt="Two-Panel TME Immunotherapy Comparison Template" width="98%" />
</p>
<p align="center">
  <img src="./docs/assets/templates/intracellular-signaling.png" alt="Intracellular Signaling Template" width="49%" />
  <img src="./docs/assets/templates/organ-to-microenvironment.png" alt="Organ to Microenvironment Zoom Template" width="49%" />
</p>
<p align="center">
  <img src="./docs/assets/templates/experimental-workflow.png" alt="Experimental Workflow Template" width="98%" />
</p>

### Visual Asset Picking (Zero Blind Guessing)

Before composing a figure, your AI agent searches **300 unified BioRender-style `lancet-core` SVGs by default** in English or Chinese (plus **9,078 external open-source fallback SVGs** via `includeExternal: true`) and renders a numbered **Visual Contact Sheet** harmonized to your target journal palette (*BioRender Classic*, *Nature Reviews*, *Cell*, *NSFC Grant*, or *Grayscale*):

<p align="center">
  <img src="./docs/assets/preview-contact-sheet.png" alt="Visual contact sheet with BioRender palette harmonization" width="92%" />
</p>

### Quick Install

**Prerequisites:** **Node.js >= 22** (zero `npm install` runtime dependencies) and **Google Chrome, Chromium, or Microsoft Edge**.

#### Option 1 — Install from npm (Recommended — macOS / Linux / Windows)
```bash
npm install -g bio-vector-kit
biofig setup
```
Or run directly with zero install via **npx** (listed on the [Official MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.LancetStudio/bio-vector-kit) as `io.github.LancetStudio/bio-vector-kit`):
```bash
npx -y bio-vector-kit
```
`biofig setup` installs the portable `biorender-vector-composer` Agent Skill into `~/.agents/skills/` & `~/.claude/skills/` and registers the MCP server into detected AI clients (backing up any existing JSON config before modifying). Preview first with `biofig setup --dry-run`.

#### Option 2 — Claude Code Plugin Marketplace (Skill + MCP in 2 Commands)
```bash
/plugin marketplace add LancetStudio/bio-vector-kit
/plugin install bio-vector-kit@bio-vector-kit
```

#### Option 3 — Google Gemini CLI Official Extension (1 Command)
```bash
gemini extensions install https://github.com/LancetStudio/bio-vector-kit
```

#### Option 4 — One-Line Shell Installer (macOS / Linux, No npm Publish Wait)
```bash
curl -fsSL https://raw.githubusercontent.com/LancetStudio/bio-vector-kit/main/install.sh | bash
biofig setup
```

#### Option 5 — Agent Skills CLI (`skills.sh`)
```bash
npx skills add LancetStudio/bio-vector-kit
```

#### Option 6 — Clone & Run Directly (Zero Install)
```bash
git clone https://github.com/LancetStudio/bio-vector-kit.git
cd bio-vector-kit
node ./bin/biofig.mjs doctor
node ./bin/biofig.mjs render ./examples/tme-immunotherapy-demo.mjs --standalone --out ./out
```

### Connect to Any AI Client (Local & Cloud)

| AI Platform | Integration Mode | Setup |
| :--- | :--- | :--- |
| **Claude Code** | Official Plugin Marketplace (`.claude-plugin/`) | `/plugin marketplace add LancetStudio/bio-vector-kit` |
| **Google Gemini CLI** | Official Extension (`gemini-extension.json`) | `gemini extensions install https://github.com/LancetStudio/bio-vector-kit` |
| **OpenAI Codex CLI** | Local stdio MCP + `skills/` | `biofig setup` or `codex mcp add` |
| **Cursor / VS Code / Windsurf / Claude Desktop / T3 Code / Antigravity** | Local stdio MCP (`server.json` / `smithery.yaml`) | `biofig setup` or paste MCP JSON below |
| **ChatGPT (Custom GPT Actions / Connectors)** | Remote OpenAPI 3.1 (`/openapi.json`) or Streamable HTTP MCP (`/mcp`) | `biofig serve` or `docker compose up -d` |
| **Claude.ai (Web / Mobile)** | Remote Streamable HTTP MCP (`/mcp`) | `biofig serve` or `docker compose up -d` |
| **Dify / Coze / FastGPT / n8n** | Import `/openapi.json` or Remote MCP (`/mcp`) | `biofig serve` or `docker compose up -d` |

#### Try & Inspect on Glama

Browse `bio-vector-kit`'s MCP tools, inspect its quality score, and test it online using [Glama MCP Inspector](https://glama.ai/mcp/inspector) via the [Glama MCP Server listing](https://glama.ai/mcp/servers/LancetStudio/bio-vector-kit):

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

### Try Asking Your AI Right Away

> *"Use `bio-vector-kit` to draw a two-panel BioRender-style mechanism figure comparing untreated tumor immune evasion vs. anti-PD-1 cytotoxic killing. Preview candidate immune cell SVGs first, harmonize to the `biorender` palette, render 600 DPI PNG + editable SVG + PDF, and visually check that no text overlaps."*

### MCP Tools (8 Local / 6 Remote by Default) & CLI Reference

| MCP Tool | CLI Equivalent | Availability | What It Does |
| :--- | :--- | :--- | :--- |
| `bio_catalog_stats` | `biofig stats` | Local + Remote | Inspect indexed vector counts, themes, and runtime status |
| `bio_search_assets` | `biofig search "<query>" [--include-external]` | Local + Remote | Bilingual (EN/ZH) search across 300 unified `lancet-core` SVGs by default (+ 9,078 external fallback) |
| `bio_preview_assets` | `biofig preview <id1> <id2>` | Local + Remote | Generate a numbered contact-sheet PNG with live palette harmonization |
| `bio_list_templates` | `biofig templates` | Local + Remote | List the 5 visually verified BioRender-style starter templates |
| `bio_get_template` | `biofig template <id>` | Local + Remote | Fetch full starter script source for any built-in template |
| `bio_render_figure` | `biofig render <fig.mjs>` | Local + Remote | Render true-vector `.svg`, `.pdf`, 600 DPI `.png`, thumbnail, QA & attributions |
| `bio_sync_assets` | `biofig sync [--download-all]` | Local *(opt-in Remote)* | Refresh upstream URL index (~10 s) or pre-download all SVGs for offline work |
| `bio_open_illustrator` | `biofig open-ai <fig.svg>` | Local (macOS) | Open `.svg` directly in Adobe Illustrator as editable vector layers |
| — | `biofig doctor` / `biofig setup` | CLI | Diagnose Node/Chrome/proxy setup & auto-configure AI clients |

**Built-In Journal Color Themes (`palettes/themes.json`)**: `biorender` (BioRender Classic) · `nature` (Nature Reviews) · `cell` (Cell Graphical Abstract) · `nsfc` (NSFC Grant Clean) · `grayscale` (Print Monochrome) — plus per-asset `tint: "#hex"` monochrome shading that preserves 2.5D gradients.

### Open-Access Asset Sources

Zero third-party SVG binaries are committed to Git. `bio-vector-kit` ships **49 bundled offline original Lancet Studio `lancet-core` pure-vector SVGs** (`core-assets/`, Apache-2.0, powering all 5 built-in templates with zero network) plus **251 additional flagship `lancet-core` SVGs** auto-cached from the free `4.0 MB` GitHub Release pack (`lancet-core-300.tar.gz`) via a zero-dependency pure-Node safe tar.gz extractor. Default search locks strictly to these **300 unified BioRender-style SVGs**; for niche long-tail items, pass `includeExternal: true` (`--include-external`) to access **9,078 lazily indexed external open-access SVGs**:

| Source | Indexed SVGs | License |
| :--- | ---: | :--- |
| **[Lancet Core (`lancet-core`)](./ASSETS_COMPLIANCE.md)** *(default search; 49 offline + 251 auto-cached)* | **300** | **Apache-2.0** |
| **[Bioicons](https://github.com/duerrsimon/bioicons)** *(opt-in external fallback)* | 2,830 | CC0 / MIT / CC BY |
| **[Reactome Icon Library](https://reactome.org/icon-lib)** *(opt-in external fallback)* | 2,571 | CC BY 4.0 |
| **[DBCLS TogoTV](https://togotv.dbcls.jp/en/pics.html)** *(opt-in external fallback)* | 2,105 | CC BY 4.0 |
| **[NIH / NIAID BioArt Source](https://bioart.niaid.nih.gov)** *(opt-in external fallback)* | 1,572 | Public Domain |
| **[Servier Medical Art](https://smart.servier.com)** *(optional local PPTX→SVG adapter)* | On-demand | CC BY 4.0 |

Every render automatically outputs exact required attributions in `manifest.json`. See [ASSETS_COMPLIANCE.md](./ASSETS_COMPLIANCE.md) for publication guidelines and private Cloudflare R2 / S3 mirror instructions.

### FAQ

- **Behind an HTTP(S) proxy?** `biofig` automatically activates Node 24 `--use-env-proxy` whenever `HTTPS_PROXY` / `HTTP_PROXY` is set.
- **Want 100% offline usage?** Run `biofig sync --download-all` once, or archive your local cache with `biofig pack-mirror` to restore across your own machines via `BIO_VECTOR_MIRROR_URL`.
- **Why does every SVG stay cleanly styled when combining 15 icons?** Our normalizer automatically strips `ns0:` XML namespace prefixes (common in NIH BioArt SVGs) and scopes every `id`, `url(#...)`, and `<style>` CSS class (`.cls-1`, `.st0`) per instance so embedded Illustrator SVGs never collide.

### Citation & Academic Mention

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

### License & Trademarks

Self-authored code in this repository is licensed under the **Apache License, Version 2.0 (`Apache-2.0`)**. See [LICENSE](./LICENSE), [NOTICE](./NOTICE), and [SECURITY.md](./SECURITY.md).

In accordance with **Apache License 2.0 Section 6**, this license covers **source code only** and does **not** grant permission to use the **Lancet Studio** name/logo, official **bio-vector-kit** brand marks, or official icons; third-party forks or redistributions must use distinct branding and retain required notices — see [TRADEMARKS.md](./TRADEMARKS.md). Contributions are warmly welcomed under `Apache-2.0` (no CLA required) — see [CONTRIBUTING.md](./CONTRIBUTING.md).

<sub>[↑ Back to top](#bio-vector-kit) · [切换到简体中文 ↓](#chinese)</sub>

---

<a id="chinese"></a>

## 简体中文

> **告别 AI 生图文字乱码、不能改字、放大发糊，也告别不同开源素材画风杂乱与 BioRender 高额订阅。**  
> `bio-vector-kit` 为 **Claude Code、OpenAI Codex、Cursor、Claude Desktop、VS Code、T3 Code** 内置了 **300 个统一哑光柔彩 BioRender 风格的原创纯矢量旗舰素材**（`lancet-core`，49 件随包离线秒用 + 251 件从免费 GitHub Release 自动按需缓存，默认锁定搜索保证全图画风统一）＋ **9,078 个开源长尾医学矢量库**（`includeExternal: true` 按需兜底）＋ **2.5D 程序化生物连接与排版引擎**（磷脂双分子层、穿孔素孔道、燕尾曲线箭头、细胞因子微球流、放大镜光锥、标引线）＋ **自动防重叠与 0 位图 PDF 质检**。  
> <sub>[↑ Switch to English](#english)</sub>

### 为什么选择 `bio-vector-kit`？

| 维度 | BioRender（付费订阅） | AI 绘图大模型 | 纯让 AI 手写 SVG 路径 | **`bio-vector-kit`** |
| :--- | :--- | :--- | :--- | :--- |
| **费用与水印** | 投稿须持续付费买许可 | 按次收费，偶发幻觉 | 免费 | **100% 免费开源（Apache-2.0）** |
| **视觉质感** | 专业医学插画 | 质感好，但**文字乱码、结构失真** | 复杂器官/小鼠/细胞易画崩 | **300 件统一哑光柔彩纯矢量素材 + 2.5D 连接件** |
| **二次编辑** | 锁死在网页端 | 死位图，改一个字都难 | 可编辑 XML | **真矢量 SVG、0 位图矢量 PDF、600 DPI PNG、一键进 Illustrator `.ai`** |
| **离线与体积** | 云端 | 云端 | 无 | **49 件核心随包离线** + **4.0 MB** 免费旗舰包按需自动缓存 |
| **发论文合规** | 需附付费 License 编号 | 版权与审稿风险 | 安全 | **核心库 100% Apache-2.0 + 开源兜底协议** + **自动生成致谢清单** |

### 内置 5 套 BioRender 级模板库（`bio_list_templates` / `biofig templates`）

和 BioRender 一样，工具包内置了 **5 套经视觉验收、100% 离线零网络依赖的真矢量经典骨架模板**，AI 可直接调用 `bio_get_template` 拿来改字换图，大幅提升一次成图成功率：

| 模板 ID | 适用科研场景 | 源码 |
| :--- | :--- | :--- |
| `open-canvas-mechanism` | 三栏开放画布机制与联合干预全景图（v0.5.0 新增） | 见顶部主图（[源码](./templates/open-canvas-mechanism.mjs)） |
| `two-panel-comparison` | 左右对照机制图（`a \| b` 对照 vs 干预） | [源码](./examples/tme-immunotherapy-demo.mjs) |
| `intracellular-signaling` | 胞内信号通路（7-TM 受体、磷酸化 P 标签、基因启动子、mRNA 与核糖体翻译） | [源码](./templates/intracellular-signaling.mjs) |
| `organ-to-microenvironment` | 跨尺度宏观器官/实验鼠 → 放大镜微环境剖面 → 细胞互作 | [源码](./templates/organ-to-microenvironment.mjs) |
| `experimental-workflow` | 4 步实验技术路线 / 基金标书与 Methods 流程图 | [源码](./templates/experimental-workflow.mjs) |

### 极速安装

**环境要求**：**Node.js >= 22**（零 `npm install` 第三方包依赖）＋ 本机已安装 **Chrome / Chromium / Edge**。

- **方式 1（npm 全平台推荐）**：
  ```bash
  npm install -g bio-vector-kit
  biofig setup
  ```
  或免安装直接用 `npx -y bio-vector-kit`（已正式上架 [Official MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.LancetStudio/bio-vector-kit)，编号 `io.github.LancetStudio/bio-vector-kit`）。`biofig setup` 会自动安装 `biorender-vector-composer` Skill 并配置检测到的 AI 客户端（修改前自动备份 `.bak`，可先跑 `biofig setup --dry-run` 预览）。
- **方式 2（Claude Code 插件市场）**：`/plugin marketplace add LancetStudio/bio-vector-kit` → `/plugin install bio-vector-kit@bio-vector-kit`
- **方式 3（Google Gemini CLI 官方扩展）**：`gemini extensions install https://github.com/LancetStudio/bio-vector-kit`
- **方式 4（一键 Shell 安装）**：`curl -fsSL https://raw.githubusercontent.com/LancetStudio/bio-vector-kit/main/install.sh | bash && biofig setup`
- **方式 5（Agent Skills CLI）**：`npx skills add LancetStudio/bio-vector-kit`
- **方式 6（克隆仓库免安装）**：`git clone https://github.com/LancetStudio/bio-vector-kit.git && cd bio-vector-kit && node ./bin/biofig.mjs doctor`

### 全生态 AI 客户端接入矩阵（本地 + 云端）

| AI 平台 | 接入形态 | 怎么装 |
| :--- | :--- | :--- |
| **Claude Code** | 官方插件市场（`.claude-plugin/`） | `/plugin marketplace add LancetStudio/bio-vector-kit` |
| **Google Gemini CLI** | 官方扩展（`gemini-extension.json`） | `gemini extensions install https://github.com/LancetStudio/bio-vector-kit` |
| **OpenAI Codex CLI** | 本地 stdio MCP + `skills/` | `biofig setup` 或 `codex mcp add` |
| **Cursor / VS Code / Windsurf / Claude Desktop / T3 Code / Antigravity** | 本地 stdio MCP（`server.json` / `smithery.yaml`） | `biofig setup` 或贴入上方 MCP JSON |
| **ChatGPT / Claude.ai（网页与手机）/ Dify / Coze / FastGPT / n8n** | 远程 OpenAPI 3.1（`/openapi.json`）或 Streamable HTTP MCP（`/mcp`） | `biofig serve` 或 `docker compose up -d` |

> 各客户端具体配置命令、Docker 一键部署与 [Glama MCP Inspector](https://glama.ai/mcp/servers/LancetStudio/bio-vector-kit) 见上方对应折叠区。

### 装完怎么让 AI 画图？（直接复制下面提示词）

> “请使用 `bio-vector-kit` 帮我画一张 BioRender 风格的双面板机制图（左侧对照、右侧干预）：展示肿瘤微环境中 M2 巨噬细胞抑制 CD8+ T 细胞，以及 PD-1 阻断后穿孔素/颗粒酶 B 诱导线粒体损伤和肿瘤凋亡。先搜本地开源矢量素材并生成联系表挑图，统一到 `biorender` 色板，输出可编辑 `.svg`、印刷级 `.pdf` 和 600 DPI `.png`，并视觉检查确保零重叠。”

### MCP 工具（本地 8 个 / 远程默认 6 个）与 CLI 命令

| MCP 工具名 | CLI 命令 | 适用模式 | 功能说明 |
| :--- | :--- | :--- | :--- |
| `bio_catalog_stats` | `biofig stats` | 本地 + 远程 | 查看索引素材数量、配色主题及运行环境状态 |
| `bio_search_assets` | `biofig search "巨噬细胞" [--include-external]` | 本地 + 远程 | 中英文检索 300 件统一 BioRender 旗舰库（默认锁定）＋ 9,078 外部开源兜底 |
| `bio_preview_assets` | `biofig preview <id1> <id2>` | 本地 + 远程 | 生成带编号与配色预览的联系表 PNG，辅助 AI 挑图 |
| `bio_list_templates` | `biofig templates` | 本地 + 远程 | 列出 5 套内置 BioRender 级真矢量模板 |
| `bio_get_template` | `biofig template <id>` | 本地 + 远程 | 获取指定模板的完整可定制源码 |
| `bio_render_figure` | `biofig render <fig.mjs>` | 本地 + 远程 | 渲染真矢量 `.svg`、`.pdf`、600 DPI `.png`、缩略图、防重叠质检与版权致谢清单 |
| `bio_sync_assets` | `biofig sync [--download-all]` | 本地 *（远程按需开启）* | 刷新 9,000+ 官方直链索引（~10 秒）或全量预下载供完全离线使用 |
| `bio_open_illustrator` | `biofig open-ai <fig.svg>` | 仅本地 macOS | 一键在 Adobe Illustrator 中无损打开为可编辑图层与真字体 |
| — | `biofig doctor` / `biofig setup` | CLI | 环境自检 / 一键配置多端 AI 客户端 |

### 开源合法素材库与常见问题

- **素材合规**：本仓库仅含自研代码与 **49 件随包离线原创 `lancet-core` 纯矢量核心素材**（Apache-2.0），其余 **251 件旗舰素材**通过免费 GitHub Release（`lancet-core-300.tar.gz`，`4.0 MB`）自动按需安全解压缓存，覆盖 13 大学科且默认锁定搜索；另内置 427 KB 外部开源直链索引（Bioicons 2,830 / Reactome 2,571 / DBCLS TogoTV 2,105 / NIH BioArt 1,572），可通过 `includeExternal: true` 按需兜底，每次出图自动生成 `manifest.json` 致谢清单，详见 [ASSETS_COMPLIANCE.md](./ASSETS_COMPLIANCE.md)。
- **国内网络/代理**：只要设置了 `HTTPS_PROXY` / `HTTP_PROXY`，`biofig` 会自动启用 Node 24 `--use-env-proxy`；Bioicons 默认走 jsDelivr CDN。
- **完全离线与多机同步**：跑一次 `biofig sync --download-all`，可用 `biofig pack-mirror` 打包上传私有 Cloudflare R2 / S3 桶，新设备设 `BIO_VECTOR_MIRROR_URL` 一行秒恢复。
- **SVG 混拼防串色**：内置清洗器自动剥离 NIH BioArt 的 `ns0:` 前缀，并对每个图标的 `id`、`url(#...)` 及 `.cls-1` / `.st0` CSS 类名做独立命名空间隔离。

### 论文引用与开源协议

- **100% 纯净无水印**：生成的图面不含任何底注或角标。论文/基金引用可直接复制上方英文区 BibTeX 或点击右侧 **Cite this repository**（[`CITATION.cff`](./CITATION.cff)，Zenodo DOI：`10.5281/zenodo.25887985`）。
- **协议与商标**：本仓库自研代码采用 **Apache License 2.0（`Apache-2.0`）** 开源（[LICENSE](./LICENSE) · [NOTICE](./NOTICE) · [SECURITY.md](./SECURITY.md)）。依据 Apache-2.0 第 6 条，协议**仅适用于源代码**，不授权 **Lancet Studio** 名称与 Logo 及 **bio-vector-kit** 官方标识（详见 [TRADEMARKS.md](./TRADEMARKS.md)）；欢迎提交 Pull Request 共建，无需签署书面 CLA（详见 [CONTRIBUTING.md](./CONTRIBUTING.md)）。

<sub>[↑ 返回顶部](#bio-vector-kit) · [↑ Switch to English](#english)</sub>
