// Lazy on-demand SVG loader with transparent local caching, strict HTTPS host allowlist,
// zero-dependency pure-Node safe tar.gz flagship pack auto-extraction, atomic file writes,
// in-flight request deduplication, and real vector/aspect metadata backfill.

import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize, relative, resolve, sep } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { getAssetById, updateCatalogAssetMeta } from './catalog.mjs';
import { getAssetsDir, getCoreAssetsDir } from './paths.mjs';
import { normalizeSvg } from './svg-normalize.mjs';

const UA = 'bio-vector-kit/0.5 (https://github.com/LancetStudio/bio-vector-kit)';
const MAX_SVG_BYTES = 5 * 1024 * 1024; // 5 MB safety limit per SVG
const MAX_PACK_GZ_BYTES = 40 * 1024 * 1024; // 40 MB safety limit per compressed pack download
const MAX_PACK_TOTAL_BYTES = 120 * 1024 * 1024; // 120 MB safety limit for total extracted SVG payloads
const MAX_TAR_RAW_BYTES = 128 * 1024 * 1024; // 128 MB gzip-bomb cap on decompressed tar stream
const MAX_PAX_BYTES = 64 * 1024; // 64 KB cap per PAX extended header block
const MAX_PACK_FILES = 2000;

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
  'github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
]);

const inFlightLoads = new Map();
const inFlightPacks = new Map();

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
  if (Buffer.isBuffer(content)) {
    writeFileSync(tmpPath, content);
  } else {
    writeFileSync(tmpPath, content, 'utf8');
  }
  renameSync(tmpPath, destPath);
}

function assertNoSymlinkAncestors(destRoot, targetPath) {
  const root = resolve(destRoot);
  const rel = relative(root, resolve(targetPath));
  if (!rel || rel.startsWith('..')) {
    throw new Error(`Target path escapes destination root: ${targetPath}`);
  }
  const parts = rel.split(sep).filter(Boolean);
  let cur = root;
  for (const part of parts) {
    cur = join(cur, part);
    if (existsSync(cur)) {
      const st = lstatSync(cur);
      if (st.isSymbolicLink()) {
        throw new Error(`Refusing to write through symbolic link: ${cur}`);
      }
    }
  }
}

function verifyTarChecksum(hdr) {
  const storedStr = hdr.subarray(148, 156).toString('ascii').replace(/\0.*$/, '').trim();
  if (!/^[0-7]+$/.test(storedStr)) return false;
  const stored = parseInt(storedStr, 8);
  let unsignedSum = 0;
  let signedSum = 0;
  for (let i = 0; i < 512; i++) {
    const b = i >= 148 && i < 156 ? 0x20 : hdr[i];
    unsignedSum += b;
    signedSum += b < 128 ? b : b - 256;
  }
  return stored === unsignedSum || stored === signedSum;
}

function parseTarSize(hdr) {
  const field = hdr.subarray(124, 136);
  if ((field[0] & 0x80) !== 0) {
    if ((field[0] & 0x40) !== 0) throw new Error('Invalid negative tar entry size');
    let n = 0;
    for (let i = 1; i < field.length; i++) {
      n = n * 256 + field[i];
      if (!Number.isSafeInteger(n)) throw new Error('Tar entry size overflow');
    }
    return n;
  }
  const raw = field.toString('ascii').replace(/\0.*$/, '').trim();
  if (!raw) return 0;
  if (!/^[0-7]+$/.test(raw)) {
    throw new Error(`Invalid octal tar size: ${raw}`);
  }
  return parseInt(raw, 8);
}

function parsePaxRecords(buf) {
  const records = {};
  let pos = 0;
  while (pos < buf.length) {
    const sp = buf.indexOf(0x20, pos);
    if (sp === -1) break;
    const len = parseInt(buf.subarray(pos, sp).toString('ascii'), 10);
    if (!Number.isFinite(len) || len <= 0 || pos + len > buf.length) {
      throw new Error('Malformed PAX extended header record');
    }
    const rec = buf.subarray(sp + 1, pos + len).toString('utf8').replace(/\n$/, '');
    const eq = rec.indexOf('=');
    if (eq > 0) {
      records[rec.slice(0, eq)] = rec.slice(eq + 1);
    }
    pos += len;
  }
  return records;
}

function validateSafeTarSvgPath(rawPath, destRoot) {
  if (typeof rawPath !== 'string' || !rawPath) {
    throw new Error('Blocked empty tar entry path');
  }
  if (rawPath.includes('\0') || rawPath.includes('\\')) {
    throw new Error(`Blocked unsafe tar entry path: ${rawPath}`);
  }
  if (rawPath.startsWith('/') || !rawPath.startsWith('lancet-core/')) {
    throw new Error(`Blocked tar entry outside lancet-core/: ${rawPath}`);
  }
  if (!rawPath.endsWith('.svg')) {
    throw new Error(`Blocked non-SVG tar entry: ${rawPath}`);
  }
  const segments = rawPath.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..' || seg.includes(':')) {
      throw new Error(`Blocked path traversal tar entry: ${rawPath}`);
    }
  }
  const resolvedRoot = resolve(destRoot);
  const lancetRoot = resolve(resolvedRoot, 'lancet-core');
  const outPath = resolve(resolvedRoot, rawPath);
  if (!isWithin(outPath, lancetRoot) || !isWithin(outPath, resolvedRoot)) {
    throw new Error(`Blocked tar entry escaping destination root: ${rawPath}`);
  }
  return outPath;
}

