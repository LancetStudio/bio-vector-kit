// Headless Chrome CDP driver + hybrid figure renderer.
// Combines open-source true-vector SVG assets (via /bio-kit/assets.js) with either
// the optional companion schematic-figure engine (158 KB bio.js + check.mjs)
// or the built-in standalone vector engine.
// Outputs: self-contained true-vector .svg, print-ready vector .pdf, 600 DPI .png, and thumbnail.

import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize, relative, resolve } from 'node:path';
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

const STANDALONE_PAGE = `<!doctype html><meta charset="utf-8">
<style>@page{margin:0}html,body{margin:0;padding:0;background:#fff}#host svg{display:block}</style>
<div id="host"></div>
<script type="module">
import * as L from '/bio-kit/standalone-engine.js';
const q = new URLSearchParams(location.search);
try {
  const mod = await import(q.get('fig') + '?v=' + q.get('v'));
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

export function startBridgeServer(projectRoot, foundationRoot) {
  const proj = resolve(projectRoot);
  const found = foundationRoot ? resolve(foundationRoot) : null;

  const srv = createServer(async (req, res) => {
    try {
      const urlObj = new URL(req.url, 'http://127.0.0.1');
      const pathname = decodeURIComponent(urlObj.pathname);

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
          const loaded = await loadAssetSvg(id);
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
        const prefix = urlObj.searchParams.get('prefix') || 'bvk';
        svg = scopeSvgIds(svg, prefix);
        res.writeHead(200, { 'content-type': MIME['.svg'], 'cache-control': 'no-store' });
        res.end(svg);
        return;
      }

      // 2. Foundation engine & fonts
      if (found && /^\/(engine|fonts)\//.test(pathname)) {
        const f = normalize(join(found, pathname));
        if (f.startsWith(found) && existsSync(f)) {
          res.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
          res.end(readFileSync(f));
          return;
        }
      }

      // 3. Project directory files
      const pf = normalize(join(proj, pathname));
      if (pf.startsWith(proj) && existsSync(pf)) {
        res.writeHead(200, { 'content-type': MIME[extname(pf)] || 'application/octet-stream', 'cache-control': 'no-store' });
        res.end(readFileSync(pf));
        return;
      }

      // 4. Fallback to foundation
      if (found) {
        const ff = normalize(join(found, pathname));
        if (ff.startsWith(found) && existsSync(ff)) {
          res.writeHead(200, { 'content-type': MIME[extname(ff)] || 'application/octet-stream', 'cache-control': 'no-store' });
          res.end(readFileSync(ff));
          return;
        }
      }

      res.writeHead(404);
      res.end('Not found');
    } catch (e) {
      res.writeHead(500);
      res.end(String(e));
    }
  });

  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ srv, port: srv.address().port })));
}

export async function launchHeadlessChrome() {
  const chrome = findChrome();
  const prof = mkdtempSync(join(tmpdir(), 'bvk-cdp-'));
  const chromeArgs = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${prof}`,
    '--no-first-run',
    '--disable-gpu',
    '--hide-scrollbars',
    '--font-render-hinting=none',
    '--no-proxy-server',
  ];
  if (process.env.BIO_VECTOR_CHROME_NO_SANDBOX === '1') {
    chromeArgs.push('--no-sandbox', '--disable-dev-shm-usage');
  }
  chromeArgs.push('about:blank');
  const proc = spawn(chrome, chromeArgs);
  const port = await new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error('Headless Chrome did not start within 20s')), 20000);
    proc.stderr.on('data', (b) => {
      const m = /ws:\/\/[^:]+:(\d+)\//.exec(String(b));
      if (m) { clearTimeout(t); res(m[1]); }
    });
    proc.on('exit', (code) => { clearTimeout(t); rej(new Error(`Chrome exited early (${code})`)); });
  });
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));

  let id = 0;
  const pend = new Map();
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  });
  const send = (method, params = {}) =>
    new Promise((r, j) => {
      const i = ++id;
      pend.set(i, (m) => (m.error ? j(new Error(`${method}: ${m.error.message}`)) : r(m.result)));
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text || 'Runtime evaluation error');
    return r.result.value;
  };
  const close = () => {
    try { ws.close(); } catch {}
    try { proc.stderr.destroy(); } catch {}
    try { proc.kill(); } catch {}
    setTimeout(() => { try { rmSync(prof, { recursive: true, force: true }); } catch {} }, 400);
  };
  await send('Page.enable');
  await send('Runtime.enable');
  return { send, evaluate, close };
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
}) {
  const absFig = resolve(figPath);
  if (!existsSync(absFig)) throw new Error(`Figure script not found: ${absFig}`);
  const projRoot = dirname(absFig);
  const relFig = relative(projRoot, absFig).replace(/\\/g, '/');
  const out = resolve(outDir || join(projRoot, 'out'));
  mkdirSync(out, { recursive: true });

  const foundation = standalone ? null : findSchematicFoundation();
  // Always boot /bio-kit/page.html so built-in L.* BioRender primitives (bilayer, panelCard,
  // geneTrack, channel, ptmTag, badge, curveArrow, zoomCircle, etc.) work consistently everywhere,
  // while still serving /engine/* and /fonts/* from companion schematic-figure when present.
  const pageRoute = '/bio-kit/page.html';

  const { srv, port } = await startBridgeServer(projRoot, foundation);
  const cdp = await launchHeadlessChrome();

  try {
    const loadAtDpi = async (targetDpi) => {
      const scale = targetDpi / 96;
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 1000,
        height: 700,
        deviceScaleFactor: scale,
        mobile: false,
      });
      const url = `http://127.0.0.1:${port}${pageRoute}?fig=/${encodeURIComponent(relFig).replace(/%2F/g, '/')}&v=${Date.now()}`;
      await cdp.send('Page.navigate', { url });
      for (let k = 0; k < 1600; k++) {
        if (await cdp.evaluate('window.__done === true')) break;
        await new Promise((r) => setTimeout(r, 50));
      }
      const error = await cdp.evaluate('window.__error || null');
      if (error) throw new Error(error);
      const manifest = await cdp.evaluate('window.__manifest');
      const wpx = Math.ceil((manifest.widthMM * 96) / 25.4);
      const hpx = Math.ceil((manifest.heightMM * 96) / 25.4);
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: wpx,
        height: hpx,
        deviceScaleFactor: scale,
        mobile: false,
      });
      if (transparent) {
        await cdp.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
        await cdp.evaluate(`(() => {
          document.head.insertAdjacentHTML('beforeend', '<style>html,body{background:transparent!important}</style>');
          for (const r of document.querySelectorAll('#host svg rect[data-role="background"]')) r.remove();
        })()`);
      }
      return manifest;
    };

    const manifest = await loadAtDpi(dpi);
    const name = manifest.name || 'figure';
    const pngPath = join(out, `${name}.png`);
    const shot = await cdp.send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      fromSurface: true,
    });
    writeFileSync(pngPath, Buffer.from(shot.data, 'base64'));

    const outputs = { png: pngPath };
    let svgPath = null;
    if (!noSvg) {
      const svgText = await cdp.evaluate(`(async () => {
        const s = document.querySelector('#host svg').cloneNode(true);
        for (const im of s.querySelectorAll('image')) {
          const h = im.getAttribute('href');
          if (!h || h.startsWith('data:')) continue;
          const b = await (await fetch(new URL(h, location.href))).blob();
          im.setAttribute('href', await new Promise((r) => {
            const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b);
          }));
        }
        return '<?xml version="1.0" encoding="UTF-8"?>\\n' + new XMLSerializer().serializeToString(s);
      })()`);
      svgPath = join(out, `${name}.svg`);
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
      });
      pdfPath = join(out, `${name}.pdf`);
      writeFileSync(pdfPath, Buffer.from(pdfRes.data, 'base64'));
      outputs.pdf = pdfPath;
    }

    // Collect asset attribution list and run quick overlap/typography QA
    const usedAssetIds = await cdp.evaluate(
      `[...new Set([...document.querySelectorAll('[data-bio-asset]')].map(e => e.getAttribute('data-bio-asset')))]`
    );
    const attributions = [...new Set(usedAssetIds.map((id) => getAssetById(id)?.attribution).filter(Boolean))];
    const citationSuggestion = attributions.length > 0
      ? `Schematic figures were created using bio-vector-kit (https://github.com/LancetStudio/bio-vector-kit; doi:10.5281/zenodo.25887985) incorporating open-access vector assets from ${attributions.join('; ')}.`
      : 'Schematic figures were created using bio-vector-kit (https://github.com/LancetStudio/bio-vector-kit; doi:10.5281/zenodo.25887985).';

    const qa = await cdp.evaluate(`(() => {
      const svg = document.querySelector('#host svg');
      const vb = svg.viewBox.baseVal;
      const texts = [...svg.querySelectorAll('text')].map((t) => {
        const b = t.getBoundingClientRect();
        const r = svg.getBoundingClientRect();
        const sx = vb.width / (r.width || 1), sy = vb.height / (r.height || 1);
        return {
          text: (t.textContent || '').trim(),
          size: parseFloat(t.getAttribute('font-size') || '0'),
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
      const tiny = texts.filter((t) => t.size > 0 && t.size < 4.8).map((t) => ({ text: t.text.slice(0, 30), size: t.size }));
      return { textCount: texts.length, overlaps, clipped, tiny, passed: overlaps.length === 0 && clipped.length === 0 };
    })()`);

    // Thumbnail render for quick visual check
    const thumbDpi = Math.max(72, Math.round(thumbWidth / (manifest.widthMM / 25.4)));
    await loadAtDpi(thumbDpi);
    const thumbShot = await cdp.send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      fromSurface: true,
    });
    const thumbPath = join(out, `${name}-thumb.png`);
    writeFileSync(thumbPath, Buffer.from(thumbShot.data, 'base64'));
    outputs.thumb = thumbPath;

    const manifestPath = join(out, 'manifest.json');
    const fullManifest = { ...manifest, usedAssets: usedAssetIds, attributions, citationSuggestion, qa, engine: foundation ? 'schematic-figure+bio-kit' : 'standalone+bio-kit' };
    writeFileSync(manifestPath, JSON.stringify(fullManifest, null, 2), 'utf8');
    outputs.manifest = manifestPath;

    return {
      name,
      widthMM: manifest.widthMM,
      heightMM: manifest.heightMM,
      dpi,
      engine: fullManifest.engine,
      usedAssets: usedAssetIds,
      attributions,
      citationSuggestion,
      qa,
      outputs,
    };
  } finally {
    cdp.close();
    srv.close();
  }
}
