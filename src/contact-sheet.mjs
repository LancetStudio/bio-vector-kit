// Visual contact-sheet generator: renders a grid of candidate SVG assets into a single PNG
// with index numbers, IDs, sources, and aspect ratios (optionally previewing palette harmonization)
// so AI agents can visually inspect and choose the cleanest, best-matching vector illustrations.

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { loadAssetSvg } from './asset-loader.mjs';
import { getAssetById } from './catalog.mjs';
import { scopeSvgIds } from './svg-normalize.mjs';
import { recolorSvg } from './svg-recolor.mjs';
import { launchHeadlessChrome, withRenderSlot } from './render-bridge.mjs';

function escapeHtml(s) {
  return String(s || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export async function renderContactSheet({
  assetIds,
  outPath,
  palette = null,
  tint = null,
  columns = 4,
  cellSize = 220,
}) {
  return await withRenderSlot(async () => {
    const requested = Array.isArray(assetIds) ? assetIds.slice(0, 24) : [];
    const safeColumns = Math.min(6, Math.max(1, Math.round(Number(columns) || 4)));
    const safeCellSize = Math.min(400, Math.max(120, Math.round(Number(cellSize) || 220)));

    const records = [];
    const failed = [];
    for (const rawId of requested) {
      const id = String(rawId || '').trim();
      const rec = id ? getAssetById(id) : null;
      if (rec) records.push(rec);
      else failed.push({ id: id || '(empty)', error: 'Asset ID not found in catalog' });
    }
    if (records.length === 0) {
      throw Object.assign(new Error('No valid asset IDs found in catalog for contact sheet preview.'), { status: 400 });
    }

    const validLoaded = [];
    // Fetch with polite concurrency (4) to avoid upstream CDN 429 throttling
    const queue = records.map((rec, idx) => ({ rec, idx }));
    const results = new Array(records.length);
    let cursor = 0;
    await Promise.all(
      Array.from({ length: Math.min(4, queue.length) }, async () => {
        while (cursor < queue.length) {
          const { rec, idx } = queue[cursor++];
          try {
            const { svg: raw, record: updatedRec } = await loadAssetSvg(rec.id, { catalogOnly: true });
            results[idx] = { ok: true, rec: updatedRec || rec, raw };
          } catch (e) {
            results[idx] = { ok: false, rec, error: e.message };
          }
        }
      })
    );
    for (const r of results) {
      if (r?.ok) validLoaded.push(r);
      else if (r) failed.push({ id: r.rec.id, error: r.error });
    }
    if (validLoaded.length === 0) {
      throw new Error(`Failed to load any candidate SVG assets: ${failed.map((f) => `${f.id}: ${f.error}`).join('; ')}`);
    }

    const cols = Math.min(safeColumns, validLoaded.length);
    const rows = Math.ceil(validLoaded.length / cols);
    const pad = 16;
    const labelH = 54;
    const cardW = safeCellSize;
    const cardH = safeCellSize + labelH;
    const width = pad + cols * (cardW + pad);
    const height = pad + 34 + rows * (cardH + pad);

    const cardsHtml = validLoaded.map(({ rec, raw }, idx) => {
      let svg = raw;
      const isLancetCore = Boolean(rec?.bundledCore || rec?.source === 'lancet-core');
      const preserveNativeBiorender = isLancetCore && palette === 'biorender' && !tint;
      if ((palette || tint) && !preserveNativeBiorender) {
        svg = recolorSvg(svg, { palette, tint });
      }
      const pref = `cs${idx}`;
      svg = scopeSvgIds(svg, pref);
      svg = svg.replace(/<svg\b([^>]*)>/i, (_m, attrs) => {
        const cleaned = attrs
          .replace(/\b(width|height)\s*=\s*["'][^"']*["']/gi, '')
          .trim();
        return `<svg ${cleaned} width="100%" height="100%" preserveAspectRatio="xMidYMid meet">`;
      });

      return `
      <div class="card">
        <div class="badge">#${idx + 1} · ${escapeHtml(rec.source)}</div>
        <div class="stage" id="${pref}_root">${svg}</div>
        <div class="meta">
          <div class="name">${escapeHtml(rec.name)}</div>
          <div class="id">${escapeHtml(rec.id)}</div>
        </div>
      </div>`;
    }).join('\n');

    const html = `<!doctype html>
<html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: ${pad}px; background: #F1F5F9; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif; color: #0F172A; }
  .header { font-size: 14px; font-weight: 700; margin-bottom: 12px; color: #334155; display: flex; justify-content: space-between; }
  .grid { display: grid; grid-template-columns: repeat(${cols}, ${cardW}px); gap: ${pad}px; }
  .card { background: #FFFFFF; border: 1px solid #CBD5E1; border-radius: 10px; overflow: hidden; position: relative; display: flex; flex-direction: column; height: ${cardH}px; }
  .badge { position: absolute; top: 6px; left: 6px; background: rgba(15,23,42,0.82); color: #fff; font-size: 10px; font-weight: 600; padding: 2px 6px; border-radius: 4px; z-index: 2; }
  .stage { width: 100%; height: ${safeCellSize}px; padding: 22px 14px 10px; display: flex; align-items: center; justify-content: center; background-image: radial-gradient(#E2E8F0 0.8px, transparent 0.8px); background-size: 10px 10px; }
  .meta { height: ${labelH}px; padding: 6px 8px; border-top: 1px solid #E2E8F0; background: #F8FAFC; }
  .name { font-size: 11px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #0F172A; }
  .id { font-size: 9.5px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; color: #475569; word-break: break-all; line-height: 1.25; margin-top: 2px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
</style></head>
<body>
  <div class="header">
    <span>bio-vector-kit · Asset Visual Contact Sheet (${validLoaded.length} items)</span>
    <span>Palette: ${escapeHtml(palette || (tint ? `tint ${tint}` : 'original'))}</span>
  </div>
  <div class="grid">${cardsHtml}</div>
</body></html>`;

    const targetOut = resolve(outPath || join(tmpdir(), `bvk-preview-${Date.now()}.png`));
    mkdirSync(dirname(targetOut), { recursive: true });

    const stageDir = mkdtempSync(join(tmpdir(), 'bvk-sheet-'));
    const htmlPath = join(stageDir, 'sheet.html');
    writeFileSync(htmlPath, html, 'utf8');

    const cdp = await launchHeadlessChrome({
      allowedFilePrefix: pathToFileURL(stageDir).href,
      timeoutMs: 45000,
    });
    try {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 2,
        mobile: false,
      });
      await cdp.send('Page.navigate', { url: pathToFileURL(htmlPath).href });
      for (let k = 0; k < 60; k++) {
        if (await cdp.evaluate('document.readyState === "complete"')) break;
        await new Promise((r) => setTimeout(r, 50));
      }
      await new Promise((r) => setTimeout(r, 250));
      const shot = await cdp.send('Page.captureScreenshot', {
        format: 'png',
        captureBeyondViewport: true,
        fromSurface: true,
      });
      writeFileSync(targetOut, Buffer.from(shot.data, 'base64'));
    } finally {
      await cdp.close();
      try { rmSync(stageDir, { recursive: true, force: true }); } catch {}
    }

    return {
      outPath: targetOut,
      count: validLoaded.length,
      failed,
      palette: palette || 'original',
      items: validLoaded.map(({ rec: r }, i) => ({
        index: i + 1,
        id: r.id,
        name: r.name,
        source: r.source,
        license: r.license,
        aspect: r.aspect,
        vectorStatus: r.vectorStatus || (r.hasRaster === true ? 'hybrid' : 'unverified'),
      })),
    };
  });
}
