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
import { getTemplate, listTemplates, TEMPLATES } from './templates.mjs';
import { findChrome, findSchematicFoundation, getAssetsDir, getDataHome } from './paths.mjs';

export const SERVER_INFO = {
  name: 'bio-vector-kit',
  version: '0.5.0',
};

const SUPPORTED_PROTOCOL_VERSIONS = [
  '2025-11-25',
  '2025-06-18',
  '2025-03-26',
  '2024-11-05',
];

const JOB_META_FILE = '.bvk-job.json';

function writeJobMeta(jobDir, data) {
  try {
    writeFileSync(join(jobDir, JOB_META_FILE), JSON.stringify(data, null, 2) + '\n', 'utf8');
  } catch {}
}

function buildTools(remote) {
  const allowSync = process.env.BIO_VECTOR_ALLOW_REMOTE_SYNC === '1';
  const tools = [
    {
      name: 'bio_catalog_stats',
      description:
        'Inspect the biomedical SVG asset library status: 300 unified BioRender-style pure-vector flagship assets (lancet-core: 49 bundled offline + 251 auto-cached flagship pack across 13 disciplines), 9,078 external open-source fallback assets, journal color themes, and runtime status.',
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
    },
    {
      name: 'bio_search_assets',
      description:
        'Search biomedical pure-vector SVG illustrations using Chinese or English queries. By default, searches ONLY the 300 unified BioRender-style lancet-core pure-vector library (49 bundled offline + 251 flagship pack) for cohesive publication style. For long-tail items not covered by the 300 flagship assets, set includeExternal: true (or specify an external source) to enable the 9,078 external open-source fallback library (Bioicons, DBCLS TogoTV, Reactome, NIH/NIAID BioArt).',
      inputSchema: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Search keywords in Chinese or English (e.g., "巨噬细胞", "T cell", "神经元", "CRISPR", "类器官", "移液枪", "铁死亡", "斑马鱼").',
          },
          source: {
            type: 'string',
            enum: ['lancet-core', 'bioicons', 'togotv', 'reactome', 'niaid-bioart', 'servier-smart'],
            description: 'Optional filter by asset library ("lancet-core" for the 300 unified BioRender-style pure vectors, or an explicit external fallback library).',
          },
          category: {
            type: 'string',
            description: 'Optional substring filter on category (e.g., "cells", "immunology", "molecules", "organelles", "anatomy", "neuroscience", "clinical", "microbiology", "labware", "models", "plants", "processes", "omics").',
          },
          style: {
            type: 'string',
            enum: ['all', 'biorender'],
            description: 'Optional aesthetic ranking bias: "biorender" prefers clean outlined 2.5D vector icons over pseudo-3D/greyscale variants while keeping exact semantic matches first.',
          },
          includeExternal: {
            type: 'boolean',
            description: 'Default false: lock search strictly to the 300 unified BioRender-style lancet-core pure-vector library. Set true to include 9,078 external open-source SVGs as a long-tail fallback.',
          },
          pureVectorOnly: {
            type: 'boolean',
            description: 'Default true: exclude SVGs known to contain embedded raster <image> bitmaps.',
          },
          includeShareAlike: {
            type: 'boolean',
            description: 'Default false: exclude CC-BY-SA copyleft icons unless explicitly opted in.',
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
          ...(remote ? {} : {
            outPath: {
              type: 'string',
              description: 'Local mode only: optional absolute path for the preview PNG.',
            },
          }),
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
        'Render a BioRender-grade true-vector scientific mechanism/schematic figure from an ESM JS script combining real open-source SVG assets (import * as A from "/bio-kit/assets.js"; await A.place(..., { strokeMode: "normalize" })) with 2.5D organic biological components (L.openCanvas, L.tCell, L.cancerCluster, L.boneTrabecula, L.cellLayer, L.pmhcTcr, L.adhesionPair, L.antibody, L.bilayer, L.curveArrow, L.badge, L.text). Keep the rendered figure canvas 100% clean (never place watermarks, software credits, or attribution footers inside the figure artwork). Outputs self-contained editable .svg, print-ready pure-vector .pdf, high-DPI .png, thumbnail, QA (including vectorPassed and textBoxCollisions), attributions, and a ready-to-paste `citationSuggestion` for the user\'s manuscript Methods/Acknowledgements.',
      inputSchema: {
        type: 'object',
        properties: {
          ...(remote ? {} : {
            figPath: {
              type: 'string',
              description: 'Local stdio mode only: absolute path to an existing ESM figure script (.js or .mjs).',
            },
            outDir: {
              type: 'string',
              description: 'Local stdio mode only: output directory for .svg, .pdf, .png, -thumb.png, and manifest.json.',
            },
          }),
          code: {
            type: 'string',
            description: 'Inline ESM figure script source exporting `figure` and `default async function draw(F, L)`.',
          },
          dpi: {
            type: 'integer',
            minimum: 96,
            maximum: remote ? 600 : 1200,
            description: remote
              ? 'PNG raster export DPI (default 300, max 600 in remote mode).'
              : 'PNG raster export DPI (default 600, max 1200).',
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
        ...(remote ? { required: ['code'] } : {}),
        additionalProperties: false,
      },
    },
    {
      name: 'bio_list_templates',
      description:
        'List curated, visually verified BioRender-style publication figure templates (two-panel comparison, intracellular signaling cascade, organ-to-microenvironment zoom, 4-step experimental workflow, and open-canvas 3-stage mechanism) that AI agents can adapt.',
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
    },
    {
      name: 'bio_get_template',
      description:
        'Retrieve the complete runnable ESM figure script source code for a curated template ID returned by bio_list_templates, ready to customize and pass into bio_render_figure.',
      inputSchema: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            enum: TEMPLATES.map((t) => t.id),
            description: 'Template identifier.',
          },
        },
        required: ['id'],
        additionalProperties: false,
      },
    },
  ];

  if (!remote || allowSync) {
    tools.push({
      name: 'bio_sync_assets',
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
            description: 'Optional personal HTTPS mirror URL (e.g., private Cloudflare R2 / S3 tar.gz archive).',
          },
          downloadAll: {
            type: 'boolean',
            description: 'Default false (fast index refresh; individual SVGs are fetched & cached on demand). Set true to pre-download all SVGs for offline use.',
          },
          limit: {
            type: 'integer',
            minimum: 0,
            description: 'Optional per-source cap for fast partial testing (0 = full sync). Partial sync merges with existing catalog entries.',
          },
        },
        additionalProperties: false,
      },
    });
  }

  if (!remote) {
    tools.push({
      name: 'bio_open_illustrator',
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
    });
  }

  return tools;
}

