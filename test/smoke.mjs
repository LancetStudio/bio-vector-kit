// Comprehensive smoke, security, protocol, SVG, search, and cross-platform test suite
// for bio-vector-kit (zero external dependencies).

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { normalizeSvg, scopeSvgIds } from '../src/svg-normalize.mjs';
import { recolorSvg } from '../src/svg-recolor.mjs';
import { searchCatalog, getAssetById } from '../src/catalog.mjs';
import { isWithinDir, sanitizeOutputName } from '../src/render-bridge.mjs';
import { startHttpServer } from '../src/http-server.mjs';
import { redactProxyUrl } from '../src/setup.mjs';
import { PKG_ROOT } from '../src/paths.mjs';

// 1. SVG normalization, self-closing root expansion, XSS/external resource stripping
const raw = `<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY x "y">]><svg width="200pt" height="100pt"><metadata>bloat</metadata><script>alert(1)</script><foreignObject><div>xss</div></foreignObject><image href="https://evil.example/track.png" width="10" height="10"/><style>@import url("https://evil.example/a.css"); #r1 { stroke: #000; } path { fill: #ff0000; }</style><defs><linearGradient id="g1"><stop stop-color="#ff0000"/></linearGradient></defs><rect id="r1" onclick="alert(2)" fill="url(#g1)" width="200" height="100"/><a href="javascript:alert(3)"><path d="M0,0L10,10"/></a></svg>`;
const norm = normalizeSvg(raw);
assert.equal(norm.hasRaster, false, 'External http image should be stripped');
assert.equal(norm.vectorStatus, 'verified-vector');
assert.ok(!norm.svg.includes('<script'));
assert.ok(!norm.svg.includes('<foreignObject'));
assert.ok(!norm.svg.includes('<metadata'));
assert.ok(!norm.svg.includes('onclick'));
assert.ok(!norm.svg.includes('javascript:'));
assert.ok(!norm.svg.includes('@import'));
assert.ok(!norm.svg.includes('evil.example'));
assert.ok(norm.svg.includes('viewBox="0 0 266.667 133.333"'));
assert.equal(norm.aspect, 2);

// Self-closing <svg/> must expand cleanly without putting attributes after '/'
const selfClosed = normalizeSvg('<svg width="40" height="20"/>');
assert.ok(selfClosed.svg.startsWith('<svg ') && selfClosed.svg.endsWith('></svg>'), `Invalid self-closing expansion: ${selfClosed.svg}`);
assert.ok(!selfClosed.svg.includes('/ viewBox') && !selfClosed.svg.includes('/ xmlns'));

// 2. ID, CSS #id, CSS class, and bare tag-selector scoping + ElementTree ns0:svg prefix stripping
const nsSvg = `<?xml version='1.0'?><ns0:svg xmlns:ns0="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><ns0:style>.cls-1{fill:#ff0000;} #hero{stroke:#000;} path{fill:#00ff00;}</ns0:style><ns0:rect id="hero" class="cls-1" width="50" height="50"/><ns0:path d="M0,0L5,5"/></ns0:svg>`;
const normNs = normalizeSvg(nsSvg);
assert.ok(normNs.svg.startsWith('<svg '), 'ns0:svg prefix should normalize to standard <svg>');
assert.ok(!normNs.svg.includes('ns0:'), 'All ns0: element prefixes must be stripped');
const scopedCls = scopeSvgIds(normNs.svg, 'bvk9');
assert.ok(scopedCls.includes('.bvk9_cls-1{'), 'CSS class selector inside <style> must be scoped');
assert.ok(scopedCls.includes('class="bvk9_cls-1"'), 'class attribute must be scoped');
assert.ok(scopedCls.includes('#bvk9_hero{'), 'CSS #id selector inside <style> must be scoped');
assert.ok(scopedCls.includes('#bvk9_root path{'), 'Bare element selector must be scoped under #prefix_root');

