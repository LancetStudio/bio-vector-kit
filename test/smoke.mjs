// Comprehensive smoke, security, protocol, SVG, search, and cross-platform test suite
// for bio-vector-kit (zero external dependencies).

import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { normalizeSvg, scopeSvgIds } from '../src/svg-normalize.mjs';
import { recolorSvg } from '../src/svg-recolor.mjs';
import { loadCatalog, searchCatalog, getAssetById } from '../src/catalog.mjs';
import { extractSafeSvgTarGz, loadAssetSvg } from '../src/asset-loader.mjs';
import { isWithinDir, renderFigure, sanitizeOutputName } from '../src/render-bridge.mjs';
import { startHttpServer } from '../src/http-server.mjs';
import { redactProxyUrl } from '../src/setup.mjs';
import { TEMPLATES } from '../src/templates.mjs';
import { findChrome, getAssetsDir, PKG_ROOT } from '../src/paths.mjs';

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

// 4. 300-asset flagship lancet-core library, default search lock, external fallback & CC BY-SA exclusion
const fullCatalog = loadCatalog(true);
assert.equal(fullCatalog.stats?.bySource?.['lancet-core'], 300, `Expected 300 lancet-core assets in catalog, got: ${fullCatalog.stats?.bySource?.['lancet-core']}`);
assert.equal(fullCatalog.stats?.lancetCore?.total, 300, 'Expected stats.lancetCore.total === 300');
assert.equal(fullCatalog.stats?.lancetCore?.bundledOffline, 49, 'Expected stats.lancetCore.bundledOffline === 49');
assert.equal(fullCatalog.stats?.lancetCore?.flagshipPack, 251, 'Expected stats.lancetCore.flagshipPack === 251');
assert.equal(Object.keys(fullCatalog.stats?.lancetCore?.categories || {}).length, 13, 'Expected 13 lancet-core categories');
assert.equal(fullCatalog.stats?.externalFallback, 9078, `Expected externalFallback === 9078, got: ${fullCatalog.stats?.externalFallback}`);
assert.ok((fullCatalog.stats?.total || 0) >= 9378, `Expected merged catalog total >= 9378, got: ${fullCatalog.stats?.total}`);
assert.ok((fullCatalog.stats?.verifiedVector || 0) >= 300, 'Expected at least 300 verifiedVector core assets');

const bundledCount = fullCatalog.assets.filter((a) => a.source === 'lancet-core' && a.bundledCore === true).length;
const flagshipCount = fullCatalog.assets.filter((a) => a.source === 'lancet-core' && a.flagshipPack === true).length;
assert.equal(bundledCount, 49, `Expected 49 bundledCore assets, got: ${bundledCount}`);
assert.equal(flagshipCount, 251, `Expected 251 flagshipPack assets, got: ${flagshipCount}`);

// Verify offline bundled loadAssetSvg in catalogOnly mode (zero network, 0 embedded <image>)
for (const bundledId of ['lancet-core/cells/t-cell', 'lancet-core/organelles/ribosome-translating']) {
  const coreLoaded = await loadAssetSvg(bundledId, { catalogOnly: true });
  assert.equal(coreLoaded.fromCache, true);
  assert.equal(coreLoaded.record?.source, 'lancet-core');
  assert.equal(coreLoaded.record?.bundledCore, true);
  assert.ok(coreLoaded.svg.startsWith('<svg '), `Loaded bundled ${bundledId} SVG must have clean <svg> root`);
  assert.ok(!/<image\b/i.test(coreLoaded.svg), `Bundled ${bundledId} SVG must contain 0 <image> rasters`);
}

// Verify flagshipPack metadata always, and offline cache loading whenever locally cached (CI-safe before release upload)
for (const flagshipId of ['lancet-core/neuro/pyramidal-neuron', 'lancet-core/molecules/crispr-cas9']) {
  const rec = getAssetById(flagshipId);
  assert.ok(rec, `${flagshipId} must exist in catalog`);
  assert.equal(rec.source, 'lancet-core');
  assert.equal(rec.flagshipPack, true);
  assert.ok(typeof rec.packUrl === 'string' && rec.packUrl.startsWith('https://github.com/LancetStudio/bio-vector-kit/releases/download/'), `Invalid packUrl for ${flagshipId}`);
  const localCacheFile = join(getAssetsDir(), rec.file);
  if (existsSync(localCacheFile)) {
    const fl = await loadAssetSvg(flagshipId, { catalogOnly: true });
    assert.equal(fl.fromCache, true, `${flagshipId} must load from local offline cache`);
    assert.ok(fl.svg.startsWith('<svg '), `${flagshipId} must have clean <svg> root`);
    assert.ok(!/<image\b/i.test(fl.svg), `${flagshipId} must contain 0 <image> rasters`);
  }
}

