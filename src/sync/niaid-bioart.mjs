// Sync NIH / NIAID BioArt Source (https://bioart.niaid.nih.gov)
// Official Public Domain (US Government) medical illustrations created by NIAID Visual & Medical Arts.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getAssetsDir, getRawDir } from '../paths.mjs';
import { normalizeSvg } from '../svg-normalize.mjs';

const SITE = 'https://bioart.niaid.nih.gov';

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function inferCategory(name) {
  const n = name.toLowerCase();
  if (/(virus|bacteria|pathogen|parasite|fung|borrelia|covid|hiv|flu|influenza|ebola|malaria|plasmodium|staph|strep|ecoli|mosquito|tick)/.test(n)) return 'microbiology';
  if (/(cell|macrophage|lymphocyte|neutrophil|dendritic|t cell|b cell|nk|monocyte|eosinophil|basophil|mast|platelet|erythrocyte|plasma)/.test(n)) return 'immunology';
  if (/(receptor|antibody|mhc|tcr|bcr|cytokine|protein|dna|rna|enzyme|channel|membrane|mitochond|vesicle|nucleus|golgi|ribosome)/.test(n)) return 'molecular';
  if (/(heart|lung|liver|kidney|brain|bone|muscle|skin|eye|gut|intestine|stomach|spleen|lymph node|vessel|blood|human|doctor|patient|body)/.test(n)) return 'anatomy';
  if (/(mouse|mice|rat|monkey|primate|rabbit|ferret|hamster|pig|horse|squirrel|bat|bird|mosquito|bat|dog|cat)/.test(n)) return 'organisms';
  if (/(pipette|syringe|microscope|tube|plate|dish|flask|beaker|centrifuge|lab|vial|mask|glove)/.test(n)) return 'labware';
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

export async function syncNiaidBioArt({ limit = 0, concurrency = 6, indexOnly = false, log = console.error } = {}) {
  const rawDir = join(getRawDir(), 'niaid-bioart');
  const outRoot = join(getAssetsDir(), 'niaid-bioart');
  mkdirSync(rawDir, { recursive: true });
  mkdirSync(outRoot, { recursive: true });

  // Probe the public Wikimedia Commons Category:NIH_BioArt_Source (official Public Domain mirror of NIAID BioArt SVGs)
  // and/or NIAID BioArt public download API.
  const commonsUrl =
    'https://commons.wikimedia.org/w/api.php?action=query&list=categorymembers&cmtitle=Category:Biology_SVG_illustrations_by_NIH_BioArt&cmtype=file&cmlimit=500&format=json';
  const listCache = join(rawDir, 'commons-list.json');
  let files = [];

  if (existsSync(listCache)) {
    files = JSON.parse(readFileSync(listCache, 'utf8'));
  } else {
    log('[niaid-bioart] Querying official Public Domain NIAID BioArt SVG index...');
    let cmcontinue = '';
    for (let page = 0; page < 15; page++) {
      const url = cmcontinue ? `${commonsUrl}&cmcontinue=${encodeURIComponent(cmcontinue)}` : commonsUrl;
      const res = await fetch(url, { headers: { 'User-Agent': 'bio-vector-kit/0.1 (https://github.com/LancetStudio/bio-vector-kit)' } });
      if (!res.ok) break;
      const data = await res.json();
      const members = (data.query?.categorymembers || []).filter((m) => /\.svg$/i.test(m.title));
      files.push(...members);
      cmcontinue = data.continue?.cmcontinue || '';
      if (!cmcontinue) break;
    }
    if (files.length > 0) writeFileSync(listCache, JSON.stringify(files, null, 2), 'utf8');
  }

  log(`[niaid-bioart] Found ${files.length} Public Domain SVG files.`);
  // Sort deterministically by canonical Wikimedia file title BEFORE assigning IDs
  // so concurrent fetches never cause ID suffix drift across sync runs!
  const sortedFiles = [...files].sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
  const target = limit > 0 ? sortedFiles.slice(0, limit) : sortedFiles;
  const seenIds = new Set();
  const planned = target.map((item) => {
    const title = item.title.replace(/^File:/i, '');
    const stem = title.replace(/\.svg$/i, '');
    const cleanName = stem
      .replace(/\s*\(NIH BioArt[^)]*\)\s*/gi, '')
      .replace(/^BIOART[-_ ]?\d+[-_ ]?/i, '')
      .replace(/[_-]+/g, ' ')
      .trim();
    const cat = inferCategory(cleanName || stem);
    const nameSlug = slugify(cleanName || stem) || slugify(stem);
    let id = `niaid-bioart/${cat}/${nameSlug}`;
    let n = 2;
    while (seenIds.has(id)) id = `niaid-bioart/${cat}/${nameSlug}-${n++}`;
    seenIds.add(id);
    return { item, title, stem, cleanName, cat, id };
  });
  let downloaded = 0;
  let cached = 0;

  // Batch fetch direct imageinfo URLs (50 titles per request)
  const urlMap = new Map();
  for (let i = 0; i < target.length; i += 40) {
    const batch = target.slice(i, i + 40).map((f) => f.title).join('|');
    const infoUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(batch)}&prop=imageinfo&iiprop=url&format=json`;
    try {
      const r = await fetch(infoUrl, { headers: { 'User-Agent': 'bio-vector-kit/0.1 (https://github.com/LancetStudio/bio-vector-kit)' } });
      if (!r.ok) continue;
      const d = await r.json();
      for (const p of Object.values(d.query?.pages || {})) {
        const u = p.imageinfo?.[0]?.url;
        if (u) urlMap.set(p.title, u);
      }
    } catch {}
  }

  const records = await fetchPool(planned, concurrency, async ({ item, stem, cleanName, cat, id }) => {
    const rawFile = join(rawDir, `${slugify(stem)}.svg`);

    const directUrl = urlMap.get(item.title);
    if (!directUrl) return null;
    let norm = { viewBox: null, aspect: null, hasRaster: null, vectorStatus: 'unverified', bytes: 0, colors: [], svg: '' };
    if (!indexOnly) {
      let rawSvg;
      if (existsSync(rawFile)) {
        rawSvg = readFileSync(rawFile, 'utf8');
        cached++;
      } else {
        for (let attempt = 0; attempt < 3; attempt++) {
          const r = await fetch(directUrl, { headers: { 'User-Agent': 'bio-vector-kit/0.3 (https://github.com/LancetStudio/bio-vector-kit)' } });
          if (r.status === 429 || r.status >= 500) {
            await new Promise((res) => setTimeout(res, 1200 * (attempt + 1)));
            continue;
          }
          if (!r.ok) return null;
          rawSvg = await r.text();
          break;
        }
        if (!rawSvg || !/<(?:[a-zA-Z_][\w.-]*:)?svg\b/i.test(rawSvg)) return null;
        writeFileSync(rawFile, rawSvg, 'utf8');
        downloaded++;
        if (downloaded % 200 === 0) log(`[niaid-bioart] Downloaded ${downloaded}/${target.length}...`);
      }
      norm = normalizeSvg(rawSvg);
    }

    const outFile = `${id.split('/').pop()}.svg`;
    if (!indexOnly) {
      const destDir = join(outRoot, cat);
      mkdirSync(destDir, { recursive: true });
      writeFileSync(join(destDir, outFile), norm.svg, 'utf8');
    }

    const tags = new Set([
      ...(cleanName || stem).toLowerCase().split(/\s+/),
      cat,
      'niaid',
      'nih',
      'bioart',
    ]);

    return {
      id,
      source: 'niaid-bioart',
      name: cleanName || stem,
      category: cat,
      author: 'NIAID Visual & Medical Arts (NIH)',
      license: 'PUBLIC-DOMAIN',
      attribution: 'NIH / NIAID BioArt Source (Public Domain)',
      file: `niaid-bioart/${cat}/${outFile}`,
      remoteUrl: directUrl,
      viewBox: norm.viewBox ? [norm.viewBox.minX, norm.viewBox.minY, norm.viewBox.width, norm.viewBox.height] : null,
      aspect: norm.aspect,
      hasRaster: norm.hasRaster,
      vectorStatus: norm.vectorStatus,
      bytes: norm.bytes,
      colors: norm.colors.slice(0, 8),
      tags: [...tags].filter((t) => t.length >= 2),
      description: `${cleanName || stem} — NIH/NIAID BioArt Source (${SITE})`,
    };
  });

  const valid = records.filter(Boolean);
  log(`[niaid-bioart] Done: ${valid.length} icons indexed (${downloaded} downloaded, ${cached} cached).`);
  return valid;
}