const scoped = scopeSvgIds(norm.svg, 'bvk42');
assert.ok(scoped.includes('id="bvk42_g1"'));
assert.ok(scoped.includes('url(#bvk42_g1)'));
assert.ok(scoped.includes('id="bvk42_r1"'));
assert.ok(scoped.includes('#bvk42_r1'));
assert.ok(!scoped.includes('url(#g1)'));

// 3. Palette harmonization: alpha preservation, strokeColor isolation, strength=0 preservation
const alphaSvg = `<svg viewBox="0 0 100 100"><rect fill="rgba(255, 0, 0, 0.15)" stroke="#00ff00" width="50" height="50"/><circle fill="#00aa44" stroke="#112233" r="10"/></svg>`;
const harmonizedAlpha = recolorSvg(alphaSvg, { palette: 'biorender' });
assert.ok(/rgba\(\d+,\d+,\d+,0\.15\)/.test(harmonizedAlpha), `Alpha 0.15 must be preserved: ${harmonizedAlpha}`);

const strokeOnly = recolorSvg(alphaSvg, { strokeColor: '#223344' });
assert.ok(strokeOnly.includes('fill="#00aa44"'), 'strokeColor alone must NOT alter unrelated fill colors');
assert.ok(strokeOnly.includes('stroke="#223344"'), 'strokeColor must update stroke');

const zeroStrength = recolorSvg('<svg><rect fill="#12ab34"/></svg>', { palette: 'biorender', strength: 0 });
assert.ok(zeroStrength.includes('fill="#12ab34"'), 'strength=0 must preserve original color');

const harmonized = recolorSvg(scoped, { palette: 'biorender' });
assert.ok(!harmonized.includes('#ff0000'), 'Garish pure red should harmonize to muted BioRender coral');
assert.ok(harmonized.includes('stop-color="#'), 'Gradient stop-color must be preserved');

const tinted = recolorSvg(scoped, { tint: '#4A90A4' });
assert.ok(tinted.includes('stop-color="#'), 'Tint mode must keep valid hex stop-color');

// 4. Biomedical search ranking regression & CC BY-SA default exclusion
const tCellRes = searchCatalog('T-cell', { limit: 5 });
assert.ok(tCellRes.returned > 0 && /t[\s_-]*cell/i.test(tCellRes.items[0].name), `Expected T-cell top hit, got: ${tCellRes.items[0]?.name}`);

const bCellRes = searchCatalog('B-cell', { limit: 5 });
assert.ok(bCellRes.returned > 0 && /b[\s_-]*cell/i.test(bCellRes.items[0].name), `Expected B-cell top hit, got: ${bCellRes.items[0]?.name}`);

const dcRes = searchCatalog('DC', { limit: 5 });
assert.ok(dcRes.returned > 0 && /dendritic/i.test(dcRes.items[0].name), `Expected Dendritic cell for DC, got: ${dcRes.items[0]?.name}`);

const macRes = searchCatalog('巨噬细胞', { limit: 5 });
assert.ok(macRes.returned > 0 && /macrophage/i.test(macRes.items[0].name), `Expected Macrophage #1 for 巨噬细胞, got: ${macRes.items[0]?.name}`);

const nkRes = searchCatalog('NK细胞', { limit: 5 });
assert.ok(nkRes.returned > 0 && /(nk|natural killer)/i.test(nkRes.items[0].name), `Expected NK/Natural Killer #1 for NK细胞, got: ${nkRes.items[0]?.name}`);

assert.ok(macRes.excludedShareAlike > 0, 'Default search should exclude CC-BY-SA copyleft assets');
const saCheck = searchCatalog('', { includeShareAlike: false, limit: 60 });
assert.ok(saCheck.items.every((i) => !/BY-SA/i.test(i.license)), 'No CC-BY-SA items should appear when includeShareAlike=false');
assert.ok(getAssetById('niaid-bioart/immunology/t-cell-2'), 'O(1) getAssetById lookup must work');

