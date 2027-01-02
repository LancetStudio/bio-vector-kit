// Sync Reactome Icon Library (https://reactome.org/icon-lib)
// ~2,570 standardized pathway, receptor, organelle, protein complex, and cell icons (CC BY 4.0)
// via Reactome's official ContentService REST API and public /icon-lib/<stId>.svg endpoint.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getAssetsDir, getRawDir } from '../paths.mjs';
import { normalizeSvg } from '../svg-normalize.mjs';

const API_BASE = 'https://reactome.org/ContentService/search/query';
const VERSION_URL = 'https://reactome.org/ContentService/data/database/version';

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'bio-vector-kit/0.1' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function fetchPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let idx = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const i = idx++;
      try {
        results[i] = await fn(items[i], i);
      } catch {
        results[i] = null;
      }
    }
  });
  await Promise.all(workers);
  return results;
}

export async function syncReactome({ limit = 0, concurrency = 16, indexOnly = false, log = console.error } = {}) {
  const rawDir = join(getRawDir(), 'reactome');
  const outRoot = join(getAssetsDir(), 'reactome');
  mkdirSync(rawDir, { recursive: true });
  mkdirSync(outRoot, { recursive: true });

  const metaCache = join(rawDir, 'reactome-icons-meta.json');
  let entries = [];
  if (existsSync(metaCache)) {
    entries = JSON.parse(readFileSync(metaCache, 'utf8'));
    log(`[reactome] Loaded ${entries.length} cached metadata entries.`);
  } else {
    log('[reactome] Fetching icon metadata from Reactome ContentService API...');
    const pageSize = 250;
    let start = 0;
    let total = Infinity;
    while (start < total) {
      const url = `${API_BASE}?query=*&types=Icon&cluster=true&Start%20row=${start}&rows=${pageSize}`;
      const data = await fetchJson(url);
      total = data.numberOfMatches || 0;
      const batch = data.results?.[0]?.entries || [];
      if (batch.length === 0) break;
      entries.push(...batch);
      start += batch.length;
      if (limit > 0 && entries.length >= limit) break;
    }
    if (limit === 0 && entries.length > 0) {
      writeFileSync(metaCache, JSON.stringify(entries, null, 2), 'utf8');
    }
    log(`[reactome] Discovered ${entries.length} official icons.`);
  }

  let version = '99';
  try {
    const vRes = await fetch(VERSION_URL, { headers: { 'User-Agent': 'bio-vector-kit/0.1' } });
    if (vRes.ok) {
      const vTxt = (await vRes.text()).trim();
      if (/^\d+$/.test(vTxt)) version = vTxt;
    }
  } catch {}
  const svgBase = `https://download.reactome.org/${version}/icons/svg`;
  log(`[reactome] Using Reactome release ${version} SVG CDN (${svgBase}).`);

  const target = limit > 0 ? entries.slice(0, limit) : entries;
  let downloaded = 0;
  let cached = 0;

  const records = await fetchPool(target, concurrency, async (e) => {
    const stId = e.stId || e.id;
    if (!stId) return null;
    const cat = (e.iconCategories && e.iconCategories[0]) || 'general';
    const catSlug = slugify(cat) || 'general';
    const rawFile = join(rawDir, `${stId}.svg`);

    const remoteUrl = `${svgBase}/${stId}.svg`;
    let norm = { viewBox: null, aspect: null, hasRaster: null, vectorStatus: 'unverified', bytes: 0, colors: [], svg: '' };
    const fname = `${stId.toLowerCase()}.svg`;
    if (!indexOnly) {
      let rawSvg;
      if (existsSync(rawFile)) {
        rawSvg = readFileSync(rawFile, 'utf8');
        cached++;
      } else {
        const res = await fetch(remoteUrl, {
          headers: { 'User-Agent': 'bio-vector-kit/0.1' },
        });
        if (!res.ok) return null;
        rawSvg = await res.text();
        if (!rawSvg.includes('<svg')) return null;
        writeFileSync(rawFile, rawSvg, 'utf8');
        downloaded++;
        if (downloaded % 300 === 0) log(`[reactome] Downloaded ${downloaded} (cached ${cached}) / ${target.length}...`);
      }

      norm = normalizeSvg(rawSvg);
      const destDir = join(outRoot, catSlug);
      mkdirSync(destDir, { recursive: true });
      writeFileSync(join(destDir, fname), norm.svg, 'utf8');
    }

    const name = (e.iconName || e.name || stId).replace(/<[^>]+>/g, '').trim();
    const desc = (e.summation || '').replace(/<[^>]+>/g, '').trim();
    const tags = new Set([
      ...name.toLowerCase().split(/[\s_/()-]+/),
      ...(e.iconCategories || []).flatMap((c) => String(c).toLowerCase().split(/[_-]+/)),
      ...(e.iconReferences || []).map((r) => String(r).toLowerCase()),
      stId.toLowerCase(),
      'reactome',
    ]);

    const designer = e.iconDesignerName ? String(e.iconDesignerName).trim() : '';
    return {
      id: `reactome/${catSlug}/${stId.toLowerCase()}`,
      source: 'reactome',
      name,
      category: cat.replace(/_/g, ' '),
      author: designer || 'Reactome',
      license: 'CC-BY-4.0',
      attribution: designer ? `${designer} / Reactome Icon Library (CC BY 4.0)` : 'Reactome Icon Library (CC BY 4.0)',
      file: `reactome/${catSlug}/${fname}`,
      remoteUrl,
      viewBox: norm.viewBox ? [norm.viewBox.minX, norm.viewBox.minY, norm.viewBox.width, norm.viewBox.height] : null,
      aspect: norm.aspect,
      hasRaster: norm.hasRaster,
      vectorStatus: norm.vectorStatus,
      bytes: norm.bytes,
      colors: norm.colors.slice(0, 8),
      tags: [...tags].filter((t) => t.length >= 2),
      description: desc || name,
    };
  });

  const valid = records.filter(Boolean);
  log(`[reactome] Done: ${valid.length} icons indexed (${downloaded} downloaded, ${cached} cached).`);
  return valid;
}
