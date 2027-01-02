#!/usr/bin/env node
// Remote Streamable HTTP MCP + OpenAPI 3.1 REST server for cloud AI clients:
// ChatGPT Custom GPT Actions & Connectors, Claude.ai Remote MCP, Dify, Coze, FastGPT, n8n.
// Zero external dependencies (pure Node.js >= 22 built-in http).

import { createHash, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { executeTool, handleJsonRpcMessage, SERVER_INFO } from './mcp-core.mjs';
import { isWithinDir } from './render-bridge.mjs';
import { TEMPLATES } from './templates.mjs';

const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB
const JOBS_ROOT_MARKER = '.bvk-jobs-root';
const JOB_META_FILE = '.bvk-job.json';

const FILE_MIME = {
  '.png': 'image/png',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.pdf': 'application/pdf',
  '.json': 'application/json; charset=utf-8',
};

function isLoopbackHost(host) {
  const h = String(host || '').trim().toLowerCase();
  return h === '127.0.0.1' || h === 'localhost' || h === '::1';
}

function sha256Buf(str) {
  return createHash('sha256').update(String(str), 'utf8').digest();
}

function checkAuth(req, apiKey) {
  if (!apiKey) return true;
  const expected = sha256Buf(apiKey);
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) {
    const provided = sha256Buf(auth.slice(7));
    if (timingSafeEqual(expected, provided)) return true;
  }
  const headerKey = req.headers['x-api-key'];
  if (typeof headerKey === 'string' && headerKey.length > 0) {
    const provided = sha256Buf(headerKey);
    if (timingSafeEqual(expected, provided)) return true;
  }
  return false;
}

function corsHeaders(req, allowedOrigins) {
  const reqOrigin = req.headers.origin;
  let allowOrigin = '*';
  if (allowedOrigins && allowedOrigins.length > 0) {
    allowOrigin = reqOrigin && allowedOrigins.includes(reqOrigin) ? reqOrigin : allowedOrigins[0];
  }
  return {
    'access-control-allow-origin': allowOrigin,
    'access-control-allow-headers': 'content-type, authorization, x-api-key, mcp-session-id, mcp-protocol-version',
    'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  };
}

function buildOpenApiSpec(serverUrl) {
  const errRef = {
    content: {
      'application/json': {
        schema: {
          type: 'object',
          properties: { error: { type: 'string' } },
          required: ['error'],
        },
      },
    },
  };
  const commonErrors = {
    '400': { description: 'Invalid request parameters', ...errRef },
    '401': { description: 'Unauthorized', ...errRef },
    '429': { description: 'Render queue full / rate limited', ...errRef },
    '500': { description: 'Internal server error', ...errRef },
  };
  return {
    openapi: '3.1.0',
    info: {
      title: 'bio-vector-kit API',
      version: SERVER_INFO.version,
      description:
        'BioRender-grade true-vector scientific illustration API powered by 300 unified BioRender-style pure-vector flagship SVGs (lancet-core, searched by default) with 9,078 external open-source biomedical SVGs (Bioicons, DBCLS TogoTV, Reactome, NIH/NIAID BioArt) available as opt-in fallback. Compatible with ChatGPT Actions, Dify, Coze, and n8n.',
    },
    servers: [{ url: serverUrl || 'http://127.0.0.1:3845' }],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer' },
        apiKeyAuth: { type: 'apiKey', in: 'header', name: 'X-API-Key' },
      },
    },
    security: [{ bearerAuth: [] }, { apiKeyAuth: [] }],
    paths: {
      '/api/templates': {
        get: {
          operationId: 'listBioTemplates',
          summary: 'List curated BioRender-style scientific figure templates',
          responses: { '200': { description: 'Template catalog JSON' }, ...commonErrors },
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
                enum: TEMPLATES.map((t) => t.id),
              },
            },
          ],
          responses: { '200': { description: 'Template metadata and code' }, '404': { description: 'Template not found', ...errRef }, ...commonErrors },
        },
      },
      '/api/stats': {
        get: {
          operationId: 'getCatalogStats',
          summary: 'Inspect catalog counts and available journal palettes',
          responses: { '200': { description: 'Catalog stats JSON' }, ...commonErrors },
        },
      },
      '/api/search': {
        get: {
          operationId: 'searchBioAssets',
          summary: 'Search 300 unified BioRender-style lancet-core pure-vector SVGs by default (set includeExternal=true for 9,078 external open-source fallback SVGs)',
          parameters: [
            { name: 'query', in: 'query', required: true, schema: { type: 'string' }, description: 'Search terms in English or Chinese (e.g. "T cell", "巨噬细胞", "神经元", "CRISPR")' },
            { name: 'source', in: 'query', required: false, schema: { type: 'string', enum: ['lancet-core', 'bioicons', 'togotv', 'reactome', 'niaid-bioart', 'servier-smart'] } },
            { name: 'category', in: 'query', required: false, schema: { type: 'string' } },
            { name: 'style', in: 'query', required: false, schema: { type: 'string', enum: ['all', 'biorender'], default: 'all' } },
            { name: 'includeExternal', in: 'query', required: false, schema: { type: 'boolean', default: false }, description: 'Default false (only search 300 unified BioRender-style lancet-core SVGs). Set true to enable 9,078 external open-source fallback SVGs.' },
            { name: 'includeShareAlike', in: 'query', required: false, schema: { type: 'boolean', default: false } },
            { name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 16, minimum: 1, maximum: 60 } },
          ],
          responses: { '200': { description: 'Matching SVG assets' }, ...commonErrors },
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
                    assetIds: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 24 },
                    palette: { type: 'string', enum: ['biorender', 'nature', 'cell', 'nsfc', 'grayscale'] },
                    tint: { type: 'string' },
                    columns: { type: 'integer', minimum: 1, maximum: 6 },
                  },
                },
              },
            },
          },
          responses: { '200': { description: 'Preview PNG URL and item list' }, ...commonErrors },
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
          responses: { '200': { description: 'Rendered SVG/PDF/PNG download URLs, attributions, and overlap QA' }, '413': { description: 'Body too large', ...errRef }, ...commonErrors },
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

