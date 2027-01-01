#!/usr/bin/env node
// Zero-dependency standard Model Context Protocol (MCP) stdio server for bio-vector-kit.
// Works natively with T3 Code (Gemini & Codex), Claude Code, Cursor, Antigravity, and any MCP host.
// All protocol traffic uses newline-delimited JSON-RPC 2.0 on stdout; logs strictly go to stderr.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { loadCatalog, searchCatalog, getAssetById } from './catalog.mjs';
import { loadThemes } from './svg-recolor.mjs';
import { renderContactSheet } from './contact-sheet.mjs';
import { renderFigure } from './render-bridge.mjs';
import { openInIllustrator } from './illustrator-bridge.mjs';
import { syncAssets } from './sync/index.mjs';
import { findChrome, findSchematicFoundation, getAssetsDir, getDataHome } from './paths.mjs';

const SERVER_INFO = {
  name: 'bio-vector-kit',
  version: '0.1.0',
};

const TOOLS = [
  {
    name: 'bio_catalog_stats',
    description:
      'Inspect the local open-source biomedical SVG asset library status (counts by source/category, available journal color themes, companion bio.js engine detection). Call this first if unsure whether assets are synced.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'bio_search_assets',
    description:
      'Search thousands of local, license-clean, publication-grade biomedical SVG vector illustrations (Bioicons, DBCLS TogoTV, Reactome, NIH/NIAID BioArt, Servier SMART) using Chinese or English queries. Returns ranked asset IDs, sources, licenses, and aspect ratios.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search keywords in Chinese or English (e.g., "巨噬细胞", "T cell", "femur bone", "mitochondria", "mouse", "流式细胞仪").',
        },
        source: {
          type: 'string',
          enum: ['bioicons', 'togotv', 'reactome', 'niaid-bioart', 'servier-smart'],
          description: 'Optional filter by upstream open asset library.',
        },
        category: {
          type: 'string',
          description: 'Optional substring filter on category (e.g., "anatomy", "cells", "immunology", "labware").',
        },
        pureVectorOnly: {
          type: 'boolean',
          description: 'Default true: exclude SVGs containing embedded raster <image> bitmaps.',
        },
        downloadAll: {
          type: 'boolean',
          description: 'Default false (fast index refresh; individual SVGs are fetched & cached on demand). Set true to pre-download all SVGs for full offline use.',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 60,
          description: 'Maximum results to return (default 20).',
        },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'bio_preview_assets',
    description:
      'Render a labeled visual contact sheet PNG of candidate SVG asset IDs (with optional journal palette harmonization preview) so you can visually inspect and pick the cleanest matching illustrations before composing a figure.',
    inputSchema: {
      type: 'object',
      properties: {
        assetIds: {
          type: 'array',
          items: { type: 'string' },
          minItems: 1,
          maxItems: 24,
          description: 'List of asset IDs returned by bio_search_assets.',
        },
        palette: {
          type: 'string',
          enum: ['biorender', 'nature', 'cell', 'nsfc', 'grayscale'],
          description: 'Optional journal palette to preview color harmonization.',
        },
        tint: {
          type: 'string',
          description: 'Optional hex tint color (e.g. "#4A90A4") to shift chromatic hues while keeping shading.',
        },
        outPath: {
          type: 'string',
          description: 'Optional absolute path for the preview PNG (defaults to a temporary PNG path).',
        },
        columns: {
          type: 'integer',
          minimum: 1,
          maximum: 6,
          description: 'Grid columns (default 4).',
        },
      },
      required: ['assetIds'],
      additionalProperties: false,
    },
  },
  {
    name: 'bio_render_figure',
    description:
      'Render a BioRender-grade true-vector scientific mechanism/schematic figure from an ESM JS script that combines real open-source SVG assets (import * as A from "/bio-kit/assets.js"; await A.place(...)) with procedural biological primitives (phospholipid bilayer, cells, arrows, labels). Outputs self-contained editable .svg, print-ready vector .pdf, high-DPI .png, thumbnail, attributions, and text-overlap QA.',
    inputSchema: {
      type: 'object',
      properties: {
        figPath: {
          type: 'string',
          description: 'Absolute path to an existing ESM figure script (.js or .mjs). Required unless `code` is provided.',
        },
        code: {
          type: 'string',
          description: 'Optional inline ESM figure script source. If given, written to figPath (or a script inside outDir) and rendered immediately.',
        },
        outDir: {
          type: 'string',
          description: 'Output directory for .svg, .pdf, .png, -thumb.png, and manifest.json.',
        },
        dpi: {
          type: 'integer',
          minimum: 96,
          maximum: 1200,
          description: 'PNG raster export DPI (default 600).',
        },
        transparent: {
          type: 'boolean',
          description: 'Transparent background instead of white page (default false).',
        },
        noPdf: {
          type: 'boolean',
          description: 'Skip PDF output (default false).',
        },
        noSvg: {
          type: 'boolean',
          description: 'Skip SVG output (default false).',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'bio_sync_assets',
    description:
      'Download/sync open-source biomedical SVG libraries (Bioicons, TogoTV, Reactome, NIH/NIAID BioArt, Servier SMART, or a personal mirror archive) into local BIO_VECTOR_HOME and rebuild catalog.json.',
    inputSchema: {
      type: 'object',
      properties: {
        sources: {
          type: 'array',
          items: {
            type: 'string',
            enum: ['bioicons', 'togotv', 'reactome', 'niaid-bioart', 'servier-smart'],
          },
          description: 'Which open sources to sync. Omit to sync all configured sources.',
        },
        mirrorUrl: {
          type: 'string',
          description: 'Optional personal mirror URL (e.g., private Cloudflare R2 / S3 tar.gz archive) to restore pre-normalized assets rapidly.',
        },
        downloadAll: {
          type: 'boolean',
          description: 'Default false (fast index refresh; individual SVGs are fetched & cached on demand). Set true to pre-download all SVGs for full offline use.',
        },
        limit: {
          type: 'integer',
          minimum: 0,
          description: 'Optional per-source cap for fast partial testing (0 = full sync).',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'bio_open_illustrator',
    description:
      'macOS only: Open a rendered true-vector .svg figure directly inside Adobe Illustrator as native editable vector paths, groups, and live text frames (using DONTDISPLAYALERTS to avoid modal dialog timeouts).',
    inputSchema: {
      type: 'object',
      properties: {
        svgPath: {
          type: 'string',
          description: 'Absolute path to the .svg file to open in Adobe Illustrator.',
        },
      },
      required: ['svgPath'],
      additionalProperties: false,
    },
  },
];

async function handleToolCall(name, args = {}) {
  switch (name) {
    case 'bio_catalog_stats': {
      const cat = loadCatalog(true);
      const themes = loadThemes();
      let chrome = null;
      try { chrome = findChrome(); } catch {}
      return {
        dataHome: getDataHome(),
        assetsDir: getAssetsDir(),
        updatedAt: cat.updatedAt,
        stats: cat.stats,
        themes: Object.entries(themes).map(([k, v]) => ({ id: k, name: v.name, description: v.description })),
        companionFoundation: findSchematicFoundation() ? 'detected (bio.js + schematic-figure active)' : 'not found (built-in standalone engine active)',
        chromeDetected: Boolean(chrome),
      };
    }

    case 'bio_search_assets': {
      return searchCatalog(args.query, {
        source: args.source,
        category: args.category,
        pureVectorOnly: args.pureVectorOnly ?? true,
        limit: args.limit ?? 20,
      });
    }

    case 'bio_preview_assets': {
      return await renderContactSheet({
        assetIds: args.assetIds,
        palette: args.palette ?? null,
        tint: args.tint ?? null,
        outPath: args.outPath,
        columns: args.columns ?? 4,
      });
    }

    case 'bio_render_figure': {
      let figPath = args.figPath ? resolve(args.figPath) : null;
      let outDir = args.outDir ? resolve(args.outDir) : null;
      if (args.code) {
        if (!figPath) {
          const base = outDir || join(tmpdir(), `bvk-fig-${Date.now()}`);
          mkdirSync(base, { recursive: true });
          figPath = join(base, 'figure.mjs');
          if (!outDir) outDir = join(base, 'out');
        } else {
          mkdirSync(dirname(figPath), { recursive: true });
        }
        writeFileSync(figPath, args.code, 'utf8');
      }
      if (!figPath || !existsSync(figPath)) {
        throw new Error('Provide an existing `figPath` or inline `code`.');
      }
      return await renderFigure({
        figPath,
        outDir,
        dpi: args.dpi ?? 600,
        transparent: Boolean(args.transparent),
        noPdf: Boolean(args.noPdf),
        noSvg: Boolean(args.noSvg),
      });
    }

    case 'bio_sync_assets': {
      const logs = [];
      const res = await syncAssets({
        sources: args.sources,
        mirrorUrl: args.mirrorUrl,
        limit: args.limit ?? 0,
        indexOnly: !Boolean(args.downloadAll),
        log: (m) => {
          logs.push(String(m));
          console.error(m);
        },
      });
      return { ...res, logs: logs.slice(-40) };
    }

    case 'bio_open_illustrator': {
      return openInIllustrator(args.svgPath);
    }

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

function sendMsg(obj) {
  process.stdout.write(JSON.stringify(obj) + '\n');
}

async function handleRequest(msg) {
  const { id, method, params } = msg;
  // Notifications have no id and expect no reply
  if (id === undefined || id === null) {
    return;
  }

  try {
    if (method === 'initialize') {
      const clientVer = params?.protocolVersion || '2024-11-05';
      sendMsg({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: clientVer,
          capabilities: { tools: {} },
          serverInfo: SERVER_INFO,
        },
      });
      return;
    }

    if (method === 'ping') {
      sendMsg({ jsonrpc: '2.0', id, result: {} });
      return;
    }

    if (method === 'tools/list') {
      sendMsg({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
      return;
    }

    if (method === 'tools/call') {
      const toolName = params?.name;
      const toolArgs = params?.arguments || {};
      const data = await handleToolCall(toolName, toolArgs);
      sendMsg({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
          isError: false,
        },
      });
      return;
    }

    sendMsg({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  } catch (err) {
    if (method === 'tools/call') {
      sendMsg({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: `Error: ${err?.message || String(err)}` }],
          isError: true,
        },
      });
    } else {
      sendMsg({
        jsonrpc: '2.0',
        id,
        error: { code: -32603, message: err?.message || String(err) },
      });
    }
  }
}

// Robust stdin framing supporting both newline-delimited JSON and Content-Length headers
let buffer = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buffer += chunk;
  while (true) {
    const trimmed = buffer.trimStart();
    if (!trimmed) { buffer = ''; break; }
    if (trimmed.startsWith('Content-Length:')) {
      const headerEnd = buffer.indexOf('\r\n\r\n');
      if (headerEnd === -1) break;
      const header = buffer.slice(0, headerEnd);
      const m = header.match(/Content-Length:\s*(\d+)/i);
      if (!m) { buffer = buffer.slice(headerEnd + 4); continue; }
      const len = Number(m[1]);
      const bodyStart = headerEnd + 4;
      if (Buffer.byteLength(buffer.slice(bodyStart), 'utf8') < len) break;
      const body = buffer.slice(bodyStart, bodyStart + len);
      buffer = buffer.slice(bodyStart + len);
      try {
        void handleRequest(JSON.parse(body));
      } catch (e) {
        console.error('[bio-vector-kit mcp] JSON parse error:', e.message);
      }
    } else {
      const nl = buffer.indexOf('\n');
      if (nl === -1) break;
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line) continue;
      try {
        void handleRequest(JSON.parse(line));
      } catch (e) {
        console.error('[bio-vector-kit mcp] Line parse error:', e.message);
      }
    }
  }
});

process.stdin.on('end', () => {
  process.exit(0);
});