// 5. Path safety & filename sanitization & proxy credential redaction
assert.equal(sanitizeOutputName('../../etc/passwd'), 'etc_passwd');
assert.equal(sanitizeOutputName('...'), 'figure');
assert.equal(isWithinDir('/tmp/jobs-other/a', '/tmp/jobs'), false, 'Prefix collision must be rejected');
assert.equal(isWithinDir('/tmp/jobs/a/b.png', '/tmp/jobs'), true);
assert.equal(redactProxyUrl('http://alice:secret@proxy.corp:8080'), 'http://***@proxy.corp:8080');

// 6. MCP stdio JSON-RPC 2.0 handshake, tools/list, UTF-8 Chinese Content-Length framing & clean exit
await new Promise((resolveTest, rejectTest) => {
  const proc = spawn(process.execPath, [join(PKG_ROOT, 'src', 'mcp-server.mjs')], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let out = '';
  let stderrOut = '';
  let verified = false;
  let settled = false;
  const replies = [];
  const finish = (err) => {
    if (settled) return;
    settled = true;
    clearTimeout(timeout);
    if (err) rejectTest(err);
    else resolveTest();
  };
  const timeout = setTimeout(() => { proc.kill(); finish(new Error('MCP smoke test timed out')); }, 10000);
  proc.stderr.setEncoding('utf8');
  proc.stderr.on('data', (chunk) => { stderrOut += chunk; });
  proc.stdout.setEncoding('utf8');
  proc.stdout.on('data', (chunk) => {
    out += chunk;
    let nl;
    while ((nl = out.indexOf('\n')) !== -1) {
      const line = out.slice(0, nl).trim();
      out = out.slice(nl + 1);
      if (line) replies.push(JSON.parse(line));
      if (replies.length === 5) {
        try {
          const byId = new Map(replies.map((r) => [r.id, r]));
          assert.equal(byId.get(1).result.serverInfo.name, 'bio-vector-kit');
          assert.equal(byId.get(1).result.protocolVersion, '2024-11-05');
          const names = byId.get(2).result.tools.map((t) => t.name);
          assert.equal(names.length, 8, `Expected 8 local stdio MCP tools, got ${names.length}`);
          assert.ok(names.includes('bio_search_assets'));
          assert.ok(names.includes('bio_preview_assets'));
          assert.ok(names.includes('bio_render_figure'));
          assert.equal(byId.get(3).result.isError, false);
          // Reply 4: UTF-8 Chinese query delivered via Content-Length framing!
          assert.equal(byId.get(4).result.isError, false);
          const zhParsed = JSON.parse(byId.get(4).result.content[0].text);
          assert.ok(/macrophage/i.test(zhParsed.items[0].name), 'UTF-8 Content-Length framing must preserve Chinese query');
          // Reply 5: Unknown tool must return JSON-RPC -32602 error
          assert.equal(byId.get(5).error?.code, -32602);
          verified = true;
          proc.stdin.end();
        } catch (e) {
          proc.kill();
          finish(e);
        }
      }
    }
  });
  proc.on('exit', (code, signal) => {
    if (code !== 0 || signal !== null) {
      return finish(new Error(`MCP server exited abnormally (code=${code}, signal=${signal}): ${stderrOut.trim()}`));
    }
    if (!verified || replies.length !== 5) {
      return finish(new Error(`MCP server exited before completing all 5 assertions (replies=${replies.length}): ${stderrOut.trim()}`));
    }
    finish();
  });
  proc.on('error', (e) => { finish(e); });

  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } }) + '\n');
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }) + '\n');
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'bio_catalog_stats', arguments: {} } }) + '\n');

  // Send a multi-byte UTF-8 Chinese query via Content-Length framing followed by another request
  const zhPayload = JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'bio_search_assets', arguments: { query: '巨噬细胞', limit: 3 } } });
  const zhBytes = Buffer.byteLength(zhPayload, 'utf8');
  proc.stdin.write(`Content-Length: ${zhBytes}\r\n\r\n${zhPayload}`);
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'does_not_exist', arguments: {} } }) + '\n');
});

// 7. Remote Streamable HTTP MCP + OpenAPI 3.1 + Auth & Security Boundary Tests
// Non-loopback host without API key must refuse to start!
let threwNonLoopback = false;
try {
  await startHttpServer({ host: '0.0.0.0', port: 0, apiKey: '' });
} catch {
  threwNonLoopback = true;
}
assert.equal(threwNonLoopback, true, 'Non-loopback bind without API key must be refused');

