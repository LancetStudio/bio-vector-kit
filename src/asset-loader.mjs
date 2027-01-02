// Lazy on-demand SVG loader with transparent local caching, strict HTTPS host allowlist,
// atomic file writes, in-flight request deduplication, and real vector/aspect metadata backfill.

import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize, resolve, sep } from 'node:path';
import { getAssetById, updateCatalogAssetMeta } from './catalog.mjs';
import { getAssetsDir } from './paths.mjs';
import { normalizeSvg } from './svg-normalize.mjs';

const UA = 'bio-vector-kit/0.3 (https://github.com/LancetStudio/bio-vector-kit)';
const MAX_SVG_BYTES = 5 * 1024 * 1024; // 5 MB safety limit per SVG

const ALLOWED_UPSTREAM_HOSTS = new Set([
  'cdn.jsdelivr.net',
  'raw.githubusercontent.com',
  'download.reactome.org',
  'reactome.org',
  'dbarchive.biosciencedbc.jp',
  'upload.wikimedia.org',
  'commons.wikimedia.org',
  'bioart.niaid.nih.gov',
  'smart.servier.com',
]);

const inFlightLoads = new Map();

function isWithin(candidate, rootDir) {
  const c = resolve(candidate);
  const r = resolve(rootDir);
  if (c === r) return true;
  return c.startsWith(r.endsWith(sep) ? r : r + sep);
}

function assertAllowedUpstreamUrl(rawUrl) {
  let u;
  try {
    u = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid upstream asset URL: ${rawUrl}`);
  }
  if (u.protocol !== 'https:') {
    throw new Error(`Blocked non-HTTPS upstream asset URL: ${u.protocol}`);
  }
  if (!ALLOWED_UPSTREAM_HOSTS.has(u.hostname.toLowerCase())) {
    throw new Error(`Blocked untrusted upstream asset host: ${u.hostname}`);
  }
  return u.href;
}

function atomicWrite(destPath, content) {
  mkdirSync(dirname(destPath), { recursive: true });
  const tmpPath = `${destPath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}.tmp`;
  writeFileSync(tmpPath, content, 'utf8');
  renameSync(tmpPath, destPath);
}

async function fetchSvgChecked(url) {
  const safeUrl = assertAllowedUpstreamUrl(url);
  const res = await fetch(safeUrl, {
    headers: { 'User-Agent': UA },
    redirect: 'follow',
    signal: AbortSignal.timeout(15000),
  });
  // Verify final redirected URL is also an allowed HTTPS host
  if (res.url) assertAllowedUpstreamUrl(res.url);
  if (!res.ok) {
    return { ok: false, status: res.status, text: null };
  }
  const contentLen = Number(res.headers.get('content-length') || 0);
  if (contentLen > MAX_SVG_BYTES) {
    throw new Error(`Upstream SVG exceeds ${MAX_SVG_BYTES} byte limit`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.byteLength > MAX_SVG_BYTES) {
    throw new Error(`Upstream SVG exceeds ${MAX_SVG_BYTES} byte limit`);
  }
  return { ok: true, status: res.status, text: buf.toString('utf8') };
}

async function loadAssetSvgImpl(assetId, { catalogOnly = false } = {}) {
  const assetsRoot = getAssetsDir();
  const rec = getAssetById(assetId);

  if (!rec) {
    if (catalogOnly) {
      throw new Error(`Asset ID not found in catalog: "${assetId}"`);
    }
    // Local-mode direct relative SVG fallback under assetsRoot (strictly sanitized & contained)
    const cand = normalize(join(assetsRoot, assetId.endsWith('.svg') ? assetId : `${assetId}.svg`));
    if (isWithin(cand, assetsRoot) && existsSync(cand) && statSync(cand).isFile()) {
      const raw = readFileSync(cand, 'utf8');
      const norm = normalizeSvg(raw);
      return { svg: norm.svg, record: null, fromCache: true };
    }
    throw new Error(`Asset not found in catalog or local cache: "${assetId}"`);
  }

  const localPath = normalize(join(assetsRoot, rec.file));
  if (!isWithin(localPath, assetsRoot)) {
    throw new Error(`Invalid asset file path for "${assetId}"`);
  }

  if (existsSync(localPath) && statSync(localPath).isFile()) {
    const cachedRaw = readFileSync(localPath, 'utf8');
    const norm = normalizeSvg(cachedRaw);
    updateCatalogAssetMeta(rec.id, {
      aspect: norm.aspect,
      hasRaster: norm.hasRaster,
      vectorStatus: norm.vectorStatus,
      viewBox: [norm.viewBox.minX, norm.viewBox.minY, norm.viewBox.width, norm.viewBox.height],
    });
    return { svg: norm.svg, record: rec, fromCache: true };
  }

  if (!rec.remoteUrl) {
    throw new Error(
      `Asset "${assetId}" is not cached locally and has no remoteUrl. Run "biofig sync" to download it.`
    );
  }

  const candidateUrls = [];
  const baseUrl = rec.remoteUrl.replace(/\?utm_source=.*$/i, '');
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
        const res = await fetchSvgChecked(url);
        lastStatus = res.status;
        if (res.status === 429 || res.status >= 500) {
          await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
          continue;
        }
        if (!res.ok) break;
        if (res.text && /<(?:[a-zA-Z_][\w.-]*:)?svg\b/i.test(res.text)) {
          rawSvg = res.text;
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
  atomicWrite(localPath, norm.svg);
  updateCatalogAssetMeta(rec.id, {
    aspect: norm.aspect,
    hasRaster: norm.hasRaster,
    vectorStatus: norm.vectorStatus,
    viewBox: [norm.viewBox.minX, norm.viewBox.minY, norm.viewBox.width, norm.viewBox.height],
  });
  return { svg: norm.svg, record: rec, fromCache: false };
}

export async function loadAssetSvg(assetId, opts = {}) {
  const key = `${opts.catalogOnly ? 'cat:' : 'any:'}${assetId}`;
  if (inFlightLoads.has(key)) {
    return inFlightLoads.get(key);
  }
  const p = loadAssetSvgImpl(assetId, opts).finally(() => {
    inFlightLoads.delete(key);
  });
  inFlightLoads.set(key, p);
  return p;
}
