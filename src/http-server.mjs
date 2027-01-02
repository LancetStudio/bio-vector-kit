#!/usr/bin/env node
// Remote Streamable HTTP MCP + OpenAPI 3.1 REST server for cloud AI clients:
// ChatGPT Custom GPT Actions & Connectors, Claude.ai Remote MCP, Dify, Coze, FastGPT, n8n.
// Zero external dependencies (pure Node.js >= 22 built-in http).

import { createServer } from 'node:http';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { executeTool, handleJsonRpcMessage, SERVER_INFO } from './mcp-core.mjs';

const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB
const FILE_MIME = {
  '.png': 'image/png',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.pdf': 'application/pdf',
  '.json': 'application/json; charset=utf-8',
};

function buildOpenApiSpec(serverUrl) {
  return {
    openapi: '3.1.0',
    info: {
      title: 'bio-vector-kit API',
      version: SERVER_INFO.version,
      description:
        'BioRender-grade true-vector scientific illustration API powered by 9,000+ open-source biomedical SVGs (Bioicons, DBCLS TogoTV, Reactome, NIH/NIAID BioArt). Compatible with ChatGPT Actions, Dify, Coze, and n8n.',
    },
    servers: [{ url: serverUrl || 'http://127.0.0.1:3845' }],
    paths: {
      '/api/templates': {
        get: {
          operationId: 'listBioTemplates',
          summary: 'List curated BioRender-style scientific figure templates',
          responses: { '200': { description: 'Template catalog JSON' } },
        },
      },
      '/api/templates/{id}': {
        get: {
          operationId: 'getBioTemplate',
          summary: 'Retrieve full runnable ESM template code by ID',
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: {
                type: 'string',
                enum: ['two-panel-comparison', 'intracellular-signaling', 'organ-to-microenvironment', 'experimental-workflow'],
              },
            },
          ],
          responses: { '200': { description: 'Template metadata and code' } },
        },
      },
      '/api/stats': {
        get: {
          operationId: 'getCatalogStats',
          summary: 'Inspect catalog counts and available journal palettes',
          responses: { '200': { description: 'Catalog stats JSON' } },
        },
      },
      '/api/search': {
        get: {
          operationId: 'searchBioAssets',
          summary: 'Search 9,000+ open-access biomedical vector SVGs (English or Chinese)',
          parameters: [
            { name: 'query', in: 'query', required: true, schema: { type: 'string' }, description: 'Search terms (e.g. "T cell", "巨噬细胞", "mitochondria")' },
            { name: 'source', in: 'query', required: false, schema: { type: 'string', enum: ['bioicons', 'togotv', 'reactome', 'niaid-bioart', 'servier-smart'] } },
            { name: 'category', in: 'query', required: false, schema: { type: 'string' } },
            { name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 16, minimum: 1, maximum: 60 } },
          ],
          responses: { '200': { description: 'Matching SVG assets' } },
        },
      },
      '/api/preview': {
        post: {
          operationId: 'previewBioAssets',
          summary: 'Render a labeled visual contact-sheet PNG of candidate SVG assets',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['assetIds'],
                  properties: {
                    assetIds: { type: 'array', items: { type: 'string' }, maxItems: 24 },
                    palette: { type: 'string', enum: ['biorender', 'nature', 'cell', 'nsfc', 'grayscale'] },
                    tint: { type: 'string' },
                    columns: { type: 'integer', minimum: 1, maximum: 6 },
                  },
                },
              },
            },
          },
          responses: { '200': { description: 'Preview PNG URL and item list' } },
        },
      },
      '/api/render': {
        post: {
          operationId: 'renderBioFigure',
          summary: 'Render a true-vector mechanism figure (SVG, PDF, PNG) from an inline ESM script',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['code'],
                  properties: {
                    code: { type: 'string', description: 'ESM script importing /bio-kit/assets.js and exporting `figure` and `default async function draw(F, L)`' },
                    dpi: { type: 'integer', default: 300, minimum: 96, maximum: 600 },
                    transparent: { type: 'boolean', default: false },
                    noPdf: { type: 'boolean', default: false },
                    noSvg: { type: 'boolean', default: false },
                  },
                },
              },
            },
          },
          responses: { '200': { description: 'Rendered SVG/PDF/PNG download URLs, attributions, and overlap QA' } },
        },
      },
    },
  };
}