export function getTools({ remote = false } = {}) {
  return buildTools(Boolean(remote));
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
      const lancetCore = cat.stats?.lancetCore || {
        total: 0,
        bundledOffline: 0,
        flagshipPack: 0,
        categories: {},
      };
      const externalFallback = cat.stats?.externalFallback ?? 0;
      return {
        ...(remote ? {} : { dataHome: getDataHome(), assetsDir: getAssetsDir() }),
        updatedAt: cat.updatedAt,
        lancetCore,
        externalFallback,
        stats: cat.stats,
        themes: Object.entries(themes).map(([k, v]) => ({ id: k, name: v.name, description: v.description })),
        companionFoundation: findSchematicFoundation()
          ? 'detected (bio.js + schematic-figure active)'
          : 'standalone (built-in BioRender engine active)',
        chromeDetected: Boolean(chrome),
      };
    }

    case 'bio_search_assets': {
      if (!args.query || typeof args.query !== 'string') {
        throw Object.assign(new Error('Missing required string parameter `query`.'), { status: 400 });
      }
      return searchCatalog(args.query, {
        source: args.source,
        category: args.category,
        style: args.style || 'all',
        includeExternal: Boolean(args.includeExternal),
        pureVectorOnly: args.pureVectorOnly ?? true,
        includeShareAlike: Boolean(args.includeShareAlike),
        limit: Math.min(60, Math.max(1, Number(args.limit ?? 20))),
      });
    }

    case 'bio_preview_assets': {
      if (!Array.isArray(args.assetIds) || args.assetIds.length === 0) {
        throw Object.assign(new Error('`assetIds` must be a non-empty array of catalog IDs.'), { status: 400 });
      }
      const columns = Math.min(6, Math.max(1, Math.round(Number(args.columns ?? 4)) || 4));
      if (remote) {
        if (args.outPath) {
          throw Object.assign(new Error('Remote mode forbids arbitrary `outPath`.'), { status: 400 });
        }
        const jobId = randomUUID();
        const dir = join(jobsRoot || join(tmpdir(), 'bvk-remote-jobs'), jobId);
        mkdirSync(dir, { recursive: true });
        const createdAt = Date.now();
        writeJobMeta(dir, { jobId, type: 'preview', createdAt, done: false });
        try {
          const outPath = join(dir, 'contact-sheet.png');
          const res = await renderContactSheet({
            assetIds: args.assetIds,
            palette: args.palette ?? null,
            tint: args.tint ?? null,
            outPath,
            columns,
          });
          writeJobMeta(dir, { jobId, type: 'preview', createdAt, finishedAt: Date.now(), done: true });
          return {
            jobId,
            count: res.count,
            failed: res.failed,
            palette: res.palette,
            previewUrl: baseUrl ? `${baseUrl}/files/${jobId}/contact-sheet.png` : `/files/${jobId}/contact-sheet.png`,
            items: res.items,
          };
        } catch (err) {
          writeJobMeta(dir, { jobId, type: 'preview', createdAt, finishedAt: Date.now(), done: true, error: String(err.message || err) });
          throw err;
        }
      }
      return await renderContactSheet({
        assetIds: args.assetIds,
        palette: args.palette ?? null,
        tint: args.tint ?? null,
        outPath: args.outPath,
        columns,
      });
    }

    case 'bio_render_figure': {
      if (remote) {
        if (!args.code || typeof args.code !== 'string') {
          throw Object.assign(new Error('Remote mode requires inline `code` (local `figPath` / `outDir` are disabled for security).'), { status: 400 });
        }
        if (args.figPath || args.outDir) {
          throw Object.assign(new Error('Remote mode forbids arbitrary filesystem paths (`figPath` / `outDir`). Provide inline `code` only.'), { status: 400 });
        }
        const jobId = randomUUID();
        const jobDir = join(jobsRoot || join(tmpdir(), 'bvk-remote-jobs'), jobId);
        const outDir = join(jobDir, 'out');
        mkdirSync(outDir, { recursive: true });
        const createdAt = Date.now();
        writeJobMeta(jobDir, { jobId, type: 'render', createdAt, done: false });
        try {
          const figPath = join(jobDir, 'figure.mjs');
          writeFileSync(figPath, args.code, 'utf8');

          const dpi = Math.min(600, Math.max(96, Number(args.dpi ?? 300) || 300));
          const res = await renderFigure({
            figPath,
            outDir,
            dpi,
            transparent: Boolean(args.transparent),
            noPdf: Boolean(args.noPdf),
            noSvg: Boolean(args.noSvg),
            remote: true,
            fixedBaseName: 'figure',
          });

          writeJobMeta(jobDir, { jobId, type: 'render', createdAt, finishedAt: Date.now(), done: true });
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
            assetDetails: res.assetDetails,
            attributions: res.attributions,
            citationSuggestion: res.citationSuggestion,
            qa: res.qa,
            urls,
          };
        } catch (err) {
          writeJobMeta(jobDir, { jobId, type: 'render', createdAt, finishedAt: Date.now(), done: true, error: String(err.message || err) });
          throw err;
        }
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
        throw Object.assign(new Error('Provide an existing `figPath` or inline `code`.'), { status: 400 });
      }
      return await renderFigure({
        figPath,
        outDir,
        dpi: args.dpi ?? 600,
        transparent: Boolean(args.transparent),
        noPdf: Boolean(args.noPdf),
        noSvg: Boolean(args.noSvg),
        remote: false,
      });
    }

    case 'bio_list_templates': {
      return { templates: listTemplates() };
    }

    case 'bio_get_template': {
      try {
        return getTemplate(args.id);
      } catch (e) {
        throw Object.assign(e, { status: 404 });
      }
    }

    case 'bio_sync_assets': {
      if (remote && process.env.BIO_VECTOR_ALLOW_REMOTE_SYNC !== '1') {
        throw Object.assign(new Error('Remote sync is disabled on this server (set BIO_VECTOR_ALLOW_REMOTE_SYNC=1 to allow).'), { status: 403 });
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
        throw Object.assign(new Error('bio_open_illustrator is only available in local macOS stdio mode.'), { status: 400 });
      }
      return openInIllustrator(args.svgPath);
    }

    default:
      throw Object.assign(new Error(`Unknown tool: ${name}`), { rpcCode: -32602, status: 404 });
  }
}