// Verify default searchCatalog() strictly locks to 300 unified lancet-core across 12 EN/ZH disciplinary queries
const flagship12Queries = [
  { q: 'T cell', expectRe: /t[\s_-]*cell/i },
  { q: '巨噬细胞', expectRe: /macrophage/i },
  { q: '神经元', expectRe: /neuron/i },
  { q: 'CRISPR', expectRe: /crispr/i },
  { q: '大脑', expectRe: /brain/i },
  { q: '心脏', expectRe: /heart/i },
  { q: '流式', expectRe: /flow|facs/i },
  { q: '类器官', expectRe: /organoid/i },
  { q: '移液枪', expectRe: /pipette/i },
  { q: '铁死亡', expectRe: /ferroptosis/i },
  { q: '斑马鱼', expectRe: /zebrafish/i },
  { q: '水稻', expectRe: /rice|cereal|crop/i },
];
for (const { q, expectRe } of flagship12Queries) {
  const r = searchCatalog(q, { limit: 10 });
  assert.equal(r.searchScope, 'lancet-core', `Default searchScope for "${q}" must be "lancet-core"`);
  assert.equal(r.externalFallbackCount, 9078, `externalFallbackCount for "${q}" must be 9078`);
  assert.ok(r.returned > 0, `Expected lancet-core hits for "${q}"`);
  assert.ok(
    r.items[0].id.startsWith('lancet-core/'),
    `Expected lancet-core/* #1 for "${q}", got: ${r.items[0]?.id} (${r.items[0]?.name})`
  );
  assert.ok(
    r.items.every((i) => i.source === 'lancet-core' && i.id.startsWith('lancet-core/')),
    `100% of default results for "${q}" must belong to lancet-core`
  );
  assert.equal(r.items[0].styleHint, 'biorender-core', `Expected styleHint "biorender-core" for ${r.items[0]?.id}`);
  assert.ok(expectRe.test(r.items[0].name), `Expected top hit for "${q}" to match ${expectRe}, got: ${r.items[0]?.name}`);
}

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

// Whole-word boundary regression: "crop" must NEVER match "Macrophage" as #1
const cropRes = searchCatalog('crop', { limit: 5 });
assert.ok(cropRes.returned > 0, 'Expected plant/crop matches for "crop"');
assert.ok(!/macrophage/i.test(cropRes.items[0].name), `"crop" must not rank Macrophage #1, got: ${cropRes.items[0]?.name}`);

// BioRender style ranking bias + styleHint field
const bioStyleRes = searchCatalog('mitochondria', { style: 'biorender', limit: 6 });
assert.equal(bioStyleRes.style, 'biorender');
assert.ok(bioStyleRes.items.every((i) => typeof i.styleHint === 'string' && i.styleHint.length > 0), 'Every search result must include styleHint');
assert.equal(bioStyleRes.items[0].styleHint, 'biorender-core', `Expected biorender-core #1 in biorender style, got: ${bioStyleRes.items[0]?.id} (${bioStyleRes.items[0]?.styleHint})`);

// Opt-in external fallback (includeExternal: true & explicit external source) + default CC-BY-SA exclusion
const extAllRes = searchCatalog('macrophage', { includeExternal: true, limit: 40 });
assert.equal(extAllRes.searchScope, 'all', 'includeExternal: true must set searchScope to "all"');
assert.equal(extAllRes.externalFallbackCount, 9078);
assert.ok(extAllRes.excludedShareAlike > 0, 'External fallback search must still exclude CC-BY-SA copyleft assets by default');
assert.ok(extAllRes.items.some((i) => i.source !== 'lancet-core'), 'includeExternal: true must include external sources');
assert.ok(extAllRes.items.every((i) => !/BY-SA/i.test(i.license)), 'No CC-BY-SA items may appear when includeShareAlike=false');

const extNiaidRes = searchCatalog('T cell', { source: 'niaid-bioart', limit: 10 });
assert.equal(extNiaidRes.searchScope, 'niaid-bioart');
assert.ok(extNiaidRes.returned > 0, 'Explicit source: niaid-bioart must return matching external icons');
assert.ok(extNiaidRes.items.every((i) => i.source === 'niaid-bioart'), 'Explicit source filter must return only that source');

const saCheck = searchCatalog('', { includeExternal: true, includeShareAlike: false, limit: 60 });
assert.ok(saCheck.excludedShareAlike > 0, 'Wildcard external search must exclude CC-BY-SA assets');
assert.ok(saCheck.items.every((i) => !/BY-SA/i.test(i.license)), 'No CC-BY-SA items should appear when includeShareAlike=false');

assert.ok(getAssetById('lancet-core/cells/t-cell'), 'O(1) getAssetById lookup must work for bundled lancet-core');
assert.ok(getAssetById('lancet-core/neuro/pyramidal-neuron'), 'O(1) getAssetById lookup must work for flagship lancet-core');
assert.ok(getAssetById('niaid-bioart/immunology/t-cell-2'), 'O(1) getAssetById lookup must work for upstream catalog');

