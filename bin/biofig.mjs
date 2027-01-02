#!/usr/bin/env node
// Unified CLI for bio-vector-kit:
//   biofig stats
//   biofig sync [--sources bioicons,togotv,reactome,niaid-bioart,servier-smart] [--limit N] [--mirror URL]
//   biofig search "<query>" [--source S] [--category C] [--include-external] [--limit N]
//   biofig preview <id1> <id2> ... [--palette biorender|nature|cell|nsfc] [--out preview.png]
//   biofig render <figure.mjs> [--out out/] [--dpi 600] [--transparent]
//   biofig pack-mirror <out.tar.gz>
//   biofig open-ai <figure.svg>
//   biofig mcp

import { execFileSync, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

// Automatically enable built-in env proxy support for fetch() ONLY when supported by the running Node binary
// (Node >= 22.21.0 / >= 24.5.0) and an HTTP(S)_PROXY env var is set.
if (
  (process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy) &&
  process.env.NODE_USE_ENV_PROXY !== '1' &&
  !process.execArgv.includes('--use-env-proxy') &&
  process.allowedNodeEnvironmentFlags?.has('--use-env-proxy')
) {
  const res = spawnSync(process.execPath, ['--use-env-proxy', ...process.argv.slice(1)], {
    stdio: 'inherit',
    env: { ...process.env, NODE_USE_ENV_PROXY: '1' },
  });
  process.exit(res.status ?? 0);
}
import { loadCatalog, searchCatalog } from '../src/catalog.mjs';
import { loadThemes } from '../src/svg-recolor.mjs';
import { renderContactSheet } from '../src/contact-sheet.mjs';
import { renderFigure } from '../src/render-bridge.mjs';
import { openInIllustrator } from '../src/illustrator-bridge.mjs';
import { runDoctor, runSetup } from '../src/setup.mjs';
import { startHttpServer } from '../src/http-server.mjs';
import { getTemplate, listTemplates } from '../src/templates.mjs';
import { syncAssets } from '../src/sync/index.mjs';
import { findSchematicFoundation, getDataHome } from '../src/paths.mjs';

function parseArgs(argv) {
  const pos = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        flags[k] = next;
        i++;
      } else {
        flags[k] = true;
      }
    } else {
      pos.push(a);
    }
  }
  return { pos, flags };
}

const { pos, flags } = parseArgs(process.argv.slice(2));
const cmd = pos[0];

if (!cmd || cmd === 'help' || flags.help) {
  console.log(`biofig — BioRender-grade true-vector scientific figure CLI & MCP toolkit

Commands:
  biofig doctor                                 Check Node.js, Chrome/Edge, catalog, and AI clients
  biofig setup [--client auto|claude-code|codex|cursor|claude-desktop] [--dry-run]
                                                Install Agent Skill and register MCP into local AI clients
  biofig stats                                  Show local asset catalog statistics & themes
  biofig sync [--sources a,b] [--download-all]  Refresh URL index (fast, lazy fetch) or download all SVGs offline
  biofig sync --mirror <tar.gz URL>             Restore pre-normalized assets from personal mirror (e.g. R2)
  biofig search "<query>" [--source S] [--include-external]
                                                Bilingual (ZH/EN) SVG search (defaults to 300 unified BioRender lancet-core SVGs; --include-external adds 9,078 fallback)
  biofig preview <id1> <id2> ... [--palette P]  Render visual contact sheet PNG of candidate SVGs
  biofig templates                              List built-in BioRender-style publication templates
  biofig template <id> [--out fig.mjs]          Print or copy a template script to customize
  biofig render <fig.mjs> [--out dir] [--dpi N] Render true-vector SVG, PDF, 600 DPI PNG + QA check
  biofig pack-mirror <out.tar.gz>               Pack local normalized assets + catalog for private R2/S3 mirror
  biofig open-ai <figure.svg>                   Open SVG as native editable layers in macOS Adobe Illustrator
  biofig mcp                                    Run standard stdio MCP server (local AI clients)
  biofig serve [--port 3845] [--host 127.0.0.1] [--public-url URL]
                                                Run Remote Streamable HTTP MCP + OpenAPI 3.1 server
                                                (ChatGPT Actions, Claude.ai, Dify, Coze, n8n)
`);
  process.exit(0);
}

