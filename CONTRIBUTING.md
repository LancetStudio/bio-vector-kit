# Contributing to bio-vector-kit

Thank you for helping build an open, license-clean, publication-grade scientific illustration toolkit for AI agents and researchers!

## Ground Rules

1. **Zero proprietary asset scraping**: Never add scrapers, extractors, or reverse-engineered icon dumps from BioRender or any other closed commercial platform.
2. **No third-party SVG binaries in Git**: Keep this repository strictly code, schemas, palettes, documentation, and compliant upstream sync adapters. Downloaded assets live outside Git in `BIO_VECTOR_HOME` (`~/.bio-vector-kit`).
3. **Zero runtime dependency discipline**: Core CLI and MCP server should rely only on standard Node.js >= 22 built-ins so anyone can clone and run with zero `npm install` friction.
4. **Always run tests before opening a PR**:
   ```bash
   node ./test/smoke.mjs
   ```

## Adding a New Open-Access Biomedical Asset Source

1. Verify the upstream source uses a permissive open license (**Public Domain, CC0, MIT, Apache-2.0, or CC BY 4.0**) and permits automated or archive downloads.
2. Add an adapter under `src/sync/<source-name>.mjs` exporting `sync<Name>({ limit, log })` that normalizes each SVG via `normalizeSvg()` and populates `id`, `source`, `name`, `category`, `license`, `attribution`, `viewBox`, `aspect`, `hasRaster`, and `tags`.
3. Register the adapter in `src/sync/index.mjs` and document its license and attribution format in `ASSETS_COMPLIANCE.md`.

## Licensing & Brand Boundaries

- Code contributions are submitted under `GPL-3.0-or-later` (see [LICENSE](./LICENSE)). If Lancet Studio offers any separate commercial or proprietary distribution in the future, external copyrightable pull requests will not be included in such commercial distributions without a separate explicit written Contributor License Agreement (CLA).
- Use of the **Lancet Studio** name/logo, **bio-vector-kit** brand marks, and official icons is governed by [TRADEMARKS.md](./TRADEMARKS.md).
