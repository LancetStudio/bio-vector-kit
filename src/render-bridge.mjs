// Headless Chrome CDP driver + hybrid figure renderer.
// Combines open-source true-vector SVG assets (via /bio-kit/assets.js) with either
// the optional companion schematic-figure engine or the built-in standalone vector engine.
// Security & reliability: strict path containment, sanitized output filenames, CDP network
// isolation (blocks SSRF/external egress), global concurrency semaphore, hard task deadline,
// and deterministic single-pass thumbnail capture.

import { spawn } from 'node:child_process';
import { createServer, get as httpGet } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize, relative, resolve, sep } from 'node:path';
import { findChrome, findSchematicFoundation, getThemesPath, PKG_ROOT } from './paths.mjs';
import { getAssetById } from './catalog.mjs';
import { loadAssetSvg } from './asset-loader.mjs';
import { scopeSvgIds } from './svg-normalize.mjs';
import { recolorSvg } from './svg-recolor.mjs';

const MIME = {
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.otf': 'font/otf',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
};

const MAX_CONCURRENT_RENDERS = Math.max(1, Number(process.env.BIO_VECTOR_MAX_CONCURRENT_RENDERS || 2));
const MAX_QUEUED_RENDERS = Math.max(1, Number(process.env.BIO_VECTOR_MAX_QUEUED_RENDERS || 8));
let activeRenders = 0;
const renderWaiters = [];

export async function withRenderSlot(fn) {
  if (activeRenders >= MAX_CONCURRENT_RENDERS) {
    if (renderWaiters.length >= MAX_QUEUED_RENDERS) {
      throw Object.assign(new Error('Render server busy: concurrency queue full. Please retry shortly.'), { status: 429 });
    }
    await new Promise((resolveSlot) => renderWaiters.push(resolveSlot));
  }
  activeRenders++;
  try {
    return await fn();
  } finally {
    activeRenders--;
    const next = renderWaiters.shift();
    if (next) next();
  }
}

export function isWithinDir(candidate, rootDir) {
  const absCand = resolve(candidate);
  const absRoot = resolve(rootDir);
  if (absCand === absRoot) return true;
  const prefix = absRoot.endsWith(sep) ? absRoot : absRoot + sep;
  return absCand.startsWith(prefix);
}

export function sanitizeOutputName(rawName) {
  const cleaned = String(rawName || '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^[._-]+/, '')
    .replace(/[._-]+$/, '')
    .slice(0, 80);
  return cleaned || 'figure';
}

function isRegularFile(p) {
  try {
    return existsSync(p) && statSync(p).isFile();
  } catch {
    return false;
  }
}

// Direct loopback HTTP GET bypassing any Node HTTP_PROXY/HTTPS_PROXY configuration
function loopbackGetJson(port, path) {
  return new Promise((resolveJson, rejectJson) => {
    const req = httpGet({ hostname: '127.0.0.1', port: Number(port), path, timeout: 8000 }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        try {
          resolveJson(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        } catch (e) {
          rejectJson(e);
        }
      });
    });
    req.on('error', rejectJson);
    req.on('timeout', () => {
      req.destroy(new Error('Loopback CDP HTTP request timed out'));
    });
  });
}

const STANDALONE_PAGE = `<!doctype html><meta charset="utf-8">
<style>@page{margin:0}html,body{margin:0;padding:0;background:#fff}#host svg{display:block}</style>
<div id="host"></div>
<script type="module">
import * as L from '/bio-kit/standalone-engine.js';
const q = new URLSearchParams(location.search);
try {
  const figParam = q.get('fig') || '';
  if (!figParam.startsWith('/') || figParam.startsWith('//') || figParam.includes('://')) {
    throw new Error('Invalid figure module path');
  }
  const mod = await import(figParam + '?v=' + encodeURIComponent(q.get('v') || '0'));
  const spec = mod.figure ?? {};
  const F = L.createFigure(document.getElementById('host'), spec);
  window.__F = F;
  await mod.default(F, L);
  await document.fonts.ready;
  document.head.insertAdjacentHTML('beforeend', \`<style>@page{size:\${F.widthMM}mm \${F.heightMM}mm}</style>\`);
  window.__manifest = L.manifest(F);
} catch (e) { window.__error = String(e && e.stack || e); }
window.__done = true;
</script>`;