/**
 * Pure-Node zero-dependency safe POSIX/USTAR tar.gz extractor for lancet-core SVG packs.
 * Two-phase atomic validation: validates the entire archive before writing any file to disk.
 * Enforces:
 * - Path prefix strictly `lancet-core/` and suffix `.svg`, no `..`, no backslashes, no absolute paths
 * - Only regular files (typeflag `'0'` or `'\0'`, plus PAX metadata headers `'x'`/`'g'`); rejects symlinks, hardlinks, devices, etc.
 * - Per-file limit 5 MB, total extracted SVG payload limit 120 MB, gzip-bomb limit 128 MB
 */
export function extractSafeSvgTarGz(gzBuf, destRoot) {
  if (!Buffer.isBuffer(gzBuf) && !(gzBuf instanceof Uint8Array)) {
    throw new Error('Expected Buffer or Uint8Array for tar.gz archive');
  }
  if (!destRoot || typeof destRoot !== 'string') {
    throw new Error('Expected valid destination directory path');
  }
  const resolvedRoot = resolve(destRoot);
  let tarBuf;
  try {
    tarBuf = gunzipSync(gzBuf, { maxOutputLength: MAX_TAR_RAW_BYTES });
  } catch (err) {
    throw new Error(`Failed to decompress tar.gz archive safely: ${err.message}`);
  }

  let offset = 0;
  let totalExtractedBytes = 0;
  let paxNext = null;
  const validatedEntries = [];

  while (offset + 512 <= tarBuf.length) {
    const hdr = tarBuf.subarray(offset, offset + 512);
    let allZero = true;
    for (let i = 0; i < 512; i++) {
      if (hdr[i] !== 0) {
        allZero = false;
        break;
      }
    }
    if (allZero) break;

    if (!verifyTarChecksum(hdr)) {
      throw new Error(`Invalid tar header checksum at offset ${offset}`);
    }

    const headerSize = parseTarSize(hdr);
    const typeByte = hdr[156];
    const typeflag = String.fromCharCode(typeByte);
    const dataStart = offset + 512;

    if (typeflag === 'x' || typeflag === 'g') {
      if (headerSize > MAX_PAX_BYTES || dataStart + headerSize > tarBuf.length) {
        throw new Error(`Invalid PAX header size (${headerSize}) at offset ${offset}`);
      }
      const paxRecs = parsePaxRecords(tarBuf.subarray(dataStart, dataStart + headerSize));
      if (typeflag === 'x') {
        paxNext = paxRecs;
      }
      offset = dataStart + Math.ceil(headerSize / 512) * 512;
      continue;
    }

    // Strictly allow only regular files ('0' or '\0'); reject symlinks ('2'), hardlinks ('1'), directories, devices, etc.
    if (typeflag !== '0' && typeflag !== '\0') {
      throw new Error(`Blocked unsupported or unsafe tar entry typeflag "${typeflag}" (code ${typeByte})`);
    }

    const namePart = hdr.subarray(0, 100).toString('utf8').replace(/\0.*$/, '');
    const prefixPart = hdr.subarray(345, 500).toString('utf8').replace(/\0.*$/, '');
    const headerPath = prefixPart ? `${prefixPart}/${namePart}` : namePart;
    const entryPath = paxNext?.path ?? headerPath;

    let entrySize = headerSize;
    if (paxNext?.size !== undefined) {
      const parsedPaxSize = Number(paxNext.size);
      if (!Number.isSafeInteger(parsedPaxSize) || parsedPaxSize < 0) {
        throw new Error(`Invalid PAX size override: ${paxNext.size}`);
      }
      entrySize = parsedPaxSize;
    }
    paxNext = null;

    const outPath = validateSafeTarSvgPath(entryPath, resolvedRoot);

    if (entrySize <= 0 || entrySize > MAX_SVG_BYTES) {
      throw new Error(`Tar SVG entry "${entryPath}" violates size limit (${entrySize} bytes; max ${MAX_SVG_BYTES})`);
    }
    if (dataStart + entrySize > tarBuf.length) {
      throw new Error(`Truncated tar archive at entry "${entryPath}"`);
    }

    totalExtractedBytes += entrySize;
    if (totalExtractedBytes > MAX_PACK_TOTAL_BYTES) {
      throw new Error(`Tar archive exceeds ${MAX_PACK_TOTAL_BYTES} byte total uncompressed limit`);
    }

    validatedEntries.push({
      entryPath,
      outPath,
      start: dataStart,
      end: dataStart + entrySize,
    });
    if (validatedEntries.length > MAX_PACK_FILES) {
      throw new Error(`Tar archive exceeds maximum file count (${MAX_PACK_FILES})`);
    }

    offset = dataStart + Math.ceil(entrySize / 512) * 512;
  }

  if (validatedEntries.length === 0) {
    throw new Error('Tar archive contained no valid lancet-core SVG entries');
  }

  mkdirSync(resolvedRoot, { recursive: true });
  for (const entry of validatedEntries) {
    assertNoSymlinkAncestors(resolvedRoot, entry.outPath);
    atomicWrite(entry.outPath, tarBuf.subarray(entry.start, entry.end));
  }

  return {
    extractedCount: validatedEntries.length,
    totalBytes: totalExtractedBytes,
    files: validatedEntries.map((e) => e.entryPath),
  };
}

