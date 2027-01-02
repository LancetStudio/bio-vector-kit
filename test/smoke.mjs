// Smoke & protocol test suite for bio-vector-kit (zero external dependencies)
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { normalizeSvg, scopeSvgIds } from '../src/svg-normalize.mjs';
import { recolorSvg } from '../src/svg-recolor.mjs';
import { startHttpServer } from '../src/http-server.mjs';
import { PKG_ROOT } from '../src/paths.mjs';

// 1. SVG normalization & viewBox inference
const raw = `<?xml version="1.0"?><!DOCTYPE svg><svg width="200pt" height="100pt"><metadata>bloat</metadata><script>alert(1)</script><defs><linearGradient id="g1"><stop stop-color="#ff0000"/></linearGradient></defs><rect id="r1" fill="url(#g1)" width="200" height="100"/></svg>`;
const norm = normalizeSvg(raw);
assert.equal(norm.hasRaster, false);
assert.ok(!norm.svg.includes('<script'));
assert.ok(!norm.svg.includes('<metadata'));
assert.ok(norm.svg.includes('viewBox="0 0 266.667 133.333"'));
assert.equal(norm.aspect, 2);

// 2. ID & CSS class namespace isolation + ElementTree ns0:svg prefix normalization
const nsSvg = `<?xml version='1.0'?><ns0:svg xmlns:ns0="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><ns0:style>.cls-1{fill:#ff0000;}</ns0:style><ns0:rect class="cls-1" width="50" height="50"/></ns0:svg>`;
const normNs = normalizeSvg(nsSvg);
assert.ok(normNs.svg.startsWith('<svg '), 'ns0:svg prefix should normalize to standard <svg>');
assert.ok(!normNs.svg.includes('ns0:'), 'All ns0: element prefixes must be stripped');
const scopedCls = scopeSvgIds(normNs.svg, 'bvk9');
assert.ok(scopedCls.includes('.bvk9_cls-1{'), 'CSS class selector inside <style> must be scoped');
assert.ok(scopedCls.includes('class="bvk9_cls-1"'), 'class attribute must be scoped');

const scoped = scopeSvgIds(norm.svg, 'bvk42');
assert.ok(scoped.includes('id="bvk42_g1"'));
assert.ok(scoped.includes('url(#bvk42_g1)'));
assert.ok(scoped.includes('id="bvk42_r1"'));
assert.ok(!scoped.includes('url(#g1)'));

// 3. Palette harmonization preserves gradients & softens garish primary hues
const harmonized = recolorSvg(scoped, { palette: 'biorender' });
assert.ok(!harmonized.includes('#ff0000'), 'Garish pure red should harmonize to muted BioRender coral');
assert.ok(harmonized.includes('stop-color="#'), 'Gradient stop-color must be preserved');

const tinted = recolorSvg(scoped, { tint: '#4A90A4' });
assert.ok(tinted.includes('stop-color="#'), 'Tint mode must keep valid hex stop-color');

// 4. MCP stdio JSON-RPC 2.0 handshake & tools/list test
await new Promise((resolve, reject) => {
  const proc = spawn(process.execPath, [join(PKG_ROOT, 'src', 'mcp-server.mjs')], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let out = '';
  const replies = [];
  proc.stdout.setEncoding('utf8');
  proc.stdout.on('data', (chunk) => {
    out += chunk;
    let nl;
    while ((nl = out.indexOf('\n')) !== -1) {
      const line = out.slice(0, nl).trim();
      out = out.slice(nl + 1);
      if (line) replies.push(JSON.parse(line));
      if (replies.length === 3) {
        try {
          assert.equal(replies[0].id, 1);
          assert.equal(replies[0].result.serverInfo.name, 'bio-vector-kit');
          assert.equal(replies[1].id, 2);
          const names = replies[1].result.tools.map((t) => t.name);
          assert.ok(names.includes('bio_search_assets'));
          assert.ok(names.includes('bio_preview_assets'));
          assert.ok(names.includes('bio_render_figure'));
          assert.equal(replies[2].id, 3);
          assert.equal(replies[2].result.isError, false);
          proc.kill();
          resolve();
        } catch (e) {
          proc.kill();
          reject(e);
        }
      }
    }
  });
  proc.on('error', reject);
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } }) + '\n');
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }) + '\n');
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'bio_catalog_stats', arguments: {} } }) + '\n');
  setTimeout(() => { proc.kill(); reject(new Error('MCP smoke test timed out')); }, 10000);
});

// 5. Remote Streamable HTTP MCP + OpenAPI 3.1 + Auth & Security Boundary Tests
const httpSrv = await startHttpServer({ host: '127.0.0.1', port: 0, apiKey: 'test-token-123' });
try {
  const base = `http://127.0.0.1:${httpSrv.port}`;
  const health = await (await fetch(`${base}/health`)).json();
  assert.equal(health.ok, true);

  const spec = await (await fetch(`${base}/openapi.json`)).json();
  assert.equal(spec.openapi, '3.1.0');
  assert.ok(spec.paths['/api/search'] && spec.paths['/api/render']);

  // Unauthenticated access must fail with 401
  const unauth = await fetch(`${base}/api/stats`);
  assert.equal(unauth.status, 401);

  const headers = { Authorization: 'Bearer test-token-123', 'Content-Type': 'application/json' };
  const statsRes = await (await fetch(`${base}/api/stats`, { headers })).json();
  assert.ok(statsRes.stats.total >= 9000, 'Expected bundled 9,000+ asset catalog in remote stats');

  const searchRes = await (await fetch(`${base}/api/search?query=macrophage&limit=3`, { headers })).json();
  assert.ok(searchRes.returned >= 1);

  const tplList = await (await fetch(`${base}/api/templates`, { headers })).json();
  assert.equal(tplList.templates.length, 4);
  const tplOne = await (await fetch(`${base}/api/templates/intracellular-signaling`, { headers })).json();
  assert.ok(tplOne.code.includes('L.geneTrack'));

  // Streamable HTTP MCP tools/list must hide local-only bio_open_illustrator
  const mcpList = await (await fetch(`${base}/mcp`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ jsonrpc: '2.0', id: 10, method: 'tools/list' }),
  })).json();
  const remoteNames = mcpList.result.tools.map((t) => t.name);
  assert.ok(remoteNames.includes('bio_search_assets'));
  assert.ok(remoteNames.includes('bio_render_figure'));
  assert.ok(remoteNames.includes('bio_list_templates'));
  assert.ok(remoteNames.includes('bio_get_template'));
  assert.ok(!remoteNames.includes('bio_open_illustrator'), 'Local macOS Illustrator tool must not be exposed remotely');

  // Security boundary: arbitrary figPath read must be blocked in remote mode
  const blocked = await (await fetch(`${base}/mcp`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 11,
      method: 'tools/call',
      params: { name: 'bio_render_figure', arguments: { figPath: '/etc/passwd' } },
    }),
  })).json();
  assert.equal(blocked.result.isError, true, 'Remote figPath access must be rejected');

  // Path traversal on /files/ must be rejected
  const trav = await fetch(`${base}/files/..%2F..%2Fetc/passwd`);
  assert.ok(trav.status === 400 || trav.status === 404);
} finally {
  await httpSrv.close();
}

console.log('ALL SMOKE, STDIO MCP, HTTP MCP & SECURITY TESTS PASSED');