export function startBridgeServer(projectRoot, foundationRoot, { remote = false } = {}) {
  const proj = resolve(projectRoot);
  const found = foundationRoot ? resolve(foundationRoot) : null;

  const srv = createServer(async (req, res) => {
    try {
      const urlObj = new URL(req.url || '/', 'http://127.0.0.1');
      let pathname;
      try {
        pathname = decodeURIComponent(urlObj.pathname);
      } catch {
        res.writeHead(400);
        res.end('Malformed path');
        return;
      }

      // 1. /bio-kit/* endpoints
      if (pathname === '/bio-kit/assets.js') {
        res.writeHead(200, { 'content-type': MIME['.js'], 'cache-control': 'no-store' });
        res.end(readFileSync(join(PKG_ROOT, 'src', 'engine-assets.js')));
        return;
      }
      if (pathname === '/bio-kit/standalone-engine.js') {
        res.writeHead(200, { 'content-type': MIME['.js'], 'cache-control': 'no-store' });
        res.end(readFileSync(join(PKG_ROOT, 'src', 'standalone-engine.js')));
        return;
      }
      if (pathname === '/bio-kit/page.html') {
        res.writeHead(200, { 'content-type': MIME['.html'], 'cache-control': 'no-store' });
        res.end(STANDALONE_PAGE);
        return;
      }
      if (pathname === '/bio-kit/themes.json') {
        res.writeHead(200, { 'content-type': MIME['.json'], 'cache-control': 'no-store' });
        res.end(readFileSync(getThemesPath()));
        return;
      }
      if (pathname === '/bio-kit/svg') {
        const id = urlObj.searchParams.get('id');
        if (!id) { res.writeHead(400); res.end('Missing id'); return; }
        let svg;
        try {
          const loaded = await loadAssetSvg(id, { catalogOnly: remote });
          svg = loaded.svg;
        } catch (e) {
          res.writeHead(404);
          res.end(String(e.message || e));
          return;
        }
        const palette = urlObj.searchParams.get('palette');
        const tint = urlObj.searchParams.get('tint');
        const strength = urlObj.searchParams.has('strength') ? Number(urlObj.searchParams.get('strength')) : 0.65;
        const strokeColor = urlObj.searchParams.get('strokeColor');
        if (palette || tint || strokeColor) {
          svg = recolorSvg(svg, { palette, tint, strength, strokeColor });
        }
        const rawPrefix = urlObj.searchParams.get('prefix') || 'bvk';
        const prefix = rawPrefix.replace(/[^a-zA-Z0-9_-]/g, '') || 'bvk';
        svg = scopeSvgIds(svg, prefix);
        res.writeHead(200, { 'content-type': MIME['.svg'], 'cache-control': 'no-store' });
        res.end(svg);
        return;
      }

      // 2. Foundation engine & fonts (local mode only)
      if (!remote && found && /^\/(engine|fonts)\//.test(pathname)) {
        const f = normalize(join(found, pathname));
        if (isWithinDir(f, found) && isRegularFile(f)) {
          res.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
          res.end(readFileSync(f));
          return;
        }
      }

      // 3. Project directory files (in remote mode, only allow figure.mjs)
      if (remote) {
        if (pathname === '/figure.mjs') {
          const pf = join(proj, 'figure.mjs');
          if (isWithinDir(pf, proj) && isRegularFile(pf)) {
            res.writeHead(200, { 'content-type': MIME['.mjs'], 'cache-control': 'no-store' });
            res.end(readFileSync(pf));
            return;
          }
        }
      } else {
        const pf = normalize(join(proj, pathname));
        if (isWithinDir(pf, proj) && isRegularFile(pf)) {
          res.writeHead(200, { 'content-type': MIME[extname(pf)] || 'application/octet-stream', 'cache-control': 'no-store' });
          res.end(readFileSync(pf));
          return;
        }

        // 4. Fallback to foundation (local mode only)
        if (found) {
          const ff = normalize(join(found, pathname));
          if (isWithinDir(ff, found) && isRegularFile(ff)) {
            res.writeHead(200, { 'content-type': MIME[extname(ff)] || 'application/octet-stream', 'cache-control': 'no-store' });
            res.end(readFileSync(ff));
            return;
          }
        }
      }

      res.writeHead(404);
      res.end('Not found');
    } catch (e) {
      res.writeHead(500);
      res.end(String(e));
    }
  });

  return new Promise((r, j) => {
    srv.on('error', j);
    srv.listen(0, '127.0.0.1', () => r({ srv, port: srv.address().port }));
  });
}

