<div align="center">

# bio-vector-kit

**给 AI Agent 用的 BioRender 级真矢量科研绘图插件（MCP Server + Agent Skill + CLI）**

[English](./README.md) · [简体中文](./README_ZH.md)

[![CI](https://github.com/LancetStudio/bio-vector-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/LancetStudio/bio-vector-kit/actions/workflows/ci.yml)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](./LICENSE)
[![Node.js >= 22](https://img.shields.io/badge/Node.js-%3E%3D22-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Zero Dependencies](https://img.shields.io/badge/零第三方依赖-0-brightgreen)](#极速安装)
[![Open Vectors](https://img.shields.io/badge/开源生物医学矢量-9%2C078-4A90A4)](#开源合法素材库)
[![MCP Compatible](https://img.shields.io/badge/MCP-原生支持-6B5CE7)](#接入你的-ai-工具)

</div>

> **告别 AI 生图文字乱码、不能改字、放大发糊，也告别 BioRender 高额订阅与版权担忧。**  
> `bio-vector-kit` 让 **Claude Code、OpenAI Codex、Cursor、Claude Desktop、VS Code、T3 Code** 直接调用 **9,078 个开源医学插画师真矢量 SVG**（**零提前下载**，用到哪个自动秒拉并本地缓存）＋ **程序化生物刷子**（平滑磷脂双分子层曲线、穿孔素孔道、激活/抑制箭头、药丸标签）＋ **一键期刊色板统一** ＋ **自动文字防重叠质检**。

<p align="center">
  <img src="./docs/assets/tme-immunotherapy-demo.png" alt="bio-vector-kit 渲染的 BioRender 级真矢量机制图" width="100%" />
  <br />
  <em>上图 100% 由代码 + 开源医学插画师 SVG 直接生成（<a href="./examples/tme-immunotherapy-demo.mjs">一行命令复现</a>）——零 AI 位图痕迹，同时输出原生可编辑 SVG、印刷级矢量 PDF 与 600 DPI PNG。</em>
</p>

---

## 为什么选择 `bio-vector-kit`？

| 维度 | BioRender（付费订阅） | AI 绘图大模型 | 纯让 AI 手写 SVG 路径 | **`bio-vector-kit`** |
| :--- | :--- | :--- | :--- | :--- |
| **费用与水印** | 投稿须持续付费买许可 | 按次收费，偶发幻觉 | 免费 | **100% 免费开源（GPL-3.0）** |
| **视觉质感** | 专业医学插画 | 质感好，但**文字乱码、结构失真** | 复杂器官/小鼠/细胞易画崩 | **真实插画师 SVG + 统一柔和期刊配色** |
| **二次编辑** | 锁死在网页端 | 死位图，改一个字都难 | 可编辑 XML | **真矢量 SVG、矢量 PDF、600 DPI PNG、一键进 Illustrator `.ai`** |
| **硬盘占用** | 云端 | 云端 | 无 | **0 MB 预下载**（内置 427 KB 索引，按需拉取并缓存） |
| **发论文合规** | 需附付费 License 编号 | 版权与审稿风险 | 安全 | **100% 合法开源协议**（公版/CC0/MIT/CC BY）+ **自动生成致谢清单** |

---

## AI “用眼睛挑图”：统一配色视觉联系表

画图前，AI 可以用中英文秒搜 **9,078 个开源医学矢量图标**，一键生成统一到目标期刊色板（*BioRender Classic* / *Nature Reviews* / *Cell* / *国自然 NSFC* / *黑白印刷*）的编号联系表，挑出画风最搭的元件后再拼图：

<p align="center">
  <img src="./docs/assets/preview-contact-sheet.png" alt="BioRender 配色统一联系表" width="92%" />
</p>

---

## 极速安装

**环境要求**：**Node.js >= 22**（零 `npm install` 第三方包依赖）＋ 本机已安装 **Chrome / Chromium / Edge**。

### 方式 1：一行命令自动安装与环境自检（macOS / Linux，推荐）
```bash
curl -fsSL https://raw.githubusercontent.com/LancetStudio/bio-vector-kit/main/install.sh | bash
biofig setup
```
`biofig setup` 会自动将 `biorender-vector-composer` Skill 安装到 `~/.agents/skills/` 与 `~/.claude/skills/`，并自动向检测到的 AI 客户端注册 MCP（修改任何已有 JSON 配置前会自动生成 `.bak` 备份；可先运行 `biofig setup --dry-run` 预览）。

### 方式 2：Claude Code 插件市场（2 条命令装齐 Skill + MCP）
```bash
/plugin marketplace add LancetStudio/bio-vector-kit
/plugin install bio-vector-kit@bio-vector-kit
```

### 方式 3：通过 npm 从 GitHub 安装全局命令
```bash
npm install -g github:LancetStudio/bio-vector-kit
biofig doctor
```

### 方式 4：Agent Skills 标准 CLI（`skills.sh`）
```bash
npx skills add LancetStudio/bio-vector-kit
```

### 方式 5：克隆仓库免安装直接跑
```bash
git clone https://github.com/LancetStudio/bio-vector-kit.git
cd bio-vector-kit
node ./bin/biofig.mjs doctor
node ./bin/biofig.mjs render ./examples/tme-immunotherapy-demo.mjs --standalone --out ./out
```

---

## 接入你的 AI 工具

<details open>
<summary><b>Claude Code</b></summary>

```bash
# 已安装全局 biofig 命令：
claude mcp add -s user bio-vector-kit -- biofig mcp

# 或从本地克隆目录直接接入：
claude mcp add -s user bio-vector-kit -- node --use-env-proxy /你的路径/bio-vector-kit/src/mcp-server.mjs
```
</details>

<details>
<summary><b>OpenAI Codex CLI</b></summary>

```bash
codex mcp add bio-vector-kit -- biofig mcp
# 或从本地克隆目录接入：
codex mcp add bio-vector-kit -- node --use-env-proxy /你的路径/bio-vector-kit/src/mcp-server.mjs
```
</details>

<details>
<summary><b>Cursor / Claude Desktop / T3 Code / Antigravity / VS Code</b></summary>

在你的 MCP 配置文件（如 `~/.cursor/mcp.json` 或 `claude_desktop_config.json`）中加入：

```json
{
  "mcpServers": {
    "bio-vector-kit": {
      "command": "node",
      "args": [
        "--use-env-proxy",
        "/你的绝对路径/bio-vector-kit/src/mcp-server.mjs"
      ]
    }
  }
}
```
</details>

---

## 装完怎么让 AI 画图？（直接复制下面提示词）

装好插件后，你完全不需要懂代码，直接对 AI 说：

> “请使用 `bio-vector-kit` 帮我画一张 BioRender 风格的双面板机制图（左侧对照、右侧干预）：展示肿瘤微环境中 M2 巨噬细胞抑制 CD8+ T 细胞，以及 PD-1 阻断后穿孔素/颗粒酶 B 诱导线粒体损伤和肿瘤凋亡。先搜本地开源矢量素材并生成联系表挑图，统一到 `biorender` 色板，输出可编辑 `.svg`、印刷级 `.pdf` 和 600 DPI `.png`，并视觉检查确保零重叠。”

---

## 提供的 6 个 MCP 工具与 CLI 命令

| MCP 工具名 | CLI 命令 | 功能说明 |
| :--- | :--- | :--- |
| `bio_catalog_stats` | `biofig stats` | 查看索引素材数量、配色主题及运行环境状态 |
| `bio_search_assets` | `biofig search "巨噬细胞"` | 中英文语义检索 9,078 个开源生物医学 SVG |
| `bio_preview_assets` | `biofig preview <id1> <id2>` | 生成带编号与配色预览的联系表 PNG，辅助 AI 挑图 |
| `bio_render_figure` | `biofig render <fig.mjs>` | 渲染真矢量 `.svg`、`.pdf`、600 DPI `.png`、缩略图、防重叠质检与版权致谢清单 |
| `bio_sync_assets` | `biofig sync [--download-all]` | 刷新 9,000+ 官方直链索引（~10 秒）或全量预下载供完全离线使用 |
| `bio_open_illustrator` | `biofig open-ai <fig.svg>` | macOS 专属：一键在 Adobe Illustrator 中无损打开为可编辑图层与真字体 |
| — | `biofig doctor` / `biofig setup` | 环境自检 / 一键配置多端 AI 客户端 |

---

## 开源合法素材库

本仓库**不包含任何第三方图片文件**，仅内置 427 KB 官方直链索引；使用时自动从官方开源源按需拉取并缓存到本地 `~/.bio-vector-kit/assets/`：

| 素材来源 | 收录数量 | 开源协议 |
| :--- | ---: | :--- |
| **[Bioicons](https://github.com/duerrsimon/bioicons)**（含社区转换的 Servier 矢量） | 2,830 | CC0 / MIT / CC BY |
| **[Reactome Icon Library](https://reactome.org/icon-lib)**（官方实时 CDN） | 2,571 | CC BY 4.0 |
| **[DBCLS TogoTV](https://togotv.dbcls.jp/en/pics.html)**（日本官方生命科学图库） | 2,105 | CC BY 4.0 |
| **[NIH / NIAID BioArt Source](https://bioart.niaid.nih.gov)**（美国政府公版医学插画） | 1,572 | Public Domain（公版） |
| **[Servier Medical Art](https://smart.servier.com)** *（可选本地 PPTX→SVG 转换器）* | 按需 | CC BY 4.0 |

每次出图都会在 `manifest.json` 中自动列出所使用素材的准确致谢文本，投稿合规细节见 [ASSETS_COMPLIANCE.md](./ASSETS_COMPLIANCE.md)。

---

## 常见问题

- **国内网络/代理环境怎么用？** 只要终端或 MCP 环境设置了 `HTTPS_PROXY` / `HTTP_PROXY`，`biofig` 会自动启用 Node 24 `--use-env-proxy` 走代理；Bioicons 默认优先走全球 jsDelivr CDN，直连也极快。
- **如何跨设备秒恢复全套离线缓存？** 在一台电脑跑完 `biofig sync --download-all` 后，运行 `biofig pack-mirror` 打包上传到自己的私有 Cloudflare R2 / S3 桶，新设备配置 `BIO_VECTOR_MIRROR_URL` 一行秒恢复。
- **为什么混拼十几个不同来源的 SVG 不会串色或消失？** 内置清洗器会自动剥离 NIH BioArt 的 `ns0:` 命名空间前缀，并对每个 SVG 内部的 `id`、`url(#...)` 及 Illustrator 导出的 `.cls-1` / `.st0` CSS 类名做独立命名空间隔离。

## 开源协议

本仓库全部自研代码采用 **GNU GPL-3.0-or-later** 协议开源，详见 [LICENSE](./LICENSE)。
