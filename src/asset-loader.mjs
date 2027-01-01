// Lazy on-demand SVG loader with transparent local caching.
// If an asset SVG already exists in local BIO_VECTOR_HOME/assets/, reads instantly from disk.
// Otherwise fetches the single SVG on demand from its official upstream `remoteUrl`,
// normalizes it (strips scripts/bloat, ensures clean viewBox), caches it locally, and returns it.
// This lets users clone bio-vector-kit and start drawing in 0 seconds with 0 upfront bulk download!

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { getAssetById } from './catalog.mjs';
import { getAssetsDir } from './paths.mjs';
import { normalizeSvg } from './svg-normalize.mjs';

const UA = 'bio-vector-kit/0.1 (https://github.com/LancetStudio/bio-vector-kit)';

export async function loadAssetSvg(assetId) {
  const assetsRoot = getAssetsDir();
  const rec = getAssetById(assetId);

  if (!rec) {
    // Allow direct relative SVG path fallback under local assetsRoot
    const cand = normalize(join(assetsRoot, assetId.endsWith('.svg') ? assetId : `${assetId}.svg`));
    if (cand.startsWith(assetsRoot) && existsSync(cand)) {
      return { svg: readFileSync(cand, 'utf8'), record: null, fromCache: true };
    }
    throw new Error(`Asset not found in catalog or local cache: "${assetId}"`);
  }

  const localPath = normalize(join(assetsRoot, rec.file));
  if (!localPath.startsWith(assetsRoot)) {
    throw new Error(`Invalid asset file path for "${assetId}"`);
  }

  if (existsSync(localPath)) {
    return { svg: readFileSync(localPath, 'utf8'), record: rec, fromCache: true };
  }

  if (!rec.remoteUrl) {
    throw new Error(
      `Asset "${assetId}" is not cached locally and has no remoteUrl. Run "biofig sync" to download it.`
    );
  }

  const candidateUrls = [];
  const baseUrl = rec.remoteUrl.replace(/\?utm_source=.*$/i, '');
  // Prefer fast global jsDelivr CDN for GitHub raw assets, with raw.githubusercontent.com fallback
  const ghRaw = baseUrl.match(/^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/);
  if (ghRaw) {
    candidateUrls.push(`https://cdn.jsdelivr.net/gh/${ghRaw[1]}/${ghRaw[2]}@${ghRaw[3]}/${ghRaw[4]}`);
    candidateUrls.push(baseUrl);
  } else {
    candidateUrls.push(baseUrl);
  }

  let rawSvg = null;
  let lastStatus = 0;
  let lastErr = null;
  for (const url of candidateUrls) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(url, {
          headers: { 'User-Agent': UA },
          signal: AbortSignal.timeout(15000),
        });
        lastStatus = res.status;
        if (res.status === 429 || res.status >= 500) {
          await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
          continue;
        }
        if (!res.ok) break;
        const txt = await res.text();
        if (/<(?:[a-zA-Z_][\w.-]*:)?svg\b/i.test(txt)) {
          rawSvg = txt;
          break;
        }
      } catch (e) {
        lastErr = e;
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    }
    if (rawSvg) break;
  }

  if (!rawSvg) {
    throw new Error(
      `Failed to fetch valid SVG for "${assetId}" (${lastErr ? lastErr.message : `HTTP ${lastStatus}`})`
    );
  }

  const norm = normalizeSvg(rawSvg);
  mkdirSync(dirname(localPath), { recursive: true });
  writeFileSync(localPath, norm.svg, 'utf8');
  return { svg: norm.svg, record: rec, fromCache: false };
}
