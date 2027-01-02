// Shared MCP tool definitions and execution core for both stdio (`mcp-server.mjs`)
// and remote Streamable HTTP / OpenAPI (`http-server.mjs`).

import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { loadCatalog, searchCatalog } from './catalog.mjs';
import { loadThemes } from './svg-recolor.mjs';
import { renderContactSheet } from './contact-sheet.mjs';
import { renderFigure } from './render-bridge.mjs';
import { openInIllustrator } from './illustrator-bridge.mjs';
import { syncAssets } from './sync/index.mjs';
import { getTemplate, listTemplates } from './templates.mjs';
import { findChrome, findSchematicFoundation, getAssetsDir, getDataHome } from './paths.mjs';

export const SERVER_INFO = {
  name: 'bio-vector-kit',
  version: '0.3.0',
};

const ALL_TOOLS = [
  {
    name: 'bio_catalog_stats',
    remoteSafe: true,
    description:
      'Inspect the open-source biomedical SVG asset library status (counts by source/category, available journal color themes, runtime status).',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'bio_search_assets',
    remoteSafe: true,
    description:
      'Search 9,000+ open-access, publication-grade biomedical SVG vector illustrations (Bioicons, DBCLS TogoTV, Reactome, NIH/NIAID BioArt) using Chinese or English queries.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search keywords in Chinese or English (e.g., "巨噬细胞", "T cell", "femur bone", "mitochondria", "mouse").',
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
    remoteSafe: true,
    description:
      'Render a labeled visual contact sheet PNG of candidate SVG asset IDs (with optional journal palette harmonization preview) so you can visually inspect and pick matching illustrations before composing a figure.',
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
          description: 'Local mode only: optional absolute path for the preview PNG.',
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
    remoteSafe: true,
    description:
      'Render a BioRender-grade true-vector scientific mechanism/schematic figure from an ESM JS script combining real open-source SVG assets (import * as A from "/bio-kit/assets.js"; await A.place(...)) with procedural biological brushes (L.bilayer, L.curveArrow, L.badge, L.text). Keep the rendered figure canvas 100% clean (never place watermarks, software credits, or attribution footers inside the figure artwork). Outputs self-contained editable .svg, print-ready vector .pdf, 600 DPI .png, thumbnail, QA, attributions, and a ready-to-paste `citationSuggestion` for the user\'s manuscript Methods/Acknowledgements.',
    inputSchema: {
      type: 'object',
      properties: {
        figPath: {
          type: 'string',
          description: 'Local stdio mode only: absolute path to an existing ESM figure script (.js or .mjs). Remote HTTP mode requires inline `code`.',
        },
        code: {
          type: 'string',
          description: 'Inline ESM figure script source exporting `figure` and `default async function draw(F, L)`.',
        },
        outDir: {
          type: 'string',
          description: 'Local stdio mode only: output directory for .svg, .pdf, .png, -thumb.png, and manifest.json.',
        },
        dpi: {
          type: 'integer',
          minimum: 96,
          maximum: 1200,
          description: 'PNG raster export DPI (default 600; capped at 600 in remote mode).',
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
    name: 'bio_list_templates',
    remoteSafe: true,
    description:
      'List curated, visually verified BioRender-style publication figure templates (two-panel comparison, intracellular signaling cascade, organ-to-microenvironment zoom, 4-step experimental workflow) that AI agents can adapt.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'bio_get_template',
    remoteSafe: true,
    description:
      'Retrieve the complete runnable ESM figure script source code for a curated template ID returned by bio_list_templates, ready to customize and pass into bio_render_figure.',
    inputSchema: {
      type: 'object',
      properties: {
        id: {
          type: 'string',
          enum: [
            'two-panel-comparison',
            'intracellular-signaling',
            'organ-to-microenvironment',
            'experimental-workflow',
          ],
          description: 'Template identifier.',
        },
      },
      required: ['id'],
      additionalProperties: false,
    },
  },
  {
    name: 'bio_sync_assets',
    remoteSafe: false,
    description:
      'Refresh the open-source biomedical SVG URL index or pre-download SVGs locally into BIO_VECTOR_HOME.',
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
          description: 'Optional personal mirror URL (e.g., private Cloudflare R2 / S3 tar.gz archive).',
        },
        downloadAll: {
          type: 'boolean',
          description: 'Default false (fast index refresh; individual SVGs are fetched & cached on demand). Set true to pre-download all SVGs for offline use.',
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
    remoteSafe: false,
    description:
      'macOS local mode only: Open a rendered true-vector .svg figure directly inside Adobe Illustrator as native editable vector paths, groups, and live text frames.',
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

export function getTools({ remote = false } = {}) {
  const allowSync = process.env.BIO_VECTOR_ALLOW_REMOTE_SYNC === '1';
  return ALL_TOOLS.filter((t) => {
    if (!remote) return true;
    if (t.name === 'bio_sync_assets') return allowSync;
    return t.remoteSafe;
  }).map(({ remoteSafe: _ignore, ...tool }) => tool);
}

export async function executeTool(name, args = {}, ctx = {}) {
  const { remote = false, jobsRoot = null, publicBaseUrl = '' } = ctx;
  const baseUrl = publicBaseUrl ? publicBaseUrl.replace(/\/+$/, '') : '';

  switch (name) {
    case 'bio_catalog_stats': {
      const cat = loadCatalog(true);
      const themes = loadThemes();
      let chrome = null;
      try { chrome = findChrome(); } catch {}
      return {
        ...(remote ? {} : { dataHome: getDataHome(), assetsDir: getAssetsDir() }),
        updatedAt: cat.updatedAt,
        stats: cat.stats,
        themes: Object.entries(themes).map(([k, v]) => ({ id: k, name: v.name, description: v.description })),
        companionFoundation: findSchematicFoundation()
          ? 'detected (bio.js + schematic-figure active)'
          : 'standalone (built-in BioRender engine active)',
        chromeDetected: Boolean(chrome),
      };
    }

    case 'bio_search_assets': {
      return searchCatalog(args.query, {
        source: args.source,
        category: args.category,
        pureVectorOnly: args.pureVectorOnly ?? true,
        limit: Math.min(60, Math.max(1, Number(args.limit ?? 20))),
      });
    }

    case 'bio_preview_assets': {
      if (remote) {
        const jobId = randomUUID();
        const dir = join(jobsRoot || join(tmpdir(), 'bvk-remote-jobs'), jobId);
        mkdirSync(dir, { recursive: true });
        const outPath = join(dir, 'contact-sheet.png');
        const res = await renderContactSheet({
          assetIds: args.assetIds,
          palette: args.palette ?? null,
          tint: args.tint ?? null,
          outPath,
          columns: args.columns ?? 4,
        });
        return {
          jobId,
          count: res.count,
          failed: res.failed,
          palette: res.palette,
          previewUrl: baseUrl ? `${baseUrl}/files/${jobId}/contact-sheet.png` : `/files/${jobId}/contact-sheet.png`,
          items: res.items,
        };
      }
      return await renderContactSheet({
        assetIds: args.assetIds,
        palette: args.palette ?? null,
        tint: args.tint ?? null,
        outPath: args.outPath,
        columns: args.columns ?? 4,
      });
    }

    case 'bio_render_figure': {
      if (remote) {
        if (!args.code || typeof args.code !== 'string') {
          throw new Error('Remote mode requires inline `code` (local `figPath` / `outDir` are disabled for security).');
        }
        if (args.figPath || args.outDir) {
          throw new Error('Remote mode forbids arbitrary filesystem paths (`figPath` / `outDir`). Provide inline `code` only.');
        }
        const jobId = randomUUID();
        const jobDir = join(jobsRoot || join(tmpdir(), 'bvk-remote-jobs'), jobId);
        const outDir = join(jobDir, 'out');
        mkdirSync(outDir, { recursive: true });
        const figPath = join(jobDir, 'figure.mjs');
        writeFileSync(figPath, args.code, 'utf8');

        const dpi = Math.min(600, Math.max(96, Number(args.dpi ?? 300)));
        const res = await renderFigure({
          figPath,
          outDir,
          dpi,
          transparent: Boolean(args.transparent),
          noPdf: Boolean(args.noPdf),
          noSvg: Boolean(args.noSvg),
        });

        const urls = {};
        for (const [k, p] of Object.entries(res.outputs || {})) {
          const fname = basename(p);
          urls[k] = baseUrl ? `${baseUrl}/files/${jobId}/${encodeURIComponent(fname)}` : `/files/${jobId}/${encodeURIComponent(fname)}`;
        }
        return {
          jobId,
          name: res.name,
          widthMM: res.widthMM,
          heightMM: res.heightMM,
          dpi: res.dpi,
          engine: res.engine,
          usedAssets: res.usedAssets,
          attributions: res.attributions,
          citationSuggestion: res.citationSuggestion,
          qa: res.qa,
          urls,
        };
      }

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

    case 'bio_list_templates': {
      return { templates: listTemplates() };
    }

    case 'bio_get_template': {
      return getTemplate(args.id);
    }

    case 'bio_sync_assets': {
      if (remote && process.env.BIO_VECTOR_ALLOW_REMOTE_SYNC !== '1') {
        throw new Error('Remote sync is disabled on this server (set BIO_VECTOR_ALLOW_REMOTE_SYNC=1 to allow).');
      }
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
      if (remote) {
        throw new Error('bio_open_illustrator is only available in local macOS stdio mode.');
      }
      return openInIllustrator(args.svgPath);
    }

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

export async function handleJsonRpcMessage(msg, ctx = {}) {
  const { id, method, params } = msg || {};
  // Notifications have no id and expect no reply
  if (id === undefined || id === null) {
    return null;
  }

  try {
    if (method === 'initialize') {
      const clientVer = params?.protocolVersion || '2024-11-05';
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: clientVer,
          capabilities: { tools: {} },
          serverInfo: SERVER_INFO,
        },
      };
    }

    if (method === 'ping') {
      return { jsonrpc: '2.0', id, result: {} };
    }

    if (method === 'tools/list') {
      return { jsonrpc: '2.0', id, result: { tools: getTools({ remote: Boolean(ctx.remote) }) } };
    }

    if (method === 'tools/call') {
      const toolName = params?.name;
      const toolArgs = params?.arguments || {};
      const data = await executeTool(toolName, toolArgs, ctx);
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
          isError: false,
        },
      };
    }

    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    };
  } catch (err) {
    if (method === 'tools/call') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: `Error: ${err?.message || String(err)}` }],
          isError: true,
        },
      };
    }
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32603, message: err?.message || String(err) },
    };
  }
}