// 5. Path safety, filename sanitization, proxy credential redaction & safe tar.gz extraction security
assert.equal(sanitizeOutputName('../../etc/passwd'), 'etc_passwd');
assert.equal(sanitizeOutputName('...'), 'figure');
assert.equal(isWithinDir('/tmp/jobs-other/a', '/tmp/jobs'), false, 'Prefix collision must be rejected');
assert.equal(isWithinDir('/tmp/jobs/a/b.png', '/tmp/jobs'), true);
assert.equal(redactProxyUrl('http://alice:secret@proxy.corp:8080'), 'http://***@proxy.corp:8080');

function makeSyntheticTarGz(entries) {
  const blocks = [];
  for (const ent of entries) {
    const data = Buffer.isBuffer(ent.data) ? ent.data : Buffer.from(String(ent.data || ''), 'utf8');
    const hdr = Buffer.alloc(512, 0);
    Buffer.from(ent.name, 'utf8').copy(hdr, 0, 0, 100);
    Buffer.from('0000644\0', 'ascii').copy(hdr, 100);
    Buffer.from('0000000\0', 'ascii').copy(hdr, 108);
    Buffer.from('0000000\0', 'ascii').copy(hdr, 116);
    Buffer.from(data.length.toString(8).padStart(11, '0') + '\0', 'ascii').copy(hdr, 124);
    Buffer.from(Math.floor(Date.now() / 1000).toString(8).padStart(11, '0') + '\0', 'ascii').copy(hdr, 136);
    hdr.fill(0x20, 148, 156);
    hdr[156] = (ent.typeflag ?? '0').charCodeAt(0);
    if (ent.linkname) Buffer.from(ent.linkname, 'utf8').copy(hdr, 157, 0, 100);
    Buffer.from('ustar\0', 'ascii').copy(hdr, 257);
    Buffer.from('00', 'ascii').copy(hdr, 263);
    let sum = 0;
    for (let i = 0; i < 512; i++) sum += hdr[i];
    Buffer.from(sum.toString(8).padStart(6, '0') + '\0 ', 'ascii').copy(hdr, 148);
    blocks.push(hdr);
    if (data.length > 0) {
      blocks.push(data);
      const rem = data.length % 512;
      if (rem !== 0) blocks.push(Buffer.alloc(512 - rem, 0));
    }
  }
  blocks.push(Buffer.alloc(1024, 0));
  return gzipSync(Buffer.concat(blocks));
}