export async function launchHeadlessChrome({
  allowedOrigin = null,
  allowedFilePrefix = null,
  timeoutMs = 60000,
} = {}) {
  const chrome = findChrome();
  const prof = mkdtempSync(join(tmpdir(), 'bvk-cdp-'));
  const chromeArgs = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${prof}`,
    '--no-first-run',
    '--disable-gpu',
    '--disable-background-networking',
    '--disable-extensions',
    '--disable-sync',
    '--hide-scrollbars',
    '--font-render-hinting=none',
    '--no-proxy-server',
  ];
  if (process.env.BIO_VECTOR_CHROME_NO_SANDBOX === '1') {
    chromeArgs.push('--no-sandbox', '--disable-dev-shm-usage');
  }
  chromeArgs.push('about:blank');

  let proc = null;
  let ws = null;
  let closed = false;
  const pend = new Map();

  const rejectAllPending = (err) => {
    for (const [, entry] of pend) {
      clearTimeout(entry.timer);
      entry.reject(err);
    }
    pend.clear();
  };

  const cleanupProfile = () => {
    try { rmSync(prof, { recursive: true, force: true }); } catch {}
  };

  const close = async () => {
    if (closed) return;
    closed = true;
    rejectAllPending(new Error('CDP session closed'));
    try { ws?.close(); } catch {}
    if (proc && proc.exitCode === null && !proc.killed) {
      await new Promise((done) => {
        let settled = false;
        const finish = () => { if (!settled) { settled = true; done(); } };
        const killTimer = setTimeout(() => {
          try { proc.kill('SIGKILL'); } catch {}
          setTimeout(finish, 200);
        }, 1200);
        proc.once('exit', () => { clearTimeout(killTimer); finish(); });
        try { proc.kill('SIGTERM'); } catch { clearTimeout(killTimer); finish(); }
      });
    }
    cleanupProfile();
  };

  try {
    proc = spawn(chrome, chromeArgs, { stdio: ['ignore', 'ignore', 'pipe'] });
    const port = await new Promise((res, rej) => {
      let stderrBuf = '';
      const t = setTimeout(() => rej(new Error('Headless Chrome did not start within 20s')), 20000);
      proc.on('error', (err) => {
        clearTimeout(t);
        rej(new Error(`Failed to launch Chromium (${chrome}): ${err.message}`));
      });
      proc.stderr.on('data', (b) => {
        stderrBuf += String(b);
        if (stderrBuf.length > 16384) stderrBuf = stderrBuf.slice(-8192);
        const m = /ws:\/\/[^:\s]+:(\d+)\//.exec(stderrBuf);
        if (m) { clearTimeout(t); res(m[1]); }
      });
      proc.on('exit', (code, signal) => {
        clearTimeout(t);
        rej(new Error(`Chrome exited early (code=${code}, signal=${signal || 'none'})`));
      });
    });

    const targets = await loopbackGetJson(port, '/json/list');
    const pageTarget = Array.isArray(targets) ? targets.find((t) => t.type === 'page') : null;
    if (!pageTarget?.webSocketDebuggerUrl) {
      throw new Error('No debuggable Chrome page target found');
    }

    ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('CDP WebSocket connection timed out')), 10000);
      ws.addEventListener('open', () => { clearTimeout(t); res(); }, { once: true });
      ws.addEventListener('error', () => { clearTimeout(t); rej(new Error('CDP WebSocket error')); }, { once: true });
    });

    let id = 0;
    const send = (method, params = {}, callTimeoutMs = Math.min(30000, timeoutMs)) =>
      new Promise((resolveCall, rejectCall) => {
        if (closed) { rejectCall(new Error('CDP session already closed')); return; }
        const i = ++id;
        const timer = setTimeout(() => {
          pend.delete(i);
          rejectCall(new Error(`CDP call timed out: ${method} (${callTimeoutMs}ms)`));
        }, callTimeoutMs);
        pend.set(i, {
          resolve: (m) => { clearTimeout(timer); resolveCall(m.result); },
          reject: (e) => { clearTimeout(timer); rejectCall(e); },
          timer,
        });
        try {
          ws.send(JSON.stringify({ id: i, method, params }));
        } catch (err) {
          clearTimeout(timer);
          pend.delete(i);
          rejectCall(err);
        }
      });

    const isAllowedUrl = (u) => {
      if (!u) return false;
      if (u === 'about:blank' || u.startsWith('data:') || u.startsWith('blob:')) return true;
      if (allowedOrigin && (u === allowedOrigin || u.startsWith(`${allowedOrigin}/`))) return true;
      if (allowedFilePrefix && u.startsWith(allowedFilePrefix)) return true;
      return false;
    };

    ws.addEventListener('message', (e) => {
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (m.id !== undefined && pend.has(m.id)) {
        const entry = pend.get(m.id);
        pend.delete(m.id);
        if (m.error) entry.reject(new Error(`${m.error.message || 'CDP error'}`));
        else entry.resolve(m);
        return;
      }
      if (m.method === 'Fetch.requestPaused' && m.params?.requestId) {
        const reqUrl = m.params.request?.url || '';
        const requestId = m.params.requestId;
        if (isAllowedUrl(reqUrl)) {
          send('Fetch.continueRequest', { requestId }, 5000).catch(() => {});
        } else {
          send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }, 5000).catch(() => {});
        }
      }
    });

    ws.addEventListener('close', () => {
      rejectAllPending(new Error('CDP WebSocket closed unexpectedly'));
    });

    const evaluate = async (expression, evalTimeoutMs = Math.min(25000, timeoutMs)) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, evalTimeoutMs);
      if (r.exceptionDetails) {
        const detail = r.exceptionDetails.exception?.description || r.exceptionDetails.text || 'Runtime evaluation error';
        throw new Error(detail);
      }
      return r.result?.value;
    };

    await send('Page.enable');
    await send('Runtime.enable');
    if (allowedOrigin || allowedFilePrefix) {
      await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
    }
    return { send, evaluate, close };
  } catch (err) {
    await close();
    throw err;
  }
}

/**
 * Render a JS/MJS figure script into vector SVG, print-ready PDF, high-DPI PNG, and thumbnail PNG.
 */
export async function renderFigure({
  figPath,
  outDir,
  dpi = 600,
  thumbWidth = 420,
  transparent = false,
  noPdf = false,
  noSvg = false,
  standalone = false,
  remote = false,
  fixedBaseName = null,
  timeoutMs = remote ? 45000 : 90000,
}) {
  return await withRenderSlot(async () => {
    const absFig = resolve(figPath);
    if (!isRegularFile(absFig)) throw new Error(`Figure script not found: ${absFig}`);
    const projRoot = dirname(absFig);
    const relFig = relative(projRoot, absFig).replace(/\\/g, '/');
    const out = resolve(outDir || join(projRoot, 'out'));
    mkdirSync(out, { recursive: true });

    const safeDpi = Number.isFinite(Number(dpi))
      ? Math.min(remote ? 600 : 1200, Math.max(72, Math.round(Number(dpi))))
      : (remote ? 300 : 600);

    const foundation = (standalone || remote) ? null : findSchematicFoundation();
    const pageRoute = '/bio-kit/page.html';
    const deadline = Date.now() + timeoutMs;
    const remainingMs = () => {
      const rem = deadline - Date.now();
      if (rem <= 0) throw Object.assign(new Error(`Figure render exceeded ${timeoutMs}ms hard timeout`), { status: 504 });
      return rem;
    };

    const { srv, port } = await startBridgeServer(projRoot, foundation, { remote });
    const bridgeOrigin = `http://127.0.0.1:${port}`;
    let cdp = null;

    try {
      cdp = await launchHeadlessChrome({ allowedOrigin: bridgeOrigin, timeoutMs });

      const scale = safeDpi / 96;
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 1000,
        height: 700,
        deviceScaleFactor: scale,
        mobile: false,
      }, remainingMs());

      const url = `${bridgeOrigin}${pageRoute}?fig=/${encodeURIComponent(relFig).replace(/%2F/g, '/')}&v=${Date.now()}`;
      await cdp.send('Page.navigate', { url }, remainingMs());

      while (true) {
        const rem = remainingMs();
        if (await cdp.evaluate('window.__done === true', Math.min(5000, rem))) break;
        await new Promise((r) => setTimeout(r, 50));
      }

      const error = await cdp.evaluate('window.__error || null', remainingMs());
      if (error) throw new Error(error);
      const manifest = await cdp.evaluate('window.__manifest', remainingMs());
      if (!manifest || !Number.isFinite(manifest.widthMM) || !Number.isFinite(manifest.heightMM) ||
          manifest.widthMM < 10 || manifest.heightMM < 10 || manifest.widthMM > 1200 || manifest.heightMM > 1200) {
        throw Object.assign(new Error('Invalid figure dimensions: widthMM and heightMM must be between 10 and 1200 mm.'), { status: 400 });
      }

      const wpx = Math.ceil((manifest.widthMM * 96) / 25.4);
      const hpx = Math.ceil((manifest.heightMM * 96) / 25.4);
      const totalPixels = wpx * scale * hpx * scale;
      const maxPixels = remote ? 80_000_000 : 160_000_000;
      if (totalPixels > maxPixels) {
        throw Object.assign(
          new Error(`Requested canvas exceeds pixel budget (${Math.round(totalPixels / 1e6)}M px > ${Math.round(maxPixels / 1e6)}M px). Reduce widthMM/heightMM or dpi.`),
          { status: 400 }
        );
      }

      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: wpx,
        height: hpx,
        deviceScaleFactor: scale,
        mobile: false,
      }, remainingMs());

      if (transparent) {
        await cdp.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } }, remainingMs());
        await cdp.evaluate(`(() => {
          document.head.insertAdjacentHTML('beforeend', '<style>html,body{background:transparent!important}</style>');
          for (const r of document.querySelectorAll('#host svg rect[data-role="background"]')) r.remove();
        })()`, remainingMs());
      }

      const displayName = String(manifest.name || 'figure').slice(0, 120);
      const fileBase = fixedBaseName ? sanitizeOutputName(fixedBaseName) : sanitizeOutputName(displayName);
      const pngPath = join(out, `${fileBase}.png`);
      const shot = await cdp.send('Page.captureScreenshot', {
        format: 'png',
        captureBeyondViewport: true,
        fromSurface: true,
      }, remainingMs());
      writeFileSync(pngPath, Buffer.from(shot.data, 'base64'));

      const outputs = { png: pngPath };
      let svgPath = null;
      if (!noSvg) {
        const svgText = await cdp.evaluate(`(async () => {
          const s = document.querySelector('#host svg').cloneNode(true);
          for (const im of s.querySelectorAll('image')) {
            const h = im.getAttribute('href') || im.getAttribute('xlink:href');
            if (!h || h.startsWith('data:')) continue;
            const resolved = new URL(h, location.href);
            if (resolved.origin !== location.origin) {
              im.remove();
              continue;
            }
            const b = await (await fetch(resolved)).blob();
            im.setAttribute('href', await new Promise((r) => {
              const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b);
            }));
          }
          return '<?xml version="1.0" encoding="UTF-8"?>\\n' + new XMLSerializer().serializeToString(s);
        })()`, remainingMs());
        svgPath = join(out, `${fileBase}.svg`);
        writeFileSync(svgPath, svgText, 'utf8');
        outputs.svg = svgPath;
      }

      let pdfPath = null;
      if (!noPdf) {
        const pdfRes = await cdp.send('Page.printToPDF', {
          paperWidth: manifest.widthMM / 25.4,
          paperHeight: manifest.heightMM / 25.4,
          marginTop: 0,
          marginBottom: 0,
          marginLeft: 0,
          marginRight: 0,
          printBackground: true,
          pageRanges: '1',
          preferCSSPageSize: true,
        }, remainingMs());
        pdfPath = join(out, `${fileBase}.pdf`);
        writeFileSync(pdfPath, Buffer.from(pdfRes.data, 'base64'));
        outputs.pdf = pdfPath;
      }

      // Collect per-asset attribution list and run accurate typography/overlap QA
      const usedAssetIds = await cdp.evaluate(
        `[...new Set([...document.querySelectorAll('[data-bio-asset]')].map(e => e.getAttribute('data-bio-asset')))]`,
        remainingMs()
      );
      const assetDetails = usedAssetIds.map((assetId) => {
        const rec = getAssetById(assetId);
        return rec
          ? { id: rec.id, source: rec.source, author: rec.author, license: rec.license, attribution: rec.attribution, url: rec.remoteUrl || null }
          : { id: assetId, source: 'local', author: null, license: 'unknown', attribution: null, url: null };
      });
      const attributions = [...new Set(assetDetails.map((d) => d.attribution).filter(Boolean))];
      const citationSuggestion = attributions.length > 0
        ? `Schematic figures were created using bio-vector-kit (https://github.com/LancetStudio/bio-vector-kit; doi:10.5281/zenodo.25887985) incorporating open-access vector assets from ${attributions.join('; ')}.`
        : 'Schematic figures were created using bio-vector-kit (https://github.com/LancetStudio/bio-vector-kit; doi:10.5281/zenodo.25887985).';

      const qa = await cdp.evaluate(`(() => {
        const svg = document.querySelector('#host svg');
        const vb = svg.viewBox.baseVal;
        const r = svg.getBoundingClientRect();
        const sx = vb.width / (r.width || 1), sy = vb.height / (r.height || 1);
        const texts = [...svg.querySelectorAll('text')].map((t) => {
          const b = t.getBoundingClientRect();
          const cs = getComputedStyle(t);
          const attrSize = parseFloat(t.getAttribute('font-size') || '0');
          const compPx = parseFloat(cs.fontSize || '0');
          const sizePt = attrSize > 0 ? attrSize : (compPx > 0 ? +(compPx * sy).toFixed(2) : 0);
          return {
            text: (t.textContent || '').trim(),
            size: sizePt,
            x: (b.left - r.left) * sx,
            y: (b.top - r.top) * sy,
            w: b.width * sx,
            h: b.height * sy,
          };
        }).filter((t) => t.text && t.w > 0 && t.h > 0);
        const overlaps = [];
        for (let i = 0; i < texts.length; i++) {
          for (let j = i + 1; j < texts.length; j++) {
            const a = texts[i], b = texts[j];
            const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
            const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
            if (ox > 1.5 && oy > 1.5) overlaps.push([a.text.slice(0, 30), b.text.slice(0, 30)]);
          }
        }
        const clipped = texts
          .filter((t) => t.x < -1 || t.y < -1 || t.x + t.w > vb.width + 1 || t.y + t.h > vb.height + 1)
          .map((t) => t.text.slice(0, 30));
        const tiny = texts.filter((t) => t.size > 0 && t.size < 4.95).map((t) => ({ text: t.text.slice(0, 30), size: t.size }));
        const embeddedRasters = svg.querySelectorAll('image').length;
        return {
          textCount: texts.length,
          overlaps,
          clipped,
          tiny,
          embeddedRasters,
          passed: overlaps.length === 0 && clipped.length === 0 && tiny.length === 0,
        };
      })()`, remainingMs());

      // Single-pass thumbnail capture on the SAME live DOM (no second ESM execution!)
      const thumbScale = Math.max(0.5, Math.min(2, thumbWidth / Math.max(1, wpx)));
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: wpx,
        height: hpx,
        deviceScaleFactor: thumbScale,
        mobile: false,
      }, remainingMs());
      const thumbShot = await cdp.send('Page.captureScreenshot', {
        format: 'png',
        captureBeyondViewport: true,
        fromSurface: true,
      }, remainingMs());
      const thumbPath = join(out, `${fileBase}-thumb.png`);
      writeFileSync(thumbPath, Buffer.from(thumbShot.data, 'base64'));
      outputs.thumb = thumbPath;

      const manifestPath = join(out, 'manifest.json');
      const fullManifest = {
        ...manifest,
        name: displayName,
        fileBase,
        usedAssets: usedAssetIds,
        assetDetails,
        attributions,
        citationSuggestion,
        qa,
        engine: foundation ? 'schematic-figure+bio-kit' : 'standalone+bio-kit',
      };
      writeFileSync(manifestPath, JSON.stringify(fullManifest, null, 2), 'utf8');
      outputs.manifest = manifestPath;

      return {
        name: displayName,
        fileBase,
        widthMM: manifest.widthMM,
        heightMM: manifest.heightMM,
        dpi: safeDpi,
        engine: fullManifest.engine,
        usedAssets: usedAssetIds,
        assetDetails,
        attributions,
        citationSuggestion,
        qa,
        outputs,
      };
    } finally {
      if (cdp) await cdp.close();
      await new Promise((r) => srv.close(() => r()));
    }
  });
}