export async function handleJsonRpcMessage(msg, ctx = {}) {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
    return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } };
  }

  const { id, method, params, result, error } = msg;

  // Client JSON-RPC response (has result or error, no method): ignore per JSON-RPC 2.0
  if (method === undefined && (result !== undefined || error !== undefined)) {
    return null;
  }

  // Empty/malformed object missing method
  if (typeof method !== 'string' || !method) {
    return { jsonrpc: '2.0', id: id ?? null, error: { code: -32600, message: 'Invalid Request: missing method' } };
  }

  // Valid notifications have method and no id, and expect no reply
  if (id === undefined || id === null) {
    return null;
  }

  try {
    if (method === 'initialize') {
      const requested = params?.protocolVersion;
      const negotiated = SUPPORTED_PROTOCOL_VERSIONS.includes(requested)
        ? requested
        : SUPPORTED_PROTOCOL_VERSIONS[0];
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: negotiated,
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
      if (typeof toolName !== 'string' || !toolName) {
        return { jsonrpc: '2.0', id, error: { code: -32602, message: 'Invalid params: missing tool name' } };
      }
      const allowedNames = new Set(getTools({ remote: Boolean(ctx.remote) }).map((t) => t.name));
      if (!allowedNames.has(toolName)) {
        return { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown or unavailable tool: ${toolName}` } };
      }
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
    if (err?.rpcCode) {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: err.rpcCode, message: err.message || String(err) },
      };
    }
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