async function fetchPackChecked(url) {
  const safeUrl = assertAllowedUpstreamUrl(url);
  const res = await fetch(safeUrl, {
    headers: { 'User-Agent': UA },
    redirect: 'follow',
    signal: AbortSignal.timeout(60000),
  });
  if (res.url) assertAllowedUpstreamUrl(res.url);
  if (!res.ok) {
    return { ok: false, status: res.status, buf: null };
  }
  const contentLen = Number(res.headers.get('content-length') || 0);
  if (contentLen > MAX_PACK_GZ_BYTES) {
    throw new Error(`Upstream flagship pack exceeds ${MAX_PACK_GZ_BYTES} byte limit`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.byteLength > MAX_PACK_GZ_BYTES) {
    throw new Error(`Upstream flagship pack exceeds ${MAX_PACK_GZ_BYTES} byte limit`);
  }
  return { ok: true, status: res.status, buf };
}

async function ensureFlagshipPack(packUrl, assetsRoot) {
  const key = `${resolve(assetsRoot)}::${packUrl}`;
  if (inFlightPacks.has(key)) {
    return inFlightPacks.get(key);
  }
  const job = (async () => {
    let gzBuf = null;
    let lastStatus = 0;
    let lastErr = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetchPackChecked(packUrl);
        lastStatus = res.status;
        if (res.status === 429 || res.status >= 500) {
          await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
          continue;
        }
        if (!res.ok) break;
        if (res.buf && res.buf.byteLength > 0) {
          gzBuf = res.buf;
          break;
        }
      } catch (e) {
        lastErr = e;
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      }
    }
    if (!gzBuf) {
      throw new Error(
        `Failed to fetch lancet-core flagship pack from ${packUrl} (${lastErr ? lastErr.message : `HTTP ${lastStatus}`})`
      );
    }
    return extractSafeSvgTarGz(gzBuf, assetsRoot);
  })().finally(() => {
    inFlightPacks.delete(key);
  });
  inFlightPacks.set(key, job);
  return job;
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

  if (rec.bundledCore === true || (rec.source === 'lancet-core' && rec.flagshipPack !== true)) {
    const coreRoot = getCoreAssetsDir();
    const corePath = normalize(join(coreRoot, rec.file));
    if (!isWithin(corePath, coreRoot)) {
      throw new Error(`Invalid bundled core asset path for "${assetId}"`);
    }
    if (!existsSync(corePath) || !statSync(corePath).isFile()) {
      throw new Error(`Bundled core asset file missing for "${assetId}": ${rec.file}`);
    }
    const rawCore = readFileSync(corePath, 'utf8');
    const norm = normalizeSvg(rawCore);
    updateCatalogAssetMeta(rec.id, {
      aspect: norm.aspect,
      hasRaster: norm.hasRaster,
      vectorStatus: norm.vectorStatus,
      viewBox: [norm.viewBox.minX, norm.viewBox.minY, norm.viewBox.width, norm.viewBox.height],
    });
    return { svg: norm.svg, record: rec, fromCache: true };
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

  if (rec.flagshipPack === true) {
    if (!rec.packUrl) {
      throw new Error(
        `Flagship asset "${assetId}" is not cached locally at ${localPath} and has no packUrl.`
      );
    }
    await ensureFlagshipPack(rec.packUrl, assetsRoot);
    if (!existsSync(localPath) || !statSync(localPath).isFile()) {
      throw new Error(
        `Flagship asset "${assetId}" was not found after extracting pack ${rec.packUrl}`
      );
    }
    const extractedRaw = readFileSync(localPath, 'utf8');
    const norm = normalizeSvg(extractedRaw);
    updateCatalogAssetMeta(rec.id, {
      aspect: norm.aspect,
      hasRaster: norm.hasRaster,
      vectorStatus: norm.vectorStatus,
      viewBox: [norm.viewBox.minX, norm.viewBox.minY, norm.viewBox.width, norm.viewBox.height],
    });
    return { svg: norm.svg, record: rec, fromCache: false };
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