function sendJson(res, req, status, obj, allowedOrigins) {
  const body = JSON.stringify(obj, null, 2);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...corsHeaders(req, allowedOrigins),
  });
  res.end(req.method === 'HEAD' ? undefined : body);
}

function cleanupOldJobs(jobsRoot, ttlMs) {
  try {
    if (!existsSync(join(jobsRoot, JOBS_ROOT_MARKER))) return;
    const now = Date.now();
    for (const ent of readdirSync(jobsRoot, { withFileTypes: true })) {
      if (!ent.isDirectory()) continue;
      const p = join(jobsRoot, ent.name);
      const metaPath = join(p, JOB_META_FILE);
      if (!existsSync(metaPath)) continue; // Never delete directories not owned by bio-vector-kit
      let meta = null;
      try { meta = JSON.parse(readFileSync(metaPath, 'utf8')); } catch { continue; }
      const ts = Number(meta?.finishedAt || meta?.createdAt || statSync(p).mtimeMs);
      if (meta?.done === true && now - ts > ttlMs) {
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
  allowUnauthenticated = process.env.BIO_VECTOR_ALLOW_UNAUTHENTICATED === '1',
  allowedOrigins = (process.env.BIO_VECTOR_ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
  jobsRoot = resolve(process.env.BIO_VECTOR_JOBS_DIR || join(tmpdir(), 'bio-vector-kit-jobs')),
  ttlMinutes = Number(process.env.BIO_VECTOR_JOB_TTL_MINUTES || 120),
} = {}) {
  const cleanApiKey = String(apiKey || '').trim();
  if (!isLoopbackHost(host) && !cleanApiKey && !allowUnauthenticated) {
    throw new Error(
      `Refusing to bind non-loopback host "${host}" without BIO_VECTOR_API_KEY. Set BIO_VECTOR_API_KEY (recommended) or BIO_VECTOR_ALLOW_UNAUTHENTICATED=1 to override.`
    );
  }
  apiKey = cleanApiKey;

  mkdirSync(jobsRoot, { recursive: true });
  const markerPath = join(jobsRoot, JOBS_ROOT_MARKER);
  if (!existsSync(markerPath)) {
    writeFileSync(markerPath, JSON.stringify({ owner: 'bio-vector-kit', createdAt: new Date().toISOString() }) + '\n', 'utf8');
  }

  const ttlMs = Math.max(5, ttlMinutes) * 60 * 1000;
  const cleaner = setInterval(() => cleanupOldJobs(jobsRoot, ttlMs), 15 * 60 * 1000);
  cleaner.unref();

  const srv = createServer(async (req, res) => {
    try {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, corsHeaders(req, allowedOrigins));
        res.end();
        return;
      }

      const urlObj = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
      const pathname = urlObj.pathname;
      const inferredBase = publicUrl || `${urlObj.protocol}//${req.headers.host || `${host}:${port}`}`;

      // 1. Open health check & OpenAPI schema
      if ((req.method === 'GET' || req.method === 'HEAD') && pathname === '/health') {
        sendJson(res, req, 200, { ok: true, server: SERVER_INFO, mode: 'remote-http-mcp+openapi' }, allowedOrigins);
        return;
      }
      if ((req.method === 'GET' || req.method === 'HEAD') && pathname === '/openapi.json') {
        sendJson(res, req, 200, buildOpenApiSpec(inferredBase), allowedOrigins);
        return;
      }

      // 2. Rendered artifact downloads: /files/<jobId>/<filename>
      if ((req.method === 'GET' || req.method === 'HEAD') && pathname.startsWith('/files/')) {
        let parts;
        try {
          parts = pathname.slice('/files/'.length).split('/').map(decodeURIComponent);
        } catch {
          sendJson(res, req, 400, { error: 'Malformed file URL' }, allowedOrigins);
          return;
        }
        if (parts.length !== 2) { sendJson(res, req, 404, { error: 'Not found' }, allowedOrigins); return; }
        const [jobId, filename] = parts;
        if (!/^[a-f0-9-]{8,64}$/i.test(jobId) || !/^[a-zA-Z0-9._-]+$/.test(filename) || filename.startsWith('.')) {
          sendJson(res, req, 400, { error: 'Invalid file identifier' }, allowedOrigins);
          return;
        }
        const jobDir = join(jobsRoot, jobId);
        if (!isWithinDir(jobDir, jobsRoot) || !existsSync(join(jobDir, JOB_META_FILE))) {
          sendJson(res, req, 404, { error: 'File expired or not found' }, allowedOrigins);
          return;
        }
        const candidates = [
          normalize(join(jobDir, 'out', filename)),
          normalize(join(jobDir, filename)),
        ];
        const hit = candidates.find((p) => isWithinDir(p, jobDir) && existsSync(p) && statSync(p).isFile());
        if (!hit) { sendJson(res, req, 404, { error: 'File expired or not found' }, allowedOrigins); return; }
        const ext = extname(hit).toLowerCase();
        const mime = FILE_MIME[ext] || 'application/octet-stream';
        const data = readFileSync(hit);
        const headers = {
          'content-type': mime,
          'content-length': String(data.byteLength),
          'cache-control': 'private, no-store',
          'x-content-type-options': 'nosniff',
          ...corsHeaders(req, allowedOrigins),
        };
        if (ext === '.svg') {
          headers['content-disposition'] = `attachment; filename="${filename}"`;
          headers['content-security-policy'] = "sandbox; default-src 'none'";
        }
        res.writeHead(200, headers);
        res.end(req.method === 'HEAD' ? undefined : data);
        return;
      }

      // 3. Protected endpoints (/mcp and /api/*)
      if (!checkAuth(req, apiKey)) {
        sendJson(res, req, 401, { error: 'Unauthorized: provide Bearer token or X-API-Key' }, allowedOrigins);
        return;
      }

      const ctx = { remote: true, jobsRoot, publicBaseUrl: inferredBase };

      // Streamable HTTP MCP endpoint
      if (pathname === '/mcp') {
        if (req.method === 'DELETE') {
          res.writeHead(204, corsHeaders(req, allowedOrigins));
          res.end();
          return;
        }
        if (req.method === 'GET') {
          res.writeHead(405, {
            allow: 'POST, DELETE, OPTIONS',
            'content-type': 'application/json; charset=utf-8',
            ...corsHeaders(req, allowedOrigins),
          });
          res.end(JSON.stringify({ error: 'Method Not Allowed: use POST /mcp for JSON-RPC requests or GET /health for server info' }));
          return;
        }
        if (req.method === 'POST') {
          const body = await readJsonBody(req);
          if (Array.isArray(body)) {
            if (body.length === 0) {
              sendJson(res, req, 400, { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Empty JSON-RPC batch' } }, allowedOrigins);
              return;
            }
            const replies = (await Promise.all(body.map((m) => handleJsonRpcMessage(m, ctx)))).filter(Boolean);
            if (replies.length === 0) { res.writeHead(202, corsHeaders(req, allowedOrigins)); res.end(); return; }
            sendJson(res, req, 200, replies, allowedOrigins);
            return;
          }
          const reply = await handleJsonRpcMessage(body, ctx);
          if (!reply) { res.writeHead(202, corsHeaders(req, allowedOrigins)); res.end(); return; }
          sendJson(res, req, 200, reply, allowedOrigins);
          return;
        }
      }

      // REST API endpoints (ChatGPT Actions / Dify / Coze / n8n)
      if (req.method === 'GET' && pathname === '/api/templates') {
        sendJson(res, req, 200, await executeTool('bio_list_templates', {}, ctx), allowedOrigins);
        return;
      }
      if (req.method === 'GET' && pathname.startsWith('/api/templates/')) {
        let id;
        try { id = decodeURIComponent(pathname.slice('/api/templates/'.length)); } catch {
          sendJson(res, req, 400, { error: 'Malformed template ID' }, allowedOrigins);
          return;
        }
        sendJson(res, req, 200, await executeTool('bio_get_template', { id }, ctx), allowedOrigins);
        return;
      }
      if (req.method === 'GET' && pathname === '/api/stats') {
        sendJson(res, req, 200, await executeTool('bio_catalog_stats', {}, ctx), allowedOrigins);
        return;
      }
      if (req.method === 'GET' && pathname === '/api/search') {
        const query = urlObj.searchParams.get('query') || '';
        if (!query) { sendJson(res, req, 400, { error: 'Missing required query parameter `query`' }, allowedOrigins); return; }
        const includeExternalParam = urlObj.searchParams.get('includeExternal');
        const data = await executeTool(
          'bio_search_assets',
          {
            query,
            source: urlObj.searchParams.get('source') || undefined,
            category: urlObj.searchParams.get('category') || undefined,
            style: urlObj.searchParams.get('style') || undefined,
            includeExternal: includeExternalParam === 'true' || includeExternalParam === '1',
            includeShareAlike: urlObj.searchParams.get('includeShareAlike') === 'true',
            limit: urlObj.searchParams.has('limit') ? Number(urlObj.searchParams.get('limit')) : 16,
          },
          ctx
        );
        sendJson(res, req, 200, data, allowedOrigins);
        return;
      }
      if (req.method === 'POST' && pathname === '/api/preview') {
        const body = await readJsonBody(req);
        sendJson(res, req, 200, await executeTool('bio_preview_assets', body, ctx), allowedOrigins);
        return;
      }
      if (req.method === 'POST' && pathname === '/api/render') {
        const body = await readJsonBody(req);
        sendJson(res, req, 200, await executeTool('bio_render_figure', body, ctx), allowedOrigins);
        return;
      }

      sendJson(res, req, 404, { error: `Route not found: ${req.method} ${pathname}` }, allowedOrigins);
    } catch (err) {
      const status = err?.status || 500;
      sendJson(res, req, status, { error: err?.message || String(err) }, allowedOrigins);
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

// Run directly when invoked as a script (Windows + POSIX safe)
if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const { host, port } = await startHttpServer();
  console.error(`[bio-vector-kit] Streamable HTTP MCP & OpenAPI server listening on http://${host}:${port}`);
  console.error(`  MCP endpoint:     http://${host}:${port}/mcp`);
  console.error(`  OpenAPI 3.1 spec: http://${host}:${port}/openapi.json`);
}