const tarTmp = mkdtempSync(join(tmpdir(), 'bvk-safe-tar-'));
try {
  // Valid lancet-core SVG (including preceding PAX 'x' header) must extract cleanly
  const sampleSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>';
  const paxLine = '20 mtime=1700000000\n';
  const validGz = makeSyntheticTarGz([
    { name: '././@PaxHeader', typeflag: 'x', data: paxLine },
    { name: 'lancet-core/neuro/test-icon.svg', typeflag: '0', data: sampleSvg },
  ]);
  const exRes = extractSafeSvgTarGz(validGz, tarTmp);
  assert.equal(exRes.extractedCount, 1);
  assert.equal(readFileSync(join(tarTmp, 'lancet-core/neuro/test-icon.svg'), 'utf8'), sampleSvg);

  // Path traversal ../evil.svg must be rejected AND leave no files written
  const evilTravGz = makeSyntheticTarGz([
    { name: 'lancet-core/neuro/ok-before-evil.svg', typeflag: '0', data: sampleSvg },
    { name: '../evil.svg', typeflag: '0', data: sampleSvg },
  ]);
  assert.throws(() => extractSafeSvgTarGz(evilTravGz, tarTmp), /outside lancet-core|traversal/i);
  assert.equal(existsSync(join(tarTmp, 'lancet-core/neuro/ok-before-evil.svg')), false, 'Failed archive must not partially extract');

  // Nested traversal lancet-core/../../evil.svg must be rejected
  const nestedTravGz = makeSyntheticTarGz([
    { name: 'lancet-core/../../evil.svg', typeflag: '0', data: sampleSvg },
  ]);
  assert.throws(() => extractSafeSvgTarGz(nestedTravGz, tarTmp), /traversal/i);

  // Symlink entry (typeflag '2') and hardlink entry (typeflag '1') must be rejected
  const symlinkGz = makeSyntheticTarGz([
    { name: 'lancet-core/neuro/link.svg', typeflag: '2', linkname: '/etc/passwd', data: '' },
  ]);
  assert.throws(() => extractSafeSvgTarGz(symlinkGz, tarTmp), /typeflag/i);

  const hardlinkGz = makeSyntheticTarGz([
    { name: 'lancet-core/neuro/hard.svg', typeflag: '1', linkname: 'lancet-core/neuro/test-icon.svg', data: '' },
  ]);
  assert.throws(() => extractSafeSvgTarGz(hardlinkGz, tarTmp), /typeflag/i);

  // Non-SVG entry inside lancet-core/ must be rejected
  const nonSvgGz = makeSyntheticTarGz([
    { name: 'lancet-core/neuro/payload.js', typeflag: '0', data: 'alert(1)' },
  ]);
  assert.throws(() => extractSafeSvgTarGz(nonSvgGz, tarTmp), /non-SVG/i);

  // Oversized single SVG (> 5 MB) must be rejected
  const hugeSvgGz = makeSyntheticTarGz([
    { name: 'lancet-core/neuro/huge.svg', typeflag: '0', data: '<svg>' + ' '.repeat(5 * 1024 * 1024 + 32) + '</svg>' },
  ]);
  assert.throws(() => extractSafeSvgTarGz(hugeSvgGz, tarTmp), /size limit/i);
} finally {
  rmSync(tarTmp, { recursive: true, force: true });
}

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
          const searchTool = byId.get(2).result.tools.find((t) => t.name === 'bio_search_assets');
          assert.equal(searchTool?.inputSchema?.properties?.includeExternal?.type, 'boolean');
          assert.equal(byId.get(3).result.isError, false);
          const statsParsed = JSON.parse(byId.get(3).result.content[0].text);
          assert.equal(statsParsed.lancetCore?.total, 300);
          assert.equal(statsParsed.lancetCore?.bundledOffline, 49);
          assert.equal(statsParsed.lancetCore?.flagshipPack, 251);
          assert.equal(statsParsed.externalFallback, 9078);
          // Reply 4: UTF-8 Chinese query delivered via Content-Length framing!
          assert.equal(byId.get(4).result.isError, false);
          const zhParsed = JSON.parse(byId.get(4).result.content[0].text);
          assert.equal(zhParsed.searchScope, 'lancet-core');
          assert.ok(zhParsed.items.every((i) => i.source === 'lancet-core'));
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
  assert.ok(
    spec.paths['/api/search'].get.parameters.some((p) => p.name === 'includeExternal'),
    'OpenAPI /api/search must expose includeExternal parameter'
  );

  // Unauthenticated access must fail with 401
  const unauth = await fetch(`${base}/api/stats`);
  assert.equal(unauth.status, 401);

  const headers = { Authorization: 'Bearer test-token-123', 'Content-Type': 'application/json' };
  const statsRes = await (await fetch(`${base}/api/stats`, { headers })).json();
  assert.ok(statsRes.stats.total >= 9378, 'Expected merged 300 flagship + 9,078 external catalog in remote stats');
  assert.equal(statsRes.lancetCore?.total, 300);
  assert.equal(statsRes.lancetCore?.bundledOffline, 49);
  assert.equal(statsRes.lancetCore?.flagshipPack, 251);
  assert.equal(statsRes.externalFallback, 9078);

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

  const searchRes = await (await fetch(`${base}/api/search?query=T-cell&limit=5`, { headers })).json();
  assert.equal(searchRes.searchScope, 'lancet-core');
  assert.equal(searchRes.externalFallbackCount, 9078);
  assert.ok(searchRes.returned >= 1 && /t[\s_-]*cell/i.test(searchRes.items[0].name));
  assert.ok(searchRes.items.every((i) => i.source === 'lancet-core'));

  const extHttpRes = await (await fetch(`${base}/api/search?query=macrophage&includeExternal=true&limit=25`, { headers })).json();
  assert.equal(extHttpRes.searchScope, 'all');
  assert.ok(extHttpRes.items.some((i) => i.source !== 'lancet-core'));

  const tplList = await (await fetch(`${base}/api/templates`, { headers })).json();
  assert.equal(tplList.templates.length, 5);
  const tplOne = await (await fetch(`${base}/api/templates/intracellular-signaling`, { headers })).json();
  assert.ok(tplOne.code.includes('L.geneTrack'));
  const tplOpen = await (await fetch(`${base}/api/templates/open-canvas-mechanism`, { headers })).json();
  assert.ok(tplOpen.code.includes('L.openCanvas'));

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

  // Strict 3-way template ID enum parity: TEMPLATES === MCP tools/list === OpenAPI /openapi.json
  const expectedTplIds = TEMPLATES.map((t) => t.id);
  const mcpGetTpl = mcpList.result.tools.find((t) => t.name === 'bio_get_template');
  const mcpTplIds = mcpGetTpl?.inputSchema?.properties?.id?.enum || [];
  const openApiTplIds = spec.paths?.['/api/templates/{id}']?.get?.parameters?.[0]?.schema?.enum || [];
  assert.deepEqual(mcpTplIds, expectedTplIds, 'MCP bio_get_template enum must match TEMPLATES');
  assert.deepEqual(openApiTplIds, expectedTplIds, 'OpenAPI /api/templates/{id} enum must match TEMPLATES');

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