try {
  if (cmd === 'mcp') {
    await import('../src/mcp-server.mjs');
  } else if (cmd === 'serve') {
    const port = flags.port ? Number(flags.port) : Number(process.env.PORT || 3845);
    const host = typeof flags.host === 'string' ? flags.host : (process.env.HOST || '127.0.0.1');
    const publicUrl = typeof flags['public-url'] === 'string' ? flags['public-url'] : (process.env.PUBLIC_BASE_URL || '');
    const apiKey = typeof flags['api-key'] === 'string' ? flags['api-key'] : (process.env.BIO_VECTOR_API_KEY || '');
    const started = await startHttpServer({ host, port, publicUrl, apiKey });
    console.error(`[bio-vector-kit] Streamable HTTP MCP + OpenAPI 3.1 server listening on http://${started.host}:${started.port}`);
    console.error(`  MCP endpoint:     http://${started.host}:${started.port}/mcp`);
    console.error(`  OpenAPI 3.1 spec: http://${started.host}:${started.port}/openapi.json`);
    if (!apiKey) console.error('  Warning: BIO_VECTOR_API_KEY is unset (recommended when exposing beyond localhost).');
  } else if (cmd === 'doctor') {
    const res = runDoctor();
    console.log(JSON.stringify(res, null, 2));
    if (!res.ok) process.exit(1);
  } else if (cmd === 'setup') {
    const res = runSetup({
      client: typeof flags.client === 'string' ? flags.client : 'auto',
      dryRun: Boolean(flags['dry-run']),
    });
    console.log(JSON.stringify(res, null, 2));
  } else if (cmd === 'stats') {
    const cat = loadCatalog(true);
    const themes = loadThemes();
    console.log(
      JSON.stringify(
        {
          dataHome: getDataHome(),
          updatedAt: cat.updatedAt,
          lancetCore: cat.stats?.lancetCore,
          externalFallback: cat.stats?.externalFallback ?? 0,
          stats: cat.stats,
          themes: Object.keys(themes),
          companionFoundation: Boolean(findSchematicFoundation()),
        },
        null,
        2
      )
    );
  } else if (cmd === 'sync') {
    const sources = flags.sources ? String(flags.sources).split(',').map((s) => s.trim()).filter(Boolean) : undefined;
    const res = await syncAssets({
      sources,
      mirrorUrl: typeof flags.mirror === 'string' ? flags.mirror : process.env.BIO_VECTOR_MIRROR_URL,
      limit: flags.limit ? Number(flags.limit) : 0,
      indexOnly: !Boolean(flags['download-all']),
      writeBundled: Boolean(flags['write-bundled']),
      log: console.error,
    });
    console.log(JSON.stringify(res, null, 2));
  } else if (cmd === 'search') {
    const q = pos.slice(1).join(' ');
    const res = searchCatalog(q, {
      source: flags.source,
      category: flags.category,
      style: typeof flags.style === 'string' ? flags.style : 'all',
      includeExternal: Boolean(flags['include-external']),
      pureVectorOnly: flags['include-raster'] ? false : true,
      includeShareAlike: Boolean(flags['include-share-alike']),
      limit: flags.limit ? Number(flags.limit) : 20,
    });
    console.log(JSON.stringify(res, null, 2));
  } else if (cmd === 'preview') {
    const ids = pos.slice(1);
    const res = await renderContactSheet({
      assetIds: ids,
      palette: typeof flags.palette === 'string' ? flags.palette : null,
      tint: typeof flags.tint === 'string' ? flags.tint : null,
      outPath: typeof flags.out === 'string' ? flags.out : undefined,
      columns: flags.cols ? Number(flags.cols) : 4,
    });
    console.log(JSON.stringify(res, null, 2));
  } else if (cmd === 'templates') {
    console.log(JSON.stringify({ templates: listTemplates() }, null, 2));
  } else if (cmd === 'template') {
    const id = pos[1];
    if (!id) throw new Error('Usage: biofig template <id> [--out path.mjs]');
    const tpl = getTemplate(id);
    if (typeof flags.out === 'string') {
      const { writeFileSync, mkdirSync } = await import('node:fs');
      const { dirname } = await import('node:path');
      const dest = resolve(flags.out);
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, tpl.code, 'utf8');
      console.log(JSON.stringify({ id: tpl.id, written: dest }, null, 2));
    } else {
      process.stdout.write(tpl.code);
    }
  } else if (cmd === 'render') {
    const figPath = pos[1];
    if (!figPath) throw new Error('Usage: biofig render <figure.mjs> [--out dir] [--dpi 600]');
    const res = await renderFigure({
      figPath,
      outDir: typeof flags.out === 'string' ? flags.out : undefined,
      dpi: flags.dpi ? Number(flags.dpi) : 600,
      transparent: Boolean(flags.transparent),
      noPdf: Boolean(flags['no-pdf']),
      noSvg: Boolean(flags['no-svg']),
      standalone: Boolean(flags.standalone),
    });
    console.log(JSON.stringify(res, null, 2));
    process.exitCode = 0;
  } else if (cmd === 'pack-mirror') {
    const outTar = resolve(pos[1] || 'bio-vector-assets-mirror.tar.gz');
    const home = getDataHome();
    execFileSync('tar', ['-czf', outTar, '-C', home, 'assets', 'catalog.json'], { stdio: 'inherit' });
    console.log(JSON.stringify({ packed: outTar, from: home }, null, 2));
  } else if (cmd === 'open-ai') {
    const svg = pos[1];
    if (!svg) throw new Error('Usage: biofig open-ai <figure.svg>');
    console.log(JSON.stringify(openInIllustrator(svg), null, 2));
  } else {
    throw new Error(`Unknown command: ${cmd}. Run "biofig help".`);
  }
} catch (err) {
  console.error(err?.stack || String(err));
  process.exitCode = 1;
}