const httpSrv = await startHttpServer({ host: '127.0.0.1', port: 0, apiKey: 'test-token-123' });
try {
  const base = `http://127.0.0.1:${httpSrv.port}`;
  const health = await (await fetch(`${base}/health`)).json();
  assert.equal(health.ok, true);

  const spec = await (await fetch(`${base}/openapi.json`)).json();
  assert.equal(spec.openapi, '3.1.0');
  assert.ok(spec.components?.securitySchemes?.bearerAuth);
  assert.ok(spec.paths['/api/search'] && spec.paths['/api/render']);

  // Unauthenticated access must fail with 401
  const unauth = await fetch(`${base}/api/stats`);
  assert.equal(unauth.status, 401);

  const headers = { Authorization: 'Bearer test-token-123', 'Content-Type': 'application/json' };
  const statsRes = await (await fetch(`${base}/api/stats`, { headers })).json();
  assert.ok(statsRes.stats.total >= 9000, 'Expected bundled 9,000+ asset catalog in remote stats');

  // GET /mcp without SSE must return 405 Method Not Allowed
  const getMcp = await fetch(`${base}/mcp`, { headers });
  assert.equal(getMcp.status, 405);

  // Unknown future protocol version must negotiate to supported version, NOT echo 2099-01-01
  const initRes = await (await fetch(`${base}/mcp`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'initialize', params: { protocolVersion: '2099-01-01' } }),
  })).json();
  assert.notEqual(initRes.result.protocolVersion, '2099-01-01');

  // Malformed empty JSON-RPC object must return -32600 Invalid Request
  const emptyRpc = await (await fetch(`${base}/mcp`, {
    method: 'POST',
    headers,
    body: JSON.stringify({}),
  })).json();
  assert.equal(emptyRpc.error?.code, -32600);

  const searchRes = await (await fetch(`${base}/api/search?query=T-cell&limit=3`, { headers })).json();
  assert.ok(searchRes.returned >= 1 && /t[\s_-]*cell/i.test(searchRes.items[0].name));

  const tplList = await (await fetch(`${base}/api/templates`, { headers })).json();
  assert.equal(tplList.templates.length, 4);
  const tplOne = await (await fetch(`${base}/api/templates/intracellular-signaling`, { headers })).json();
  assert.ok(tplOne.code.includes('L.geneTrack'));

  // Streamable HTTP MCP tools/list must hide local-only bio_open_illustrator AND local figPath/outDir schema props
  const mcpList = await (await fetch(`${base}/mcp`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ jsonrpc: '2.0', id: 10, method: 'tools/list' }),
  })).json();
  const remoteNames = mcpList.result.tools.map((t) => t.name);
  assert.ok(remoteNames.includes('bio_search_assets'));
  assert.ok(remoteNames.includes('bio_render_figure'));
  assert.ok(!remoteNames.includes('bio_open_illustrator'), 'Local macOS Illustrator tool must not be exposed remotely');
  const renderTool = mcpList.result.tools.find((t) => t.name === 'bio_render_figure');
  assert.ok(!renderTool.inputSchema.properties.figPath, 'Remote schema must omit local figPath');
  assert.deepEqual(renderTool.inputSchema.required, ['code']);
  assert.equal(renderTool.inputSchema.properties.dpi.maximum, 600);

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

  // Path traversal & malformed percent-encoding on /files/ must return 400 or 404 (not 500)
  const trav = await fetch(`${base}/files/..%2F..%2Fetc/passwd`);
  assert.ok(trav.status === 400 || trav.status === 404);
  const badPct = await fetch(`${base}/files/%E0%A4%A/a.png`);
  assert.equal(badPct.status, 400);
} finally {
  await httpSrv.close();
}

console.log('ALL SMOKE, SEARCH, SVG, STDIO MCP, HTTP MCP & SECURITY TESTS PASSED');
