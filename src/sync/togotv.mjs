// Sync DBCLS Togo Picture Gallery (TogoTV, https://togotv.dbcls.jp/en/pics.html)
// Official NBDC LSDB Archive: https://dbarchive.biosciencedbc.jp/data/togo-pic/image/
// ~2,100 high-craft biomedical SVG illustrations (CC BY 4.0, © DBCLS TogoTV).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getAssetsDir, getRawDir } from '../paths.mjs';
import { normalizeSvg } from '../svg-normalize.mjs';

const IMAGE_INDEX_URL = 'https://dbarchive.biosciencedbc.jp/data/togo-pic/image/';
const MASTER_CSV_URL = 'https://dbarchive.biosciencedbc.jp/data/togo-pic/image/20180926_togopic_masterfile.csv';

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
      else inQ = !inQ;
    } else if (ch === ',' && !inQ) {
      out.push(cur); cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function inferCategory(name) {
  const n = name.toLowerCase();
  if (/(mouse|mice|rat|zebrafish|drosophila|yeast|human|monkey|pig|rabbit|dog|cat|frog|worm|plant|arabidopsis|rice)/.test(n)) return 'organisms';
  if (/(heart|lung|liver|kidney|brain|stomach|intestine|colon|bone|femur|skull|spleen|pancreas|skin|eye|ear|uterus|ovary|prostate|breast|mammary|vessel|artery|vein|lymph|thymus|thyroid|bladder|muscle)/.test(n)) return 'anatomy';
  if (/(cell|macrophage|lymphocyte|neutrophil|dendritic|platelet|erythrocyte|neuron|osteoblast|osteoclast|hepatocyte|fibroblast|epithel|endothel|hela|hek|cho|stem|cancer|tumor)/.test(n)) return 'cells';
  if (/(dna|rna|mrna|protein|antibody|receptor|ribosome|mitochond|golgi|lysosome|nucleus|membrane|vesicle|exosome|plasmid|chromosome|enzyme|virus|bacter|phage)/.test(n)) return 'molecular';
  if (/(pipette|beaker|flask|tube|plate|dish|microscope|centrifuge|syringe|sequencer|pcr|gel|electrophoresis|incubator|hood|balance|column|hplc|chip|slide)/.test(n)) return 'labware';
  return 'general';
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

export async function syncTogoTV({ limit = 0, concurrency = 24, indexOnly = false, log = console.error } = {}) {
  const rawDir = join(getRawDir(), 'togotv');
  const outRoot = join(getAssetsDir(), 'togotv');
  mkdirSync(rawDir, { recursive: true });
  mkdirSync(outRoot, { recursive: true });

  // Fetch optional master CSV for richer descriptions/Japanese+English names
  const csvMap = new Map();
  try {
    const csvCache = join(rawDir, 'master.csv');
    let csvText;
    if (existsSync(csvCache)) {
      csvText = readFileSync(csvCache, 'utf8');
    } else {
      const r = await fetch(MASTER_CSV_URL, { headers: { 'User-Agent': 'bio-vector-kit/0.1' } });
      if (r.ok) {
        csvText = await r.text();
        writeFileSync(csvCache, csvText, 'utf8');
      }
    }
    if (csvText) {
      for (const line of csvText.split(/\r?\n/).slice(1)) {
        if (!line.trim()) continue;
        const cols = parseCsvLine(line);
        const rawJoined = cols.join(' ');
        const svgMatch = rawJoined.match(/([0-9]{6}_[^\s,"']+\.svg)/i);
        if (svgMatch) {
          csvMap.set(svgMatch[1].toLowerCase(), cols.filter(Boolean).join(' '));
        }
      }
    }
  } catch {}

  const indexCache = join(rawDir, 'index.html');
  let html;
  if (existsSync(indexCache)) {
    html = readFileSync(indexCache, 'utf8');
  } else {
    log('[togotv] Fetching official DBCLS LSDB Archive SVG directory...');
    const res = await fetch(IMAGE_INDEX_URL, { headers: { 'User-Agent': 'bio-vector-kit/0.1' } });
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching TogoTV directory`);
    html = await res.text();
    writeFileSync(indexCache, html, 'utf8');
  }

  const svgFiles = [...new Set([...html.matchAll(/href="([^"]+\.svg)"/gi)].map((m) => m[1]))].sort();
  log(`[togotv] Discovered ${svgFiles.length} official SVG illustrations.`);
  const target = limit > 0 ? svgFiles.slice(0, limit) : svgFiles;

  // Pre-assign deterministic IDs sequentially before concurrent fetching
  const seenIds = new Set();
  const planned = target.map((fname) => {
    const decoded = decodeURIComponent(fname);
    const stem = decoded.replace(/\.svg$/i, '');
    const cleanTitle = stem
      .replace(/^\d{6,8}[_-]/, '')
      .replace(/[_-]+/g, ' ')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .trim();
    const cat = inferCategory(cleanTitle);
    const nameSlug = slugify(cleanTitle || stem) || slugify(stem);
    let id = `togotv/${cat}/${nameSlug}`;
    let n = 2;
    while (seenIds.has(id)) id = `togotv/${cat}/${nameSlug}-${n++}`;
    seenIds.add(id);
    return { fname, decoded, stem, cleanTitle, cat, id };
  });

  let downloaded = 0;
  let cached = 0;

  const records = await fetchPool(planned, concurrency, async ({ fname, decoded, stem, cleanTitle, cat, id }) => {
    const rawFile = join(rawDir, decoded.replace(/[/\\]/g, '_'));
    const remoteUrl = `${IMAGE_INDEX_URL}${fname}`;
    let norm = { viewBox: null, aspect: null, hasRaster: null, vectorStatus: 'unverified', bytes: 0, colors: [], svg: '' };
    if (!indexOnly) {
      let rawSvg;
      if (existsSync(rawFile)) {
        rawSvg = readFileSync(rawFile, 'utf8');
        cached++;
      } else {
        const res = await fetch(remoteUrl, {
          headers: { 'User-Agent': 'bio-vector-kit/0.3' },
        });
        if (!res.ok) return null;
        rawSvg = await res.text();
        if (!rawSvg.includes('<svg')) return null;
        writeFileSync(rawFile, rawSvg, 'utf8');
        downloaded++;
        if (downloaded % 250 === 0) log(`[togotv] Downloaded ${downloaded} (cached ${cached}) / ${target.length}...`);
      }
      norm = normalizeSvg(rawSvg);
    }

    const outFile = `${id.split('/').pop()}.svg`;
    if (!indexOnly) {
      const destDir = join(outRoot, cat);
      mkdirSync(destDir, { recursive: true });
      writeFileSync(join(destDir, outFile), norm.svg, 'utf8');
    }

    const extraDesc = csvMap.get(decoded.toLowerCase()) || '';
    const tags = new Set([
      ...cleanTitle.toLowerCase().split(/\s+/),
      cat,
      'togotv',
      'dbcls',
    ]);

    return {
      id,
      source: 'togotv',
      name: cleanTitle || stem,
      category: cat,
      author: 'DBCLS TogoTV',
      license: 'CC-BY-4.0',
      attribution: '© DBCLS TogoTV / CC-BY-4.0',
      file: `togotv/${cat}/${outFile}`,
      remoteUrl,
      viewBox: norm.viewBox ? [norm.viewBox.minX, norm.viewBox.minY, norm.viewBox.width, norm.viewBox.height] : null,
      aspect: norm.aspect,
      hasRaster: norm.hasRaster,
      vectorStatus: norm.vectorStatus,
      bytes: norm.bytes,
      colors: norm.colors.slice(0, 8),
      tags: [...tags].filter((t) => t.length >= 2),
      description: extraDesc ? `${cleanTitle} — ${extraDesc.slice(0, 180)}` : cleanTitle,
    };
  });

  const valid = records.filter(Boolean);
  log(`[togotv] Done: ${valid.length} icons indexed (${downloaded} downloaded, ${cached} cached).`);
  return valid;
}
