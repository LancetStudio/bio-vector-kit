<div align="center">

# bio-vector-kit

**给 AI Agent 用的 BioRender 级真矢量科研绘图插件（MCP Server + Agent Skill + CLI）**

[English](./README.md) · [简体中文](./README_ZH.md)

[![CI](https://github.com/LancetStudio/bio-vector-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/LancetStudio/bio-vector-kit/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/bio-vector-kit.svg?color=cb3837&logo=npm)](https://www.npmjs.com/package/bio-vector-kit)
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25887985.svg)](https://doi.org/10.5281/zenodo.25887985)
[![MCP Registry](https://img.shields.io/badge/MCP_Registry-已上架-6B5CE7)](https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.LancetStudio/bio-vector-kit)
[![Glama MCP](https://img.shields.io/badge/Glama-已收录-111827)](https://glama.ai/mcp/servers/LancetStudio/bio-vector-kit)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](./LICENSE)
[![Node.js >= 22](https://img.shields.io/badge/Node.js-%3E%3D22-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Zero Dependencies](https://img.shields.io/badge/零第三方依赖-0-brightgreen)](#极速安装)
[![Open Vectors](https://img.shields.io/badge/开源生物医学矢量-9%2C078-4A90A4)](#开源合法素材库)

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
| **费用与水印** | 投稿须持续付费买许可 | 按次收费，偶发幻觉 | 免费 | **100% 免费开源（Apache-2.0）** |
| **视觉质感** | 专业医学插画 | 质感好，但**文字乱码、结构失真** | 复杂器官/小鼠/细胞易画崩 | **真实插画师 SVG + 统一柔和期刊配色** |
| **二次编辑** | 锁死在网页端 | 死位图，改一个字都难 | 可编辑 XML | **真矢量 SVG、矢量 PDF、600 DPI PNG、一键进 Illustrator `.ai`** |
| **硬盘占用** | 云端 | 云端 | 无 | **0 MB 预下载**（内置 427 KB 索引，按需拉取并缓存） |
| **发论文合规** | 需附付费 License 编号 | 版权与审稿风险 | 安全 | **100% 合法开源协议**（公版/CC0/MIT/CC BY）+ **自动生成致谢清单** |

---

## 内置 4 套 BioRender 级模板库（`bio_list_templates` / `biofig templates`）

和 BioRender 一样，工具包内置了 **4 套经视觉验收、零外部依赖的真矢量经典骨架模板**，AI 可直接调用 `bio_get_template` 拿来改字换图，大幅提升一次成图成功率：

| 模板 ID | 适用科研场景 | 源码 |
| :--- | :--- | :--- |
| `two-panel-comparison` | 左右对照机制图（`a \| b` 对照 vs 干预） | 见顶部主图（[源码](./examples/tme-immunotherapy-demo.mjs)） |
| `intracellular-signaling` | 胞内信号通路（7-TM 受体、磷酸化 P 标签、基因启动子、mRNA 与核糖体翻译） | [源码](./templates/intracellular-signaling.mjs) |
| `organ-to-microenvironment` | 跨尺度宏观器官/实验鼠 → 放大镜微环境剖面 → 细胞互作 | [源码](./templates/organ-to-microenvironment.mjs) |
| `experimental-workflow` | 4 步实验技术路线 / 基金标书与 Methods 流程图 | [源码](./templates/experimental-workflow.mjs) |

<p align="center">
  <img src="./docs/assets/templates/intracellular-signaling.png" alt="胞内信号通路模板" width="49%" />
  <img src="./docs/assets/templates/organ-to-microenvironment.png" alt="器官到微环境放大模板" width="49%" />
</p>
<p align="center">
  <img src="./docs/assets/templates/experimental-workflow.png" alt="实验技术路线模板" width="98%" />
</p>

---

## AI “用眼睛挑图”：统一配色视觉联系表

画图前，AI 可以用中英文秒搜 **9,078 个开源医学矢量图标**，一键生成统一到目标期刊色板（*BioRender Classic* / *Nature Reviews* / *Cell* / *国自然 NSFC* / *黑白印刷*）的编号联系表，挑出画风最搭的元件后再拼图：

<p align="center">
  <img src="./docs/assets/preview-contact-sheet.png" alt="BioRender 配色统一联系表" width="92%" />
</p>

---

## 极速安装

**环境要求**：**Node.js >= 22**（零 `npm install` 第三方包依赖）＋ 本机已安装 **Chrome / Chromium / Edge**。

### 方式 1：通过 npm 一行安装并自动接入全部 AI 客户端（全平台推荐）
```bash
npm install -g bio-vector-kit
biofig setup
```
或者完全免安装，直接通过 **npx** 启动 MCP 服务（已正式上架 [Official MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.LancetStudio/bio-vector-kit)，编号 `io.github.LancetStudio/bio-vector-kit`）：
```bash
npx -y bio-vector-kit
```
`biofig setup` 会自动将 `biorender-vector-composer` Skill 安装到 `~/.agents/skills/` 与 `~/.claude/skills/`，并自动向检测到的 AI 客户端注册 MCP（修改任何已有 JSON 配置前会自动生成 `.bak` 备份；可先运行 `biofig setup --dry-run` 预览）。

### 方式 2：Claude Code 插件市场（2 条命令装齐 Skill + MCP）
```bash
/plugin marketplace add LancetStudio/bio-vector-kit
/plugin install bio-vector-kit@bio-vector-kit
```

### 方式 3：Google Gemini CLI 官方扩展（1 条命令）
```bash
gemini extensions install https://github.com/LancetStudio/bio-vector-kit
```

### 方式 4：一键 Shell 安装脚本（macOS / Linux）
```bash
curl -fsSL https://raw.githubusercontent.com/LancetStudio/bio-vector-kit/main/install.sh | bash
biofig setup
```

### 方式 5：Agent Skills 标准 CLI（`skills.sh`）
```bash
npx skills add LancetStudio/bio-vector-kit
```

### 方式 6：克隆仓库免安装直接跑
```bash
git clone https://github.com/LancetStudio/bio-vector-kit.git
cd bio-vector-kit
node ./bin/biofig.mjs doctor
node ./bin/biofig.mjs render ./examples/tme-immunotherapy-demo.mjs --standalone --out ./out
```

---

## 全生态 AI 客户端接入矩阵（本地 + 云端）

| AI 平台 | 接入形态 | 怎么装 |
| :--- | :--- | :--- |
| **Claude Code** | 官方插件市场（`.claude-plugin/`） | `/plugin marketplace add LancetStudio/bio-vector-kit` |
| **Google Gemini CLI** | 官方扩展（`gemini-extension.json`） | `gemini extensions install https://github.com/LancetStudio/bio-vector-kit` |
| **OpenAI Codex CLI** | 本地 stdio MCP + `skills/` | `biofig setup` 或 `codex mcp add` |
| **Cursor / VS Code / Windsurf / Claude Desktop / T3 Code / Antigravity** | 本地 stdio MCP（`server.json` / `smithery.yaml`） | `biofig setup` 或贴入下方 MCP JSON |
| **ChatGPT（Custom GPT Actions / Connectors）** | 远程 OpenAPI 3.1（`/openapi.json`）或 HTTP MCP（`/mcp`） | `biofig serve` 或 `docker compose up -d` |
| **Claude.ai（网页 / 手机 App）** | 远程 Streamable HTTP MCP（`/mcp`） | `biofig serve` 或 `docker compose up -d` |
| **Dify / Coze / FastGPT / n8n** | 导入 `/openapi.json` 或远程 MCP（`/mcp`） | `biofig serve` 或 `docker compose up -d` |

### 在 Glama 在线浏览与检测

也可以直接在 [Glama MCP 目录页面](https://glama.ai/mcp/servers/LancetStudio/bio-vector-kit) 查看 `bio-vector-kit` 的工具清单与评分，并通过 [MCP Inspector](https://glama.ai/mcp/inspector) 在线测试：

<a href="https://glama.ai/mcp/servers/LancetStudio/bio-vector-kit">
  <img width="380" height="200" src="https://glama.ai/mcp/servers/LancetStudio/bio-vector-kit/badge" alt="bio-vector-kit MCP server" />
</a>

<details open>
<summary><b>Claude Code</b></summary>

```bash
# 免安装直接用 npx 接入：
claude mcp add -s user bio-vector-kit -- npx -y bio-vector-kit

# 或全局安装后使用 biofig：
claude mcp add -s user bio-vector-kit -- biofig mcp
```
</details>

<details>
<summary><b>OpenAI Codex CLI</b></summary>

```bash
codex mcp add bio-vector-kit -- npx -y bio-vector-kit
# 或全局安装后：
codex mcp add bio-vector-kit -- biofig mcp
```
</details>

<details>
<summary><b>Cursor / Claude Desktop / T3 Code / Antigravity / VS Code</b></summary>

在你的 MCP 配置文件（如 `~/.cursor/mcp.json` 或 `claude_desktop_config.json`）中加入：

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
<summary><b>云端 AI：ChatGPT Actions、Claude.ai 网页/手机版、Dify、Coze、n8n（远程 HTTP MCP + OpenAPI + Docker）</b></summary>

在自己的服务器或局域网主机上一行启动内置远程服务（零第三方 npm 依赖）：

```bash
# 方式 A：Node 直接启动
BIO_VECTOR_API_KEY="your-secret-token" \
PUBLIC_BASE_URL="https://biofig.yourdomain.com" \
node ./bin/biofig.mjs serve --host 0.0.0.0 --port 3845

# 方式 B：Docker Compose 一键部署（自带 Chromium 与字体库）
BIO_VECTOR_API_KEY="your-secret-token" \
PUBLIC_BASE_URL="https://biofig.yourdomain.com" \
docker compose up -d
```

服务提供两个标准接入地址：
- **Remote Streamable HTTP MCP**（接入 Claude.ai、ChatGPT Connectors、Cursor Remote MCP、n8n）：`https://biofig.yourdomain.com/mcp`
- **OpenAPI 3.1 Schema**（直接导入 ChatGPT Custom GPT Actions、Dify、Coze、FastGPT）：`https://biofig.yourdomain.com/openapi.json`
- **安全隔离**：远程模式支持 `BIO_VECTOR_API_KEY` 鉴权，严禁远程读取服务器任意路径（`figPath`/`outDir`），自动关闭本地 Illustrator 工具，并定时清理过期渲染文件。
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
| `bio_list_templates` / `bio_get_template` | `biofig templates` / `biofig template <id>` | 浏览并获取 4 套内置 BioRender 级真矢量机制/流程模板源码 |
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

## 论文引用与致谢建议

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25887985.svg)](https://doi.org/10.5281/zenodo.25887985)

本工具生成的每一张图都是 **100% 纯净无水印的出版级画布**，不会在图面上印任何底部注释或软件角标。

如果你使用 `bio-vector-kit` 绘制了论文、学位论文或基金申请书中的机制图/示意图，欢迎在正文的 **Methods（方法）**、**Acknowledgements（致谢）** 或 **References（参考文献）** 中引用（每次渲染的 `manifest.json` 都会自动生成可直接复制的 `citationSuggestion`，点击仓库右侧 **Cite this repository** 也可一键导出 BibTeX / APA，见 [`CITATION.cff`](./CITATION.cff)）：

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

## 开源协议与商标声明

本仓库全部自研代码采用 **Apache License 2.0（`Apache-2.0`）** 协议开源，详见 [LICENSE](./LICENSE) 与 [NOTICE](./NOTICE)。

依据 **Apache License 2.0 第 6 条**，本开源协议**仅适用于源代码**，**不授予**使用 **Lancet Studio** 名称与 Logo、**bio-vector-kit** 官方品牌标识及官方图标的许可；第三方分叉或再分发须替换为独立品牌并保留版权声明，详见 [TRADEMARKS.md](./TRADEMARKS.md)。非常欢迎提交 Pull Request 参与共建（无需签署书面 CLA），详见 [CONTRIBUTING.md](./CONTRIBUTING.md)。
