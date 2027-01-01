// Master asset synchronization orchestrator.
// Supports direct legal sync from upstream open repositories (Bioicons, DBCLS TogoTV,
// Reactome Icon Library, NIH/NIAID BioArt, Servier SMART) AND fast private mirror restore
// (e.g. a personal Cloudflare R2 / S3 tar.gz archive via BIO_VECTOR_MIRROR_URL).

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getDataHome, getRawDir } from '../paths.mjs';
import { getBundledIndexPath, loadCatalog, saveCatalog, writeBundledIndex } from '../catalog.mjs';
import { dirname } from 'node:path';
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

export async function restoreFromMirror(mirrorUrl, { log = console.error } = {}) {
  const home = getDataHome();
  const rawDir = getRawDir();
  const archive = join(rawDir, 'mirror-restore.tar.gz');
  log(`[mirror] Downloading pre-normalized asset bundle from ${mirrorUrl}...`);
  const headers = { 'User-Agent': 'bio-vector-kit/0.1' };
  if (process.env.BIO_VECTOR_MIRROR_TOKEN) {
    headers.Authorization = `Bearer ${process.env.BIO_VECTOR_MIRROR_TOKEN}`;
  }
  const res = await fetch(mirrorUrl, { headers });
  if (!res.ok) throw new Error(`Mirror download failed: HTTP ${res.status}`);
  writeFileSync(archive, Buffer.from(await res.arrayBuffer()));
  log(`[mirror] Extracting archive into ${home}...`);
  execFileSync('tar', ['-xzf', archive, '-C', home], { stdio: 'pipe' });
  const cat = loadCatalog(true);
  log(`[mirror] Restored ${cat.stats?.total || 0} indexed SVG assets.`);
  return { mode: 'mirror', mirrorUrl, stats: cat.stats };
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

  // Keep existing records from sources not being re-synced right now
  const existing = loadCatalog(true);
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
    if (r.ok) {
      newlySynced.push(...r.recs);
      summary[r.src] = { ok: true, count: r.recs.length };
    } else {
      summary[r.src] = { ok: false, error: r.error };
      kept.push(...(existing.assets || []).filter((a) => a.source === r.src));
    }
  }

  const all = [...kept, ...newlySynced];
  const catalog = saveCatalog(all);
  if (writeBundled) {
    const bp = getBundledIndexPath();
    mkdirSync(dirname(bp), { recursive: true });
    writeBundledIndex(all, bp);
    log(`[sync] Wrote compact bundled index to ${bp}`);
  }
  return {
    mode: indexOnly ? 'index-only (lazy on-demand SVG fetch)' : 'full-offline-download',
    syncedSources: summary,
    stats: catalog.stats,
  };
}
