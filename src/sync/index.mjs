// Master asset synchronization orchestrator.
// Supports direct legal sync from upstream open repositories (Bioicons, DBCLS TogoTV,
// Reactome Icon Library, NIH/NIAID BioArt, Servier SMART) AND validated private mirror restore.
// Partial syncs (`limit > 0`) merge with existing records rather than wiping full catalogs.

import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { getDataHome, getRawDir } from '../paths.mjs';
import { getBundledIndexPath, loadCatalog, saveCatalog, writeBundledIndex } from '../catalog.mjs';
import { syncBioicons } from './bioicons.mjs';
import { syncTogoTV } from './togotv.mjs';
import { syncReactome } from './reactome.mjs';
import { syncNiaidBioArt } from './niaid-bioart.mjs';
import { syncServierSmart } from './servier-smart.mjs';

const SYNCERS = {
  bioicons: syncBioicons,
  togotv: syncTogoTV,
  reactome: syncReactome,
  'niaid-bioart': syncNiaidBioArt,
  'servier-smart': syncServierSmart,
};

function validateMirrorUrl(mirrorUrl) {
  let u;
  try {
    u = new URL(mirrorUrl);
  } catch {
    throw new Error(`Invalid mirror URL: ${mirrorUrl}`);
  }
  const isLoopback = u.hostname === '127.0.0.1' || u.hostname === 'localhost';
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && isLoopback)) {
    throw new Error(`Mirror URL must use https:// (got ${u.protocol})`);
  }
  return u.href;
}

function validateTarEntries(archivePath) {
  const listing = execFileSync('tar', ['-tzf', archivePath], { stdio: 'pipe', encoding: 'utf8' });
  const lines = listing.split(/\r?\n/).filter(Boolean);
  for (const entry of lines) {
    const clean = entry.replace(/^\.\//, '');
    if (clean.startsWith('/') || clean.split('/').includes('..')) {
      throw new Error(`Unsafe tar entry rejected: "${entry}"`);
    }
    if (clean !== 'catalog.json' && clean !== 'assets' && clean !== 'assets/' && !clean.startsWith('assets/')) {
      throw new Error(`Unexpected tar entry outside assets/ or catalog.json: "${entry}"`);
    }
  }
}

export async function restoreFromMirror(mirrorUrl, { log = console.error } = {}) {
  const safeUrl = validateMirrorUrl(mirrorUrl);
  const home = getDataHome();
  const rawDir = getRawDir();
  const archive = join(rawDir, `mirror-restore-${process.pid}.tar.gz`);
  log(`[mirror] Downloading pre-normalized asset bundle from ${safeUrl}...`);
  const headers = { 'User-Agent': 'bio-vector-kit/0.3' };
  if (process.env.BIO_VECTOR_MIRROR_TOKEN) {
    headers.Authorization = `Bearer ${process.env.BIO_VECTOR_MIRROR_TOKEN}`;
  }
  const res = await fetch(safeUrl, { headers, signal: AbortSignal.timeout(120000) });
  if (!res.ok) throw new Error(`Mirror download failed: HTTP ${res.status}`);
  writeFileSync(archive, Buffer.from(await res.arrayBuffer()));
  validateTarEntries(archive);
  log(`[mirror] Extracting validated archive into ${home}...`);
  execFileSync('tar', ['-xzf', archive, '-C', home], { stdio: 'pipe' });
  const cat = loadCatalog(true);
  log(`[mirror] Restored ${cat.stats?.total || 0} indexed SVG assets.`);
  return { mode: 'mirror', mirrorUrl: safeUrl, stats: cat.stats };
}

export async function syncAssets({
  sources,
  mirrorUrl,
  limit = 0,
  indexOnly = true,
  writeBundled = false,
  log = console.error,
} = {}) {
  if (mirrorUrl) {
    return await restoreFromMirror(mirrorUrl, { log });
  }

  const chosen = Array.isArray(sources) && sources.length > 0
    ? sources
    : ['bioicons', 'togotv', 'reactome', 'niaid-bioart'];
  const isPartial = Number(limit) > 0;

  const existing = loadCatalog(true);
  const existingBySource = new Map();
  for (const a of existing.assets || []) {
    if (!existingBySource.has(a.source)) existingBySource.set(a.source, []);
    existingBySource.get(a.source).push(a);
  }

  const kept = (existing.assets || []).filter((a) => !chosen.includes(a.source));
  const newlySynced = [];
  const summary = {};

  const entries = await Promise.all(
    chosen.map(async (src) => {
      const fn = SYNCERS[src];
      if (!fn) {
        log(`[sync] Unknown source "${src}", skipping.`);
        return { src, ok: false, error: 'unknown source', recs: [] };
      }
      try {
        const recs = await fn({ limit, indexOnly, log });
        return { src, ok: true, recs };
      } catch (e) {
        log(`[sync] Source "${src}" failed: ${e.message}`);
        return { src, ok: false, error: e.message, recs: [] };
      }
    })
  );

  for (const r of entries) {
    const prev = existingBySource.get(r.src) || [];
    if (r.ok && r.recs.length > 0) {
      if (isPartial && prev.length > 0) {
        // Merge partial sync updates by ID so `--limit` never wipes a complete source catalog
        const merged = new Map(prev.map((a) => [a.id, a]));
        for (const rec of r.recs) merged.set(rec.id, rec);
        newlySynced.push(...merged.values());
        summary[r.src] = { ok: true, partial: true, updated: r.recs.length, total: merged.size };
      } else {
        newlySynced.push(...r.recs);
        summary[r.src] = { ok: true, count: r.recs.length };
      }
    } else if (r.ok && r.recs.length === 0 && prev.length > 0) {
      // Guard against accidental upstream empty response wiping existing catalog
      summary[r.src] = { ok: false, error: 'upstream returned 0 records; preserved existing entries', preserved: prev.length };
      kept.push(...prev);
    } else {
      summary[r.src] = { ok: false, error: r.error || 'no records returned', preserved: prev.length };
      kept.push(...prev);
    }
  }

  const all = [...kept, ...newlySynced];
  const catalog = saveCatalog(all);
  if (writeBundled && !isPartial) {
    const bp = getBundledIndexPath();
    mkdirSync(dirname(bp), { recursive: true });
    writeBundledIndex(all, bp);
    log(`[sync] Wrote compact bundled index to ${bp}`);
  }
  return {
    mode: indexOnly ? 'index-only (lazy on-demand SVG fetch)' : 'full-offline-download',
    partial: isPartial,
    syncedSources: summary,
    stats: catalog.stats,
  };
}