// 7b. Pure Node/DOM Engine Geometry, Curve, Lumen, Bilayer, Non-Hex & Multi-SVG ID Regression Tests
{
  class MockSvgElement {
    constructor(tag) {
      this.tagName = tag;
      this.attrs = new Map();
      this.children = [];
      this.parentNode = null;
      this.textContent = '';
    }
    get firstChild() {
      return this.children[0] || null;
    }
    get ownerSVGElement() {
      let cur = this.parentNode;
      while (cur) {
        if (cur.tagName === 'svg') return cur;
        cur = cur.parentNode;
      }
      return null;
    }
    setAttribute(k, v) {
      this.attrs.set(k, String(v));
    }
    getAttribute(k) {
      return this.attrs.has(k) ? this.attrs.get(k) : null;
    }
    appendChild(child) {
      child.parentNode = this;
      this.children.push(child);
      return child;
    }
    insertBefore(child, ref) {
      child.parentNode = this;
      const idx = ref ? this.children.indexOf(ref) : -1;
      if (idx >= 0) this.children.splice(idx, 0, child);
      else this.children.push(child);
      return child;
    }
    _matches(sel) {
      const attrM = /^\[([^=\]]+)(?:="([^"]*)")?\]$/.exec(sel);
      if (attrM) {
        const val = this.getAttribute(attrM[1]);
        return attrM[2] !== undefined ? val === attrM[2] : val !== null;
      }
      return this.tagName === sel;
    }
    querySelectorAll(sel) {
      const out = [];
      const visit = (node) => {
        for (const ch of node.children) {
          if (ch._matches(sel)) out.push(ch);
          visit(ch);
        }
      };
      visit(this);
      return out;
    }
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    }
    getBBox() {
      const x = Number(this.getAttribute('x') || 0);
      const y = Number(this.getAttribute('y') || 0);
      const sz = Number(this.getAttribute('font-size') || 7);
      const w = Math.max(10, (this.textContent || 'X').length * sz * 0.55);
      return { x, y: y - sz * 0.8, width: w, height: sz * 1.1 };
    }
  }

  const prevDoc = globalThis.document;
  const hostEl = new MockSvgElement('div');
  globalThis.document = {
    createElementNS: (_ns, tag) => new MockSvgElement(tag),
    querySelector: () => hostEl.querySelector('svg'),
  };
  try {
    const SE = await import('../src/standalone-engine.js');
    const BAK = await import('../src/bio-art-kit.js');
    const fig1 = SE.createFigure(hostEl, { widthMM: 100, heightMM: 100 });
    const gTest = SE.group(fig1.root);

    // P0-4 (1): Degenerate inputs (< 2 pts or arc length < 1e-3) -> empty <g>
    assert.equal(SE.curveArrow(gTest, []).children.length, 0, 'curveArrow([]) must return empty <g>');
    assert.equal(SE.curveArrow(gTest, [[0, 0]]).children.length, 0, 'curveArrow([[0,0]]) must return empty <g>');
    assert.equal(SE.curveArrow(gTest, [[0, 0], [0, 0]]).children.length, 0, 'curveArrow([[0,0],[0,0]]) must return empty <g>');

    // P0-4 (2): Ultra-short segment [[0,0],[1,0]], width: 2 -> scaled head inside [0,1], no shaft poking past tip
    const shortG = SE.curveArrow(gTest, [[0, 0], [1, 0]], { width: 2 });
    const shortPaths = shortG.querySelectorAll('path');
    assert.ok(shortPaths.length >= 1, 'Ultra-short curveArrow must still draw scaled arrowhead');
    const shortHead = shortPaths[shortPaths.length - 1];
    const shortNums = shortHead.getAttribute('d').match(/-?\d+(?:\.\d+)?/g).map(Number);
    const shortXs = shortNums.filter((_, idx) => idx % 2 === 0);
    assert.ok(Math.min(...shortXs) >= -0.05 && Math.max(...shortXs) <= 1.05, `Ultra-short arrowhead x bounds must stay within [0,1], got [${Math.min(...shortXs)}, ${Math.max(...shortXs)}]`);
    assert.equal(shortPaths.length, 1, 'Ultra-short arrow with capR >= len must omit shaft so round cap never pokes past tip');

    // P0-4 (3): Steep switchback [[0,0],[30,0],[29,0]] -> arrowhead must point LEFT (wings at x > 29) & cutPt >= 29
    const revG = SE.curveArrow(gTest, [[0, 0], [30, 0], [29, 0]]);
    const revPaths = revG.querySelectorAll('path');
    assert.equal(revPaths.length, 2, 'Steep switchback should have shaft + arrowhead');
    const revHeadNums = revPaths[1].getAttribute('d').match(/-?\d+(?:\.\d+)?/g).map(Number);
    // M tipX,tipY L w1x,w1y Q cx,cy w2x,w2y Z -> tipX === 29, wing x > 29 means pointing LEFT
    assert.ok(Math.abs(revHeadNums[0] - 29) < 0.05, `Switchback tipX expected 29, got ${revHeadNums[0]}`);
    assert.ok(revHeadNums[2] > 29.5 && revHeadNums[6] > 29.5, `Switchback arrowhead wings must be > 29 (pointing LEFT), got ${revHeadNums[2]}, ${revHeadNums[6]}`);
    const revShaftNums = revPaths[0].getAttribute('d').match(/-?\d+(?:\.\d+)?/g).map(Number);
    const revCutX = revShaftNums[revShaftNums.length - 2];
    assert.ok(revCutX >= 29.0, `Switchback shaft cutX must not cross turning point (<29), got ${revCutX}`);

    // P0-4 (4): Coincident control points [[0,0],[0,20],[20,20],[20,20]], end:'bar', barOffset:0 -> horizontal tangent (vertical T-bar at x=20)
    const coinG = SE.curveArrow(gTest, [[0, 0], [0, 20], [20, 20], [20, 20]], { end: 'bar', barOffset: 0 });
    const coinBar = coinG.querySelector('line');
    assert.ok(coinBar, 'Coincident control points with end:bar must draw T-bar line');
    assert.ok(Math.abs(Number(coinBar.getAttribute('x1')) - 20) < 0.05, `Coincident T-bar x1 must be 20 (vertical bar for horizontal tangent), got ${coinBar.getAttribute('x1')}`);
    assert.ok(Math.abs(Number(coinBar.getAttribute('x2')) - 20) < 0.05, `Coincident T-bar x2 must be 20, got ${coinBar.getAttribute('x2')}`);

    // P0-4 (5): Negative barOffset: -2 must clamp >= 0 (never overshoot endpoint)
    const negBarG = SE.curveArrow(gTest, [[0, 0], [20, 0]], { end: 'bar', barOffset: -2 });
    const negBar = negBarG.querySelector('line');
    assert.ok(Number(negBar.getAttribute('x1')) <= 20.01, `Negative barOffset must not overshoot x=20, got ${negBar.getAttribute('x1')}`);

    // P0-4 (6): Dashed arrow/bar [[0,0],[11,0]], end:'bar', dash:[5,5] -> shaft ends strictly inside ON dash [0,5]
    const dashG = SE.curveArrow(gTest, [[0, 0], [11, 0]], { end: 'bar', dash: [5, 5] });
    const dashShaft = dashG.querySelector('path');
    const dashOff = Number(dashShaft.getAttribute('stroke-dashoffset') || 0);
    const shaftEndX = Number(dashShaft.getAttribute('d').match(/L(-?\d+(?:\.\d+)?),/)[1]);
    const phaseAtEnd = ((shaftEndX + dashOff) % 10 + 10) % 10;
    assert.ok(phaseAtEnd > 0.2 && phaseAtEnd <= 5.01, `Dashed bar shaft end must land inside ON dash [0,5], got phase=${phaseAtEnd} (len=${shaftEndX}, off=${dashOff})`);

    // P0-4 (7): Halo layer ordering -> all halos rendered before all foreground shapes
    const haloG = SE.curveArrow(gTest, [[0, 0], [40, 0]], { halo: true, color: '#123456' });
    const haloKids = haloG.children;
    assert.equal(haloKids.length, 4, 'Halo arrow should have 2 halo + 2 foreground paths');
    assert.equal(haloKids[0].getAttribute('stroke'), '#FFFFFF', 'Child 0 must be shaft halo');
    assert.equal(haloKids[1].getAttribute('stroke'), '#FFFFFF', 'Child 1 must be head halo');
    assert.equal(haloKids[2].getAttribute('stroke'), '#123456', 'Child 2 must be foreground shaft');
    assert.equal(haloKids[3].getAttribute('fill'), '#123456', 'Child 3 must be foreground head');

    // P0-3: Unified sampleCurve & peptideStream curve match (< 0.5 pt error on quadratic Bezier y=50)
    const ps = BAK.peptideStream(gTest, [[0, 0], [50, 100], [100, 0]], { count: 3, jitter: 0, arrow: false, r: 2 });
    const particleGroups = ps.node.children;
    assert.equal(particleGroups.length, 3, 'peptideStream(count:3, arrow:false) must draw 3 particle groups');
    const midCircle = particleGroups[1].querySelector('circle');
    const midX = Number(midCircle.getAttribute('cx'));
    const midY = Number(midCircle.getAttribute('cy'));
    assert.ok(Math.abs(midX - 50) < 0.5 && Math.abs(midY - 50) < 0.5, `Middle peptideStream particle must lie on quad Bezier (50,50) within 0.5pt, got (${midX}, ${midY})`);
    assert.ok(ps.bbox.y + ps.bbox.h > 51.5 && ps.bbox.y + ps.bbox.h < 55, `peptideStream bbox must include visible particle radius on Bezier apex (~52), got ${JSON.stringify(ps.bbox)}`);
    const psArrow = BAK.peptideStream(gTest, [[0, 0], [50, 100], [100, 0]], { count: 3, jitter: 0, arrow: true, r: 2, head: 5 });
    assert.ok(psArrow.bbox.x + psArrow.bbox.w > 100.1 && psArrow.bbox.y + psArrow.bbox.h > 51.5, `peptideStream(arrow:true) bbox must include arrowhead & particle extents, got ${JSON.stringify(psArrow.bbox)}`);
    // Degenerate peptideStream guard
    const psEmpty = BAK.peptideStream(gTest, []);
    assert.equal(psEmpty.node.children.length, 0);
    assert.equal(psEmpty.bbox.w, 0);

    // P1-3: zoomCircle exact external common tangents
    const zc = SE.zoomCircle(gTest, [0, 0, 10], [100, 0], 50);
    const zLines = zc.node.querySelectorAll('line');
    assert.equal(zLines.length, 2, 'zoomCircle must draw 2 external tangent lines');
    for (const ln of zLines) {
      const x1 = Number(ln.getAttribute('x1')), y1 = Number(ln.getAttribute('y1'));
      const x2 = Number(ln.getAttribute('x2')), y2 = Number(ln.getAttribute('y2'));
      // External tangent touches circle 1 (0,0,10) at (-4, +/-9.165) and circle 2 (100,0,50) at (80, +/-45.825)
      assert.ok(Math.abs(x1 - (-4)) < 0.15, `External tangent x1 expected -4, got ${x1}`);
      assert.ok(Math.abs(x2 - 80) < 0.15, `External tangent x2 expected 80, got ${x2}`);
      const dot = (x2 - x1) * x1 + (y2 - y1) * y1;
      assert.ok(Math.abs(dot) < 1.5, `External tangent must be perpendicular to radius at C1, dot=${dot}`);
    }

    // P1-4: channel even-stave clear lumen (n=6, w=16.5 -> net lumen >= 4.4 pt)
    const ch = SE.channel(gTest, 50, 50, { n: 6, w: 16.5, h: 17.5 });
    const staves = ch.node.querySelectorAll('[data-part="channel-stave"]');
    assert.equal(staves.length, 6, 'channel(n=6) must draw 6 staves');
    const leftInnerRight = Math.max(...staves.map((s) => Number(s.getAttribute('x')) + Number(s.getAttribute('width'))).filter((x) => x <= 50.01));
    const rightInnerLeft = Math.min(...staves.map((s) => Number(s.getAttribute('x'))).filter((x) => x >= 49.99));
    const netLumen = rightInnerLeft - leftInnerRight;
    assert.ok(netLumen >= 4.4 - 0.05, `channel(n=6, w=16.5) net lumen must be >= 4.4 pt, got ${netLumen.toFixed(2)}`);

    // P1-5: bilayer closed loop pointAt(1) ≈ pointAt(0) & degenerate normal [0, -1]
    const closedBilayer = SE.bilayer(gTest, [[0, 0], [40, 0], [40, 40], [0, 40]], { closed: true });
    const b0 = closedBilayer.pointAt(0);
    const b1 = closedBilayer.pointAt(1);
    assert.ok(Math.hypot(b1.x - b0.x, b1.y - b0.y) < 0.05, `Closed bilayer pointAt(1) must match pointAt(0), got dist=${Math.hypot(b1.x - b0.x, b1.y - b0.y)}`);
    const degenBilayer = SE.bilayer(gTest, [[10, 10], [10, 10], [10, 10]]);
    assert.deepEqual(degenBilayer.normalAt(0.5), [0, -1], 'Degenerate bilayer normalAt must return unit normal [0, -1]');

    // P1-2: Non-hex color guard
    for (const nonHex of ['none', 'transparent', 'rgb(12, 34, 56)']) {
      const bdg = SE.badge(gTest, 50, 50, 'T', { fill: nonHex, shadow: false });
      const bgRect = bdg.node.querySelector('rect');
      assert.equal(bgRect.getAttribute('fill'), nonHex, `Non-hex fill "${nonHex}" must pass through unchanged`);
    }

    // P1-1: Multi-SVG unique ID namespace -> 0 ID collisions across 2 independent SVGs
    const host2 = new MockSvgElement('div');
    const figA = SE.createFigure(host2, { widthMM: 100, heightMM: 100 });
    const figB = SE.createFigure(host2, { widthMM: 100, heightMM: 100 });
    for (const fig of [figA, figB]) {
      SE.badge(fig.root, 30, 30, 'A', { fill: '#E2EEF4' });
      SE.zoomCircle(fig.root, [10, 10, 5], [50, 50], 18);
      SE.channel(fig.root, 60, 60, { n: 5 });
      BAK.organicCell(fig.root, 40, 40, 15, 15, { material: 'tumor' });
      BAK.boneTrabecula(fig.root, [[10, 10], [10, 50]], { side: 'left' });
    }
    const idsA = new Set(figA.svg.querySelectorAll('[id]').map((n) => n.getAttribute('id')).filter((id) => id !== 'figure-root'));
    const idsB = new Set(figB.svg.querySelectorAll('[id]').map((n) => n.getAttribute('id')).filter((id) => id !== 'figure-root'));
    const overlapIds = [...idsA].filter((id) => idsB.has(id));
    assert.equal(overlapIds.length, 0, `Two independent SVGs must have 0 shared gradient/clip IDs, got collisions: ${overlapIds.join(', ')}`);
  } finally {
    globalThis.document = prevDoc;
  }
}

