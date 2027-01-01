// Sync Servier Medical Art (SMART, https://smart.servier.com/image-kits-by-category/)
// Official CC BY 4.0 anatomical/medical PowerPoint kits containing native EMF vector illustrations.
// Downloads official PPTX decks locally, extracts individual EMF vector shapes, and converts them
// to clean SVGs via LibreOffice (`soffice`) or Inkscape when available on the host.
// Note: Bioicons already includes ~1,000+ community-converted Servier SVGs; this syncer adds
// the full Servier anatomy/clinical catalog locally for private/offline use.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { getAssetsDir, getRawDir } from '../paths.mjs';
import { normalizeSvg } from '../svg-normalize.mjs';

const KITS_PAGE = 'https://smart.servier.com/image-kits-by-category/';

function which(cmd) {
  try {
    return execFileSync('which', [cmd], { stdio: 'pipe', encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
}

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function syncServierSmart({ limit = 0, log = console.error } = {}) {
  const rawDir = join(getRawDir(), 'servier-smart');
  const outRoot = join(getAssetsDir(), 'servier-smart');
  mkdirSync(rawDir, { recursive: true });
  mkdirSync(outRoot, { recursive: true });

  const inkscape = which('inkscape');
  const soffice = which('soffice') || which('libreoffice');

  log('[servier-smart] Fetching official Servier Medical Art kit index...');
  const res = await fetch(KITS_PAGE, { headers: { 'User-Agent': 'bio-vector-kit/0.1' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching Servier kits page`);
  const html = await res.text();

  const urls = [...new Set([...html.matchAll(/https:\/\/smart\.servier\.com\/wp-content\/uploads\/[^"']+\.pptx/gi)].map((m) => m[0]))];
  log(`[servier-smart] Found ${urls.length} official SMART PPTX kits.`);
  const targetUrls = limit > 0 ? urls.slice(0, limit) : urls;

  if (!inkscape && !soffice) {
    log('[servier-smart] Neither `inkscape` nor `soffice` (LibreOffice) is installed to convert embedded EMF vectors to SVG.');
    log('[servier-smart] Skipping PPTX->SVG conversion (note: Bioicons already indexes ~1,000+ converted Servier SVGs!). Install inkscape or libreoffice to convert all 37 SMART decks.');
    return [];
  }

  const records = [];
  const seenIds = new Set();

  for (const url of targetUrls) {
    const fileName = basename(new URL(url).pathname);
    const kitSlug = slugify(fileName.replace(/^SMART-/i, '').replace(/\.pptx$/i, '')) || 'general';
    const pptxPath = join(rawDir, fileName);
    if (!existsSync(pptxPath)) {
      log(`[servier-smart] Downloading ${fileName}...`);
      const r = await fetch(url, { headers: { 'User-Agent': 'bio-vector-kit/0.1' } });
      if (!r.ok) continue;
      writeFileSync(pptxPath, Buffer.from(await r.arrayBuffer()));
    }

    const extractDir = join(rawDir, 'extracted', kitSlug);
    mkdirSync(extractDir, { recursive: true });
    // Extract embedded EMF vector files from PPTX zip using python3 zipfile
    try {
      execFileSync(
        'python3',
        [
          '-c',
          `import zipfile, sys, os
z = zipfile.ZipFile(sys.argv[1])
out = sys.argv[2]
for n in z.namelist():
  if n.startswith('ppt/media/') and n.lower().endswith(('.emf', '.wmf')):
    dst = os.path.join(out, os.path.basename(n))
    if not os.path.exists(dst):
      with open(dst, 'wb') as f: f.write(z.read(n))
`,
          pptxPath,
          extractDir,
        ],
        { stdio: 'pipe' }
      );
    } catch {
      continue;
    }

    const emfs = readdirSync(extractDir).filter((f) => /\.(emf|wmf)$/i.test(f));
    const destDir = join(outRoot, kitSlug);
    mkdirSync(destDir, { recursive: true });

    for (const emf of emfs) {
      const srcEmf = join(extractDir, emf);
      const stem = emf.replace(/\.(emf|wmf)$/i, '');
      const svgOut = join(destDir, `${stem}.svg`);
      if (!existsSync(svgOut)) {
        try {
          if (inkscape) {
            execFileSync(inkscape, [srcEmf, '--export-type=svg', `--export-filename=${svgOut}`], { stdio: 'pipe', timeout: 20000 });
          } else if (soffice) {
            execFileSync(soffice, ['--headless', '--convert-to', 'svg', '--outdir', destDir, srcEmf], { stdio: 'pipe', timeout: 20000 });
          }
        } catch {
          continue;
        }
      }
      if (!existsSync(svgOut)) continue;
      const rawSvg = readFileSync(svgOut, 'utf8');
      if (!rawSvg.includes('<svg')) continue;
      const norm = normalizeSvg(rawSvg);
      writeFileSync(svgOut, norm.svg, 'utf8');

      let id = `servier-smart/${kitSlug}/${slugify(stem)}`;
      let n = 2;
      while (seenIds.has(id)) id = `servier-smart/${kitSlug}/${slugify(stem)}-${n++}`;
      seenIds.add(id);

      const humanKit = kitSlug.replace(/-/g, ' ');
      records.push({
        id,
        source: 'servier-smart',
        name: `${humanKit} ${stem}`,
        category: humanKit,
        author: 'Servier Medical Art',
        license: 'CC-BY-4.0',
        attribution: 'Servier Medical Art (smart.servier.com, CC BY 4.0)',
        file: `servier-smart/${kitSlug}/${stem}.svg`,
        viewBox: [norm.viewBox.minX, norm.viewBox.minY, norm.viewBox.width, norm.viewBox.height],
        aspect: norm.aspect,
        hasRaster: norm.hasRaster,
        bytes: norm.bytes,
        colors: norm.colors.slice(0, 8),
        tags: [...humanKit.split(/\s+/), 'servier', 'smart', 'medical', 'anatomy'],
        description: `Servier Medical Art vector from ${fileName}`,
      });
    }
  }

  log(`[servier-smart] Done: ${records.length} converted vector icons indexed.`);
  return records;
}
