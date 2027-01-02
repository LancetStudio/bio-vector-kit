# Contributing to bio-vector-kit / 参与贡献

Thank you for helping build an open, license-clean, publication-grade scientific illustration toolkit for AI agents and researchers! Pull requests, new open asset adapters, journal palettes, figure templates, and bug fixes are **warmly welcome**.

欢迎参与 `bio-vector-kit` 的共建！无论是新增开源生物图标源、期刊配色方案、机制图模板、中英文检索同义词，还是修复 Bug 与完善测试，都非常欢迎直接提 Pull Request。

## Ground Rules / 基本原则

1. **Zero proprietary asset scraping / 严禁抓取闭源付费素材**: Never add scrapers, extractors, or reverse-engineered icon dumps from BioRender or any other closed commercial platform.
2. **No third-party SVG binaries in Git / 仓库不提交第三方 SVG 文件**: Keep this repository strictly code, schemas, palettes, documentation, and compliant upstream sync adapters. Downloaded assets live outside Git in `BIO_VECTOR_HOME` (`~/.bio-vector-kit`).
3. **Zero runtime dependency discipline / 零第三方运行时依赖**: Core CLI and MCP server should rely only on standard Node.js >= 22 built-ins so anyone can clone and run with zero `npm install` friction.
4. **Always run tests before opening a PR / 提交前运行冒烟测试**:
   ```bash
   node ./test/smoke.mjs
   ```

## Great Ways to Contribute / 推荐贡献方向

- **New open-access biomedical asset adapters** under `src/sync/<source-name>.mjs` (see steps below).
- **Journal color themes** in `palettes/themes.json` (e.g., *Lancet*, *NEJM*, *JAMA*, colorblind-safe Okabe–Ito variants).
- **Standalone true-vector figure templates** under `templates/` (clinical trial consort diagrams, scRNA-seq pipelines, structural biology motifs, etc.).
- **Bilingual search synonyms & anatomical terms** in `src/catalog.mjs`.

## Adding a New Open-Access Biomedical Asset Source

1. Verify the upstream source uses a permissive open license (**Public Domain, CC0, MIT, Apache-2.0, or CC BY 4.0**) and permits automated or archive downloads.
2. Add an adapter under `src/sync/<source-name>.mjs` exporting `sync<Name>({ limit, log })` that normalizes each SVG via `normalizeSvg()` and populates `id`, `source`, `name`, `category`, `license`, `attribution`, `viewBox`, `aspect`, `hasRaster`, and `tags`.
3. Register the adapter in `src/sync/index.mjs` and document its license and attribution format in `ASSETS_COMPLIANCE.md`.

## Licensing & Brand Boundaries (No CLA Required)

- Self-authored code is licensed under the **Apache License, Version 2.0 (`Apache-2.0`)** (see [LICENSE](./LICENSE) and [NOTICE](./NOTICE)).
- Under **Section 5 of the Apache License 2.0**, contributions submitted via Pull Request are automatically licensed under Apache-2.0 — **no separate written CLA is required**.
- Merged contributors are credited in release notes and acknowledgments.
- Use of the **Lancet Studio** name/logo, **bio-vector-kit** brand marks, and official icons is governed by [TRADEMARKS.md](./TRADEMARKS.md).