// 8. End-to-end headless Chrome pure-vector rendering & PDF purity verification
let hasChrome = true;
try {
  findChrome();
} catch {
  hasChrome = false;
}

function hasCli(bin) {
  try {
    execFileSync(bin, ['-v'], { stdio: 'ignore' });
    return true;
  } catch (err) {
    // poppler tools exit 0 or 99 on -v; only ENOENT/EACCES mean unavailable
    return Boolean(err && err.code !== 'ENOENT' && err.code !== 'EACCES');
  }
}

if (hasChrome) {
  const renderTmp = mkdtempSync(join(tmpdir(), 'bvk-smoke-render-'));
  const hasPdfImages = hasCli('pdfimages');
  const hasPdfToText = hasCli('pdftotext');
  try {
    const targets = [
      {
        label: 'open-canvas-mechanism',
        figPath: join(PKG_ROOT, 'templates', 'open-canvas-mechanism.mjs'),
        expectText: 'Osteoblast lining',
        strictPurePdf: true,
      },
      {
        label: 'tme-immunotherapy-demo',
        figPath: join(PKG_ROOT, 'examples', 'tme-immunotherapy-demo.mjs'),
        expectText: 'Anti-PD-1 mAb',
        strictPurePdf: true,
      },
      {
        label: 'intracellular-signaling',
        figPath: join(PKG_ROOT, 'templates', 'intracellular-signaling.mjs'),
        expectText: 'GPCR (7-TM)',
        strictPurePdf: true,
      },
      {
        label: 'organ-to-microenvironment',
        figPath: join(PKG_ROOT, 'templates', 'organ-to-microenvironment.mjs'),
        expectText: 'Sinusoidal vessel',
        strictPurePdf: true,
      },
      {
        label: 'experimental-workflow',
        figPath: join(PKG_ROOT, 'templates', 'experimental-workflow.mjs'),
        expectText: 'Multi-Omics NGS',
        strictPurePdf: true,
      },
    ];
    for (const tgt of targets) {
      const outDir = join(renderTmp, tgt.label);
      const res = await renderFigure({ figPath: tgt.figPath, outDir, dpi: 150, standalone: true });
      assert.equal(res.qa.passed, true, `${tgt.label} qa.passed must be true: ${JSON.stringify(res.qa)}`);
      assert.equal(res.qa.vectorPassed, true, `${tgt.label} qa.vectorPassed must be true: ${JSON.stringify(res.qa.rasterHazards)}`);
      assert.equal(res.qa.embeddedRasters, 0, `${tgt.label} embeddedRasters must be 0`);
      assert.equal(res.qa.textBoxCollisions.length, 0, `${tgt.label} textBoxCollisions must be empty: ${JSON.stringify(res.qa.textBoxCollisions)}`);

      // Pure-Node cross-platform PDF verification (valid PDF + 0 raster XObjects for pure bio-art-kit scenes)
      const pdfBytes = readFileSync(res.outputs.pdf, 'latin1');
      assert.ok(pdfBytes.startsWith('%PDF-'), `${tgt.label} output must be a valid PDF`);
      if (tgt.strictPurePdf) {
        assert.ok(!/\/Subtype\s*\/Image\b/.test(pdfBytes), `${tgt.label} PDF must contain 0 /Subtype /Image raster objects`);
      }

      // When poppler CLI tools are installed (e.g. Linux/Docker), also verify via pdfimages & pdftotext
      if (hasPdfImages) {
        const imgList = execFileSync('pdfimages', ['-list', res.outputs.pdf], { encoding: 'utf8' });
        const dataLines = imgList
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter((l) => l && !l.startsWith('page') && !l.startsWith('---'));
        assert.equal(dataLines.length, 0, `${tgt.label} PDF must contain 0 embedded bitmaps, got:\n${imgList}`);
      }
      if (hasPdfToText) {
        const extracted = execFileSync('pdftotext', [res.outputs.pdf, '-'], { encoding: 'utf8' });
        assert.ok(extracted.includes(tgt.expectText), `${tgt.label} PDF must contain extractable live text "${tgt.expectText}"`);
        if (tgt.label === 'open-canvas-mechanism') {
          const cxMatches = extracted.match(/Cx43 gap junction/g) || [];
          assert.equal(cxMatches.length, 1, `open-canvas-mechanism PDF must extract "Cx43 gap junction" exactly once (no halo duplicate), got ${cxMatches.length}`);
        }
      }
    }
  } finally {
    rmSync(renderTmp, { recursive: true, force: true });
  }
}

console.log('ALL SMOKE, SEARCH, SVG, STDIO MCP, HTTP MCP, VECTOR PDF & SECURITY TESTS PASSED');
