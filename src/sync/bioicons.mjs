// Sync Bioicons (https://github.com/duerrsimon/bioicons)
// ~2,830 curated open-source biomedical SVG icons (CC0 / MIT / CC-BY),
// including community-converted Servier Medical Art and TogoTV icons.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { getAssetsDir, getRawDir } from '../paths.mjs';
import { normalizeSvg } from '../svg-normalize.mjs';

const REPO_URL = 'https://github.com/duerrsimon/bioicons.git';

function walkSvgs(dir, out = []) {
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name);
    if (ent.isDirectory()) walkSvgs(p, out);
    else if (ent.isFile() && ent.name.toLowerCase().endsWith('.svg')) out.push(p);
  }
  return out;
}

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function syncBioicons({ limit = 0, indexOnly = false, log = console.error } = {}) {
  const rawRepo = join(getRawDir(), 'bioicons-repo');
  const outRoot = join(getAssetsDir(), 'bioicons');
  mkdirSync(outRoot, { recursive: true });

  if (!existsSync(join(rawRepo, '.git'))) {
    log('[bioicons] Cloning sparse shallow checkout of duerrsimon/bioicons...');
    execFileSync(
      'git',
      [
        'clone',
        '--depth',
        '1',
        '--filter=blob:none',
        '--sparse',
        REPO_URL,
        rawRepo,
      ],
      { stdio: 'pipe' }
    );
    execFileSync('git', ['-C', rawRepo, 'sparse-checkout', 'set', 'static/icons', 'static/icons.json'], {
      stdio: 'pipe',
    });
  } else {
    log('[bioicons] Updating existing shallow clone...');
    try {
      execFileSync('git', ['-C', rawRepo, 'pull', '--ff-only', '--depth', '1'], { stdio: 'pipe' });
    } catch {
      log('[bioicons] Pull skipped (offline or diverged); using cached checkout.');
    }
  }

  const iconsRoot = join(rawRepo, 'static', 'icons');
  if (!existsSync(iconsRoot)) {
    throw new Error(`Bioicons static/icons not found at ${iconsRoot}`);
  }

  // Optional rich metadata if static/icons.json exists
  const metaMap = new Map();
  const iconsJsonPath = join(rawRepo, 'static', 'icons.json');
  if (existsSync(iconsJsonPath)) {
    try {
      const list = JSON.parse(readFileSync(iconsJsonPath, 'utf8'));
      for (const row of Array.isArray(list) ? list : []) {
        const key = `${row.license}/${row.category}/${row.author}/${row.name}`.toLowerCase();
        metaMap.set(key, row);
      }
    } catch {}
  }

  const allFiles = walkSvgs(iconsRoot).sort();
  const files = limit > 0 ? allFiles.slice(0, limit) : allFiles;
  log(`[bioicons] Normalizing ${files.length} SVG files...`);

  const records = [];
  const seenIds = new Set();
  for (const file of files) {
    const rel = relative(iconsRoot, file).replace(/\\/g, '/');
    const parts = rel.split('/');
    // Expected hierarchy: <license>/<category>/<author>/<filename>.svg
    const license = parts.length >= 4 ? parts[0] : 'cc-by-4.0';
    const category = parts.length >= 4 ? parts[1] : (parts[0] || 'general');
    const author = parts.length >= 4 ? parts[2] : 'community';
    const stem = basename(file, '.svg');

    const rawRelUrl = rel.split('/').map(encodeURIComponent).join('/');
    const remoteUrl = `https://cdn.jsdelivr.net/gh/duerrsimon/bioicons@main/static/icons/${rawRelUrl}`;

    let norm = { viewBox: null, aspect: null, hasRaster: null, vectorStatus: 'unverified', bytes: 0, colors: [], svg: '' };
    if (!indexOnly) {
      const rawText = readFileSync(file, 'utf8');
      if (!rawText.includes('<svg')) continue;
      norm = normalizeSvg(rawText);
    }

    const catSlug = slugify(category) || 'general';
    const nameSlug = slugify(stem) || 'icon';
    let id = `bioicons/${catSlug}/${nameSlug}`;
    if (seenIds.has(id)) {
      id = `bioicons/${catSlug}/${slugify(author)}-${nameSlug}`;
    }
    let n = 2;
    while (seenIds.has(id)) {
      id = `bioicons/${catSlug}/${nameSlug}-${n++}`;
    }
    seenIds.add(id);

    const destRel = `${catSlug}/${id.split('/').pop()}.svg`;
    if (!indexOnly) {
      const destAbs = join(outRoot, destRel);
      mkdirSync(join(outRoot, catSlug), { recursive: true });
      writeFileSync(destAbs, norm.svg, 'utf8');
    }

    const lookupKey = `${license}/${category}/${author}/${stem}`.toLowerCase();
    const meta = metaMap.get(lookupKey);
    const humanName = stem.replace(/[_-]+/g, ' ').trim();
    const tags = new Set([
      ...humanName.toLowerCase().split(/\s+/),
      ...category.toLowerCase().replace(/[_-]+/g, ' ').split(/\s+/),
      author.toLowerCase(),
      'bioicons',
    ]);
    if (author.toLowerCase().includes('servier')) tags.add('servier');
    if (author.toLowerCase().includes('dbcls') || author.toLowerCase().includes('togotv')) tags.add('togotv');
    if (meta?.tags && Array.isArray(meta.tags)) {
      for (const t of meta.tags) tags.add(String(t).toLowerCase());
    }

    const licUpper = license.toUpperCase();
    const licHuman = licUpper.replace(/^CC-BY-SA-/, 'CC BY-SA ').replace(/^CC-BY-/, 'CC BY ').replace(/^CC0$/, 'CC0');
    records.push({
      id,
      source: 'bioicons',
      name: humanName,
      category: category.replace(/_/g, ' '),
      author,
      license: licUpper,
      attribution: author === 'Servier'
        ? `Servier Medical Art (${licHuman}) via Bioicons`
        : `${author} (${licHuman}) via Bioicons`,
      file: `bioicons/${destRel}`,
      remoteUrl,
      viewBox: norm.viewBox ? [norm.viewBox.minX, norm.viewBox.minY, norm.viewBox.width, norm.viewBox.height] : null,
      aspect: norm.aspect,
      hasRaster: norm.hasRaster,
      vectorStatus: norm.vectorStatus,
      bytes: norm.bytes,
      colors: norm.colors.slice(0, 8),
      tags: [...tags].filter((t) => t.length >= 2),
      description: `${humanName} (${category.replace(/_/g, ' ')}) by ${author}`,
    });
  }

  log(`[bioicons] Done: ${records.length} icons indexed.`);
  return records;
}