async function readJsonBody(req) {
  let bytes = 0;
  const chunks = [];
  for await (const c of req) {
    bytes += c.length;
    if (bytes > MAX_BODY_BYTES) throw Object.assign(new Error('Request body exceeds 2 MB limit'), { status: 413 });
    chunks.push(c);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw Object.assign(new Error('Invalid JSON request body'), { status: 400 });
  }
}

function sendJson(res, status, obj) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'content-type, authorization, x-api-key, mcp-session-id',
    'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
    'cache-control': 'no-store',
  });
  res.end(JSON.stringify(obj, null, 2));
}

function checkAuth(req, apiKey) {
  if (!apiKey) return true;
  const auth = req.headers.authorization || '';
  if (auth === `Bearer ${apiKey}`) return true;
  if (req.headers['x-api-key'] === apiKey) return true;
  return false;
}

function cleanupOldJobs(jobsRoot, ttlMs) {
  try {
    const now = Date.now();
    for (const ent of readdirSync(jobsRoot, { withFileTypes: true })) {
      if (!ent.isDirectory()) continue;
      const p = join(jobsRoot, ent.name);
      const st = statSync(p);
      if (now - st.mtimeMs > ttlMs) {
        rmSync(p, { recursive: true, force: true });
      }
    }
  } catch {}
}

