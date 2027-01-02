// Fast zero-dependency bilingual (Chinese + English) biomedical SVG catalog search engine.
// Features word-boundary matching for short biomedical abbreviations (T-cell, B-cell, DC, NK, ER),
// exact-vs-related Chinese translation weighting, O(1) ID lookup, mtime cache invalidation,
// and default exclusion of copyleft CC-BY-SA assets (opt-in via includeShareAlike).

import { existsSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { getCatalogPath, PKG_ROOT } from './paths.mjs';

// Structured Chinese -> English biomedical concept map:
// `exact` = direct translations (high weight); `related` = broader/adjacent concepts (lower weight).
const ZH_TO_EN = {
  '细胞': { exact: ['cell', 'cells'], related: [] },
  '细胞膜': { exact: ['cell membrane', 'plasma membrane', 'lipid bilayer', 'membrane'], related: ['phospholipid', 'bilayer'] },
  '磷脂': { exact: ['phospholipid', 'lipid bilayer'], related: ['bilayer', 'membrane'] },
  '细胞核': { exact: ['nucleus', 'cell nucleus'], related: ['nuclear', 'chromatin'] },
  '线粒体': { exact: ['mitochondria', 'mitochondrion'], related: [] },
  '内质网': { exact: ['endoplasmic reticulum'], related: ['er'] },
  '高尔基体': { exact: ['golgi', 'golgi apparatus'], related: [] },
  '溶酶体': { exact: ['lysosome'], related: [] },
  '外泌体': { exact: ['exosome'], related: ['extracellular vesicle', 'vesicle'] },
  '囊泡': { exact: ['vesicle'], related: ['endosome', 'exosome', 'mvb'] },
  '核糖体': { exact: ['ribosome'], related: [] },
  '肿瘤': { exact: ['tumor', 'tumour', 'cancer'], related: ['carcinoma', 'oncology', 'neoplasm'] },
  '癌': { exact: ['cancer', 'tumor', 'carcinoma'], related: ['oncology'] },
  '乳腺': { exact: ['breast', 'mammary'], related: [] },
  '骨': { exact: ['bone', 'femur', 'skeleton'], related: ['osteoblast', 'osteoclast', 'marrow'] },
  '骨髓': { exact: ['bone marrow', 'marrow'], related: ['bone', 'hematopoietic'] },
  '成骨细胞': { exact: ['osteoblast'], related: ['osteocyte', 'bone'] },
  '破骨细胞': { exact: ['osteoclast'], related: ['bone'] },
  '免疫': { exact: ['immune', 'immunology'], related: ['leukocyte', 'lymphocyte'] },
  '巨噬细胞': { exact: ['macrophage'], related: ['monocyte', 'phagocyte'] },
  '树突状细胞': { exact: ['dendritic cell', 'dendritic'], related: ['dc', 'apc'] },
  '中性粒细胞': { exact: ['neutrophil'], related: ['granulocyte'] },
  '淋巴细胞': { exact: ['lymphocyte'], related: ['t cell', 'b cell'] },
  't细胞': { exact: ['t cell', 't-cell', 't_cell', 'tcell'], related: ['cd8', 'cd4', 'cytotoxic', 'lymphocyte'] },
  'b细胞': { exact: ['b cell', 'b-cell', 'b_cell', 'bcell'], related: ['plasma cell', 'lymphocyte'] },
  'nk细胞': { exact: ['nk cell', 'natural killer'], related: ['nk', 'killer', 'lymphocyte'] },
  '红细胞': { exact: ['erythrocyte', 'red blood cell'], related: ['rbc', 'blood'] },
  '血小板': { exact: ['platelet', 'thrombocyte'], related: [] },
  '血管': { exact: ['blood vessel', 'vessel'], related: ['artery', 'vein', 'capillary', 'endothelial', 'vascular'] },
  '内皮细胞': { exact: ['endothelial cell', 'endothelial'], related: ['endothelium', 'vessel'] },
  '上皮细胞': { exact: ['epithelial cell', 'epithelial'], related: ['epithelium'] },
  '成纤维细胞': { exact: ['fibroblast'], related: ['caf', 'stroma'] },
  '神经元': { exact: ['neuron'], related: ['nerve', 'axon', 'synapse', 'brain'] },
  '大脑': { exact: ['brain'], related: ['cerebrum', 'cortex', 'neuro'] },
  '脑': { exact: ['brain'], related: ['neuro', 'cortex'] },
  '心脏': { exact: ['heart'], related: ['cardiac', 'cardiovascular'] },
  '心': { exact: ['heart'], related: ['cardiac'] },
  '肺': { exact: ['lung', 'lungs'], related: ['pulmonary', 'alveoli', 'respiratory'] },
  '肝': { exact: ['liver'], related: ['hepatic', 'hepatocyte'] },
  '肝脏': { exact: ['liver'], related: ['hepatic', 'hepatocyte'] },
  '肾': { exact: ['kidney'], related: ['renal', 'nephron'] },
  '肾脏': { exact: ['kidney'], related: ['renal', 'nephron'] },
  '肠': { exact: ['intestine', 'gut', 'colon'], related: ['bowel', 'villi', 'digestive'] },
  '胃': { exact: ['stomach'], related: ['gastric'] },
  '胰腺': { exact: ['pancreas'], related: ['pancreatic', 'islet'] },
  '脾': { exact: ['spleen'], related: ['splenic'] },
  '淋巴结': { exact: ['lymph node'], related: ['lymph', 'lymphatic'] },
  '皮肤': { exact: ['skin'], related: ['dermis', 'epidermis'] },
  '肌肉': { exact: ['muscle'], related: ['myocyte', 'skeletal'] },
  '脂肪': { exact: ['adipose', 'adipocyte', 'fat'], related: [] },
  '小鼠': { exact: ['mouse', 'lab mouse', 'mice'], related: ['murine', 'rodent'] },
  '大鼠': { exact: ['rat'], related: ['rodent'] },
  '人体': { exact: ['human', 'human body'], related: ['person', 'patient', 'anatomy'] },
  '患者': { exact: ['patient', 'human'], related: ['person'] },
  '病毒': { exact: ['virus', 'virion'], related: ['viral', 'coronavirus', 'hiv', 'phage'] },
  '细菌': { exact: ['bacteria', 'bacterium'], related: ['bacillus', 'coccus', 'microbe', 'ecoli'] },
  '抗体': { exact: ['antibody', 'igg'], related: ['immunoglobulin', 'fab'] },
  '受体': { exact: ['receptor'], related: ['gpcr', 'rtk', 'tcr', 'car', 'channel'] },
  '通道': { exact: ['channel', 'ion channel', 'pore'], related: ['transporter', 'pump', 'gap junction', 'connexin'] },
  '蛋白': { exact: ['protein'], related: ['enzyme', 'kinase', 'peptide', 'complex'] },
  '酶': { exact: ['enzyme'], related: ['kinase', 'protease'] },
  '基因': { exact: ['gene', 'dna'], related: ['rna', 'mrna', 'chromosome', 'crispr', 'plasmid'] },
  '双螺旋': { exact: ['dna', 'double helix'], related: ['helix', 'nucleic'] },
  '质粒': { exact: ['plasmid'], related: ['vector', 'dna'] },
  '疫苗': { exact: ['vaccine'], related: ['syringe', 'lnp', 'nanoparticle'] },
  '纳米粒': { exact: ['nanoparticle'], related: ['liposome', 'lnp', 'micelle'] },
  '药物': { exact: ['drug', 'pill', 'capsule'], related: ['molecule', 'compound', 'medicine', 'chemotherapy'] },
  '注射器': { exact: ['syringe'], related: ['needle', 'injection'] },
  '培养皿': { exact: ['petri dish', 'culture dish', 'dish'], related: ['plate', 'well', 'flask'] },
  '试管': { exact: ['test tube', 'microtube', 'tube'], related: ['eppendorf', 'falcon', 'centrifuge'] },
  '移液枪': { exact: ['pipette', 'micropipette'], related: ['pipet'] },
  '显微镜': { exact: ['microscope'], related: ['microscopy', 'confocal', 'lens'] },
  '测序': { exact: ['sequencer', 'sequencing'], related: ['ngs', 'illumina', 'rna seq'] },
  '流式': { exact: ['flow cytometer', 'flow cytometry'], related: ['facs', 'cytometer'] },
  '质谱': { exact: ['mass spectrometer', 'mass spec'], related: ['spectrometer', 'hplc'] },
  '切片': { exact: ['histology', 'tissue section', 'slide'], related: ['section', 'biopsy'] },
  '箭头': { exact: ['arrow'], related: ['pathway'] },
  '凋亡': { exact: ['apoptosis', 'apoptotic'], related: ['death', 'bleb'] },
  '铁死亡': { exact: ['ferroptosis'], related: ['iron', 'lipid', 'ros', 'mitochondria'] },
  '自噬': { exact: ['autophagy', 'autophagosome'], related: ['lysosome'] },
};

const EN_PHRASE_ALIASES = {
  't cell': ['t cell', 't-cell', 't_cell', 'tcell', 't lymphocyte'],
  't-cell': ['t cell', 't-cell', 't_cell', 'tcell', 't lymphocyte'],
  'tcell': ['t cell', 't-cell', 't_cell', 'tcell', 't lymphocyte'],
  'b cell': ['b cell', 'b-cell', 'b_cell', 'bcell', 'b lymphocyte'],
  'b-cell': ['b cell', 'b-cell', 'b_cell', 'bcell', 'b lymphocyte'],
  'bcell': ['b cell', 'b-cell', 'b_cell', 'bcell', 'b lymphocyte'],
  'nk cell': ['nk cell', 'natural killer', 'nk-cell', 'nk_cell'],
  'nk-cell': ['nk cell', 'natural killer', 'nk-cell', 'nk_cell'],
  'nk': ['nk cell', 'natural killer', 'nk'],
  'dc': ['dendritic cell', 'dendritic'],
  'er': ['endoplasmic reticulum'],
  'tam': ['macrophage', 'tumor associated macrophage'],
};

const EN_SYNONYMS = {
  tumor: ['tumour', 'cancer', 'carcinoma', 'oncology', 'neoplasm'],
  cancer: ['tumor', 'tumour', 'carcinoma', 'oncology'],
  macrophage: ['monocyte', 'phagocyte'],
  mitochondria: ['mitochondrion', 'mito'],
  mitochondrion: ['mitochondria', 'mito'],
  antibody: ['igg', 'immunoglobulin'],
  vessel: ['artery', 'vein', 'capillary', 'vascular', 'blood vessel'],
  mouse: ['mice', 'murine', 'rodent'],
  exosome: ['vesicle', 'extracellular vesicle'],
  dna: ['helix', 'nucleic', 'gene', 'chromosome'],
  rna: ['mrna', 'sirna', 'nucleic'],
  bone: ['femur', 'skeleton', 'osteoblast', 'osteoclast', 'marrow'],
  breast: ['mammary'],
  gut: ['intestine', 'colon', 'bowel'],
  brain: ['cortex', 'cerebrum', 'neuron'],
  lab: ['flask', 'beaker', 'pipette', 'microscope', 'tube', 'centrifuge'],
};

let cachedCatalog = null;
let cachedMtime = 0;
let cachedSourcePath = null;
let cachedIdMap = null;

function normSep(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRe(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasWordMatch(haystack, term) {
  if (!haystack || !term) return false;
  // Require word boundaries for short terms (<= 3 chars, like t, b, dc, nk, er) and multi-word phrases
  if (term.length <= 3 || term.includes(' ')) {
    const re = new RegExp(`(?<![a-z0-9])${escapeRe(term)}(?![a-z0-9])`, 'i');
    return re.test(haystack);
  }
  return haystack.includes(term);
}

export function isShareAlikeLicense(lic) {
  return /BY-SA/i.test(String(lic || ''));
}

export function getBundledIndexPath() {
  return join(PKG_ROOT, 'index', 'catalog-index.json.gz');
}

function rebuildIdMap(catalog) {
  const m = new Map();
  for (const a of catalog.assets || []) {
    m.set(a.id, a);
  }
  cachedIdMap = m;
}

export function loadCatalog(force = false) {
  const localPath = getCatalogPath();
  const bundled = getBundledIndexPath();
  const targetPath = existsSync(localPath) ? localPath : (existsSync(bundled) ? bundled : null);

  if (!targetPath) {
    cachedCatalog = { version: 1, updatedAt: null, stats: { total: 0, bySource: {} }, assets: [] };
    cachedIdMap = new Map();
    cachedSourcePath = null;
    cachedMtime = 0;
    return cachedCatalog;
  }

  let mtime = 0;
  try { mtime = statSync(targetPath).mtimeMs; } catch {}

  if (!force && cachedCatalog && cachedSourcePath === targetPath && cachedMtime === mtime) {
    return cachedCatalog;
  }

  if (targetPath === localPath) {
    cachedCatalog = JSON.parse(readFileSync(localPath, 'utf8'));
  } else {
    const raw = gunzipSync(readFileSync(bundled)).toString('utf8');
    cachedCatalog = JSON.parse(raw);
  }
  cachedSourcePath = targetPath;
  cachedMtime = mtime;
  rebuildIdMap(cachedCatalog);
  return cachedCatalog;
}

export function updateCatalogAssetMeta(id, patch) {
  const rec = getAssetById(id);
  if (!rec || !patch) return null;
  if (patch.aspect !== undefined) rec.aspect = patch.aspect;
  if (patch.hasRaster !== undefined) rec.hasRaster = patch.hasRaster;
  if (patch.vectorStatus !== undefined) rec.vectorStatus = patch.vectorStatus;
  if (patch.viewBox !== undefined) rec.viewBox = patch.viewBox;
  return rec;
}

export function writeBundledIndex(assets, outPath = getBundledIndexPath()) {
  const bySource = {};
  const byCategory = {};
  const byLicense = {};
  let verifiedVector = 0;
  let unverified = 0;
  const slim = assets.map((a) => {
    bySource[a.source] = (bySource[a.source] || 0) + 1;
    byCategory[a.category] = (byCategory[a.category] || 0) + 1;
    const lic = String(a.license || 'UNKNOWN').toUpperCase();
    byLicense[lic] = (byLicense[lic] || 0) + 1;
    const status = a.vectorStatus || (a.hasRaster === true ? 'hybrid' : (a.hasRaster === false && a.bytes > 0 ? 'verified-vector' : 'unverified'));
    if (status === 'verified-vector') verifiedVector++;
    else if (status === 'unverified') unverified++;
    return {
      id: a.id,
      source: a.source,
      name: a.name,
      category: a.category,
      author: a.author,
      license: a.license,
      attribution: a.attribution,
      file: a.file,
      remoteUrl: a.remoteUrl,
      aspect: a.aspect ?? null,
      hasRaster: a.hasRaster ?? null,
      vectorStatus: status,
      tags: a.tags,
      description: a.description,
    };
  });
  const payload = {
    version: 2,
    updatedAt: new Date().toISOString(),
    mode: 'lazy-remote-index',
    stats: { total: slim.length, verifiedVector, unverified, bySource, byCategory, byLicense },
    assets: slim,
  };
  const tmp = `${outPath}.${process.pid}.tmp`;
  writeFileSync(tmp, gzipSync(JSON.stringify(payload), { level: 9 }));
  renameSync(tmp, outPath);
  return payload.stats;
}

export function saveCatalog(assets, meta = {}) {
  const bySource = {};
  const byCategory = {};
  const byLicense = {};
  let verifiedVector = 0;
  let unverified = 0;
  for (const a of assets) {
    bySource[a.source] = (bySource[a.source] || 0) + 1;
    byCategory[a.category] = (byCategory[a.category] || 0) + 1;
    const lic = String(a.license || 'UNKNOWN').toUpperCase();
    byLicense[lic] = (byLicense[lic] || 0) + 1;
    const status = a.vectorStatus || (a.hasRaster === true ? 'hybrid' : (a.hasRaster === false && a.bytes > 0 ? 'verified-vector' : 'unverified'));
    if (status === 'verified-vector') verifiedVector++;
    else if (status === 'unverified') unverified++;
  }
  const catalog = {
    version: 2,
    updatedAt: new Date().toISOString(),
    stats: {
      total: assets.length,
      verifiedVector,
      unverified,
      bySource,
      byCategory,
      byLicense,
    },
    ...meta,
    assets,
  };
  const dest = getCatalogPath();
  const tmp = `${dest}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(catalog, null, 2), 'utf8');
  renameSync(tmp, dest);
  cachedCatalog = catalog;
  cachedSourcePath = dest;
  try { cachedMtime = statSync(dest).mtimeMs; } catch { cachedMtime = Date.now(); }
  rebuildIdMap(catalog);
  return catalog;
}

function expandQuery(query) {
  const raw = String(query || '').trim().toLowerCase();
  const normalized = normSep(raw);
  const exactPhrases = new Set();
  const primary = new Set();
  const expanded = new Set();

  if (normalized) exactPhrases.add(normalized);

  // Check whole-query biomedical phrase aliases (e.g. "T-cell", "B cell", "DC", "NK")
  if (EN_PHRASE_ALIASES[raw] || EN_PHRASE_ALIASES[normalized]) {
    const aliases = EN_PHRASE_ALIASES[raw] || EN_PHRASE_ALIASES[normalized];
    for (const a of aliases) {
      exactPhrases.add(normSep(a));
    }
  }

  // Match Chinese phrases (longest first)
  const zhKeys = Object.keys(ZH_TO_EN).sort((a, b) => b.length - a.length);
  let remaining = raw;
  let matchedZh = false;
  for (const k of zhKeys) {
    if (remaining.includes(k)) {
      matchedZh = true;
      const entry = ZH_TO_EN[k];
      for (const en of entry.exact) {
        const ne = normSep(en);
        exactPhrases.add(ne);
        primary.add(ne);
      }
      for (const rel of entry.related) {
        expanded.add(normSep(rel));
      }
      remaining = remaining.replaceAll(k, ' ');
    }
  }

  // Split remaining Latin/numeric tokens cleanly (avoid single-letter noise when exact phrase alias already handles it)
  const latinTokens = normSep(remaining).split(' ').filter(Boolean);
  const hasCompoundAlias = Boolean(EN_PHRASE_ALIASES[raw] || EN_PHRASE_ALIASES[normalized]);
  for (const tok of latinTokens) {
    if (tok.length >= 2) {
      if (!hasCompoundAlias) {
        primary.add(tok);
      } else {
        expanded.add(tok);
      }
      if (EN_PHRASE_ALIASES[tok]) {
        for (const a of EN_PHRASE_ALIASES[tok]) exactPhrases.add(normSep(a));
      }
      if (EN_SYNONYMS[tok]) {
        for (const syn of EN_SYNONYMS[tok]) expanded.add(normSep(syn));
      }
      if (tok.endsWith('s') && tok.length > 3) expanded.add(tok.slice(0, -1));
      else if (tok.length > 3) expanded.add(tok + 's');
    } else if (tok.length === 1 && !hasCompoundAlias && !matchedZh) {
      primary.add(tok);
    }
  }

  return {
    raw,
    normalized,
    exactPhrases: [...exactPhrases].filter(Boolean),
    primary: [...primary].filter(Boolean),
    expanded: [...expanded].filter((t) => t && !exactPhrases.has(t) && !primary.has(t)),
  };
}

export function searchCatalog(query, opts = {}) {
  const {
    source,
    category,
    license,
    pureVectorOnly = true,
    includeShareAlike = false,
    limit = 24,
    offset = 0,
  } = opts;

  const catalog = loadCatalog();
  const { raw, normalized, exactPhrases, primary, expanded } = expandQuery(query);
  const srcFilter = source ? String(source).toLowerCase() : null;
  const catFilter = category ? String(category).toLowerCase() : null;
  const licFilter = license ? String(license).toLowerCase() : null;

  let excludedShareAlike = 0;
  const scored = [];
  for (const item of catalog.assets) {
    if (pureVectorOnly && item.hasRaster === true) continue;
    if (!includeShareAlike && !licFilter && isShareAlikeLicense(item.license)) {
      excludedShareAlike++;
      continue;
    }
    if (srcFilter && item.source.toLowerCase() !== srcFilter) continue;
    if (catFilter && !item.category.toLowerCase().includes(catFilter)) continue;
    if (licFilter && !String(item.license || '').toLowerCase().includes(licFilter)) continue;

    if (!raw) {
      scored.push({ item, score: 1 });
      continue;
    }

    const nameNorm = normSep(item.name);
    const idLow = (item.id || '').toLowerCase();
    const idNorm = normSep(idLow);
    const catNorm = normSep(item.category);
    const tagNorm = normSep((item.tags || []).join(' '));
    const descNorm = normSep(item.description);
    const fullNorm = `${idNorm} ${nameNorm} ${catNorm} ${tagNorm} ${descNorm}`;

    let score = 0;
    if (nameNorm === normalized || idLow === raw) {
      score += 120;
    }

    // Exact phrase & exact biomedical translation hits (highest priority)
    let exactHit = false;
    for (const ph of exactPhrases) {
      if (nameNorm === ph) {
        score += 100;
        exactHit = true;
      } else if (hasWordMatch(nameNorm, ph)) {
        score += 65;
        exactHit = true;
      } else if (hasWordMatch(tagNorm, ph) || hasWordMatch(idNorm, ph)) {
        score += 36;
        exactHit = true;
      } else if (hasWordMatch(descNorm, ph)) {
        score += 18;
      }
    }

    // Individual primary terms (with word boundary enforcement for short terms)
    let primaryHits = 0;
    for (const tok of primary) {
      if (nameNorm === tok) { score += 55; primaryHits++; }
      else if (hasWordMatch(nameNorm, tok)) { score += 28; primaryHits++; }
      else if (hasWordMatch(tagNorm, tok)) { score += 16; primaryHits++; }
      else if (hasWordMatch(catNorm, tok)) { score += 12; primaryHits++; }
      else if (hasWordMatch(descNorm, tok)) { score += 7; primaryHits++; }
    }

    // Related / synonym hits (capped lower than exact translations so Macrophage beats Monocyte)
    let expScore = 0;
    for (const syn of expanded) {
      if (nameNorm === syn) expScore = Math.max(expScore, 14);
      else if (hasWordMatch(nameNorm, syn)) expScore = Math.max(expScore, 10);
      else if (hasWordMatch(fullNorm, syn)) expScore = Math.max(expScore, 5);
    }
    score += expScore;

    if (score > 0) {
      if (primary.length > 1 && primaryHits >= primary.length) score += 22;
      if (exactHit) score += 15;
      // Gentle tie-break bonus favoring curated medical art
      if (item.source === 'niaid-bioart') score += 3;
      else if (item.source === 'bioicons') score += 2.5;
      else if (item.source === 'togotv') score += 2;
      else if (item.source === 'reactome') score += 1.5;
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.item.name.length - b.item.name.length || a.item.name.localeCompare(b.item.name));
  const totalMatches = scored.length;
  const slice = scored.slice(offset, offset + limit).map(({ item, score }) => ({
    ...item,
    vectorStatus: item.vectorStatus || (item.hasRaster === true ? 'hybrid' : 'unverified'),
    score: +score.toFixed(1),
  }));

  return {
    query,
    expandedTerms: { exact: exactPhrases, primary, expanded: expanded.slice(0, 12) },
    totalCatalog: catalog.stats?.total || 0,
    excludedShareAlike,
    totalMatches,
    returned: slice.length,
    items: slice,
  };
}

export function getAssetById(id) {
  loadCatalog();
  return cachedIdMap ? (cachedIdMap.get(id) || null) : null;
}