export function startHttpServer({
  host = process.env.HOST || '127.0.0.1',
  port = Number(process.env.PORT || 3845),
  publicUrl = process.env.PUBLIC_BASE_URL || '',
  apiKey = process.env.BIO_VECTOR_API_KEY || '',
  jobsRoot = resolve(process.env.BIO_VECTOR_JOBS_DIR || join(tmpdir(), 'bio-vector-kit-jobs')),
  ttlMinutes = Number(process.env.BIO_VECTOR_JOB_TTL_MINUTES || 120),
} = {}) {
  mkdirSync(jobsRoot, { recursive: true });
  const ttlMs = Math.max(5, ttlMinutes) * 60 * 1000;
  const cleaner = setInterval(() => cleanupOldJobs(jobsRoot, ttlMs), 15 * 60 * 1000);
  cleaner.unref();

  const srv = createServer(async (req, res) => {
    try {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': 'content-type, authorization, x-api-key, mcp-session-id',
          'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
        });
        res.end();
        return;
      }

      const urlObj = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
      const pathname = urlObj.pathname;
      const inferredBase = publicUrl || `${urlObj.protocol}//${req.headers.host || `${host}:${port}`}`;

      // 1. Open health check & OpenAPI schema
      if ((req.method === 'GET' || req.method === 'HEAD') && pathname === '/health') {
        sendJson(res, 200, { ok: true, server: SERVER_INFO, mode: 'remote-http-mcp+openapi' });
        return;
      }
      if ((req.method === 'GET' || req.method === 'HEAD') && pathname === '/openapi.json') {
        sendJson(res, 200, buildOpenApiSpec(inferredBase));
        return;
      }

      // 2. Rendered artifact downloads: /files/<jobId>/<filename>
      if ((req.method === 'GET' || req.method === 'HEAD') && pathname.startsWith('/files/')) {
        const parts = pathname.slice('/files/'.length).split('/').map(decodeURIComponent);
        if (parts.length !== 2) { sendJson(res, 404, { error: 'Not found' }); return; }
        const [jobId, filename] = parts;
        if (!/^[a-f0-9-]{8,64}$/i.test(jobId) || !/^[a-zA-Z0-9._-]+$/.test(filename)) {
          sendJson(res, 400, { error: 'Invalid file identifier' });
          return;
        }
        const candidates = [
          normalize(join(jobsRoot, jobId, 'out', filename)),
          normalize(join(jobsRoot, jobId, filename)),
        ];
        const hit = candidates.find((p) => p.startsWith(jobsRoot) && existsSync(p));
        if (!hit) { sendJson(res, 404, { error: 'File expired or not found' }); return; }
        const mime = FILE_MIME[extname(hit).toLowerCase()] || 'application/octet-stream';
        const data = readFileSync(hit);
        res.writeHead(200, {
          'content-type': mime,
          'content-length': String(data.byteLength),
          'access-control-allow-origin': '*',
          'cache-control': 'public, max-age=3600',
        });
        res.end(req.method === 'HEAD' ? undefined : data);
        return;
      }

      // 3. Protected endpoints (/mcp and /api/*)
      if (!checkAuth(req, apiKey)) {
        sendJson(res, 401, { error: 'Unauthorized: provide Bearer token or X-API-Key' });
        return;
      }

      const ctx = { remote: true, jobsRoot, publicBaseUrl: inferredBase };

      // Streamable HTTP MCP endpoint
      if (pathname === '/mcp') {
        if (req.method === 'DELETE') {
          res.writeHead(204, { 'access-control-allow-origin': '*' });
          res.end();
          return;
        }
        if (req.method === 'GET') {
          sendJson(res, 200, {
            name: SERVER_INFO.name,
            version: SERVER_INFO.version,
            transport: 'streamable-http',
            endpoint: `${inferredBase.replace(/\/+$/, '')}/mcp`,
            openapi: `${inferredBase.replace(/\/+$/, '')}/openapi.json`,
          });
          return;
        }
        if (req.method === 'POST') {
          const body = await readJsonBody(req);
          if (Array.isArray(body)) {
            const replies = (await Promise.all(body.map((m) => handleJsonRpcMessage(m, ctx)))).filter(Boolean);
            if (replies.length === 0) { res.writeHead(202, { 'access-control-allow-origin': '*' }); res.end(); return; }
            sendJson(res, 200, replies);
            return;
          }
          const reply = await handleJsonRpcMessage(body, ctx);
          if (!reply) { res.writeHead(202, { 'access-control-allow-origin': '*' }); res.end(); return; }
          sendJson(res, 200, reply);
          return;
        }
      }

      // REST API endpoints (ChatGPT Actions / Dify / Coze / n8n)
      if (req.method === 'GET' && pathname === '/api/templates') {
        sendJson(res, 200, await executeTool('bio_list_templates', {}, ctx));
        return;
      }
      if (req.method === 'GET' && pathname.startsWith('/api/templates/')) {
        const id = decodeURIComponent(pathname.slice('/api/templates/'.length));
        sendJson(res, 200, await executeTool('bio_get_template', { id }, ctx));
        return;
      }
      if (req.method === 'GET' && pathname === '/api/stats') {
        sendJson(res, 200, await executeTool('bio_catalog_stats', {}, ctx));
        return;
      }
      if (req.method === 'GET' && pathname === '/api/search') {
        const query = urlObj.searchParams.get('query') || '';
        if (!query) { sendJson(res, 400, { error: 'Missing required query parameter `query`' }); return; }
        const data = await executeTool(
          'bio_search_assets',
          {
            query,
            source: urlObj.searchParams.get('source') || undefined,
            category: urlObj.searchParams.get('category') || undefined,
            limit: urlObj.searchParams.has('limit') ? Number(urlObj.searchParams.get('limit')) : 16,
          },
          ctx
        );
        sendJson(res, 200, data);
        return;
      }
      if (req.method === 'POST' && pathname === '/api/preview') {
        const body = await readJsonBody(req);
        sendJson(res, 200, await executeTool('bio_preview_assets', body, ctx));
        return;
      }
      if (req.method === 'POST' && pathname === '/api/render') {
        const body = await readJsonBody(req);
        sendJson(res, 200, await executeTool('bio_render_figure', body, ctx));
        return;
      }

      sendJson(res, 404, { error: `Route not found: ${req.method} ${pathname}` });
    } catch (err) {
      const status = err?.status || 500;
      sendJson(res, status, { error: err?.message || String(err) });
    }
  });

  return new Promise((resolveStart, rejectStart) => {
    srv.on('error', rejectStart);
    srv.listen(port, host, () => {
      const addr = srv.address();
      resolveStart({
        server: srv,
        host,
        port: addr.port,
        close: () => {
          clearInterval(cleaner);
          return new Promise((r) => srv.close(() => r()));
        },
      });
    });
  });
}

// Run directly when invoked as a script
if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  const { host, port } = await startHttpServer();
  console.error(`[bio-vector-kit] Streamable HTTP MCP & OpenAPI server listening on http://${host}:${port}`);
  console.error(`  MCP endpoint:     http://${host}:${port}/mcp`);
  console.error(`  OpenAPI 3.1 spec: http://${host}:${port}/openapi.json`);
}
