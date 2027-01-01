// Fast zero-dependency bilingual (Chinese + English) biomedical SVG catalog search engine.
// Supports Chinese-to-English biomedical concept expansion, synonym expansion,
// source/category/license filtering, pure-vector preference, and aspect-ratio matching.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { getCatalogPath, PKG_ROOT } from './paths.mjs';

// High-frequency biomedical Chinese -> English search expansion dictionary
const ZH_TO_EN = {
  '细胞': ['cell', 'cells'],
  '细胞膜': ['membrane', 'bilayer', 'phospholipid', 'lipid'],
  '磷脂': ['phospholipid', 'bilayer', 'lipid', 'membrane'],
  '细胞核': ['nucleus', 'nuclear', 'chromatin'],
  '线粒体': ['mitochondria', 'mitochondrion'],
  '内质网': ['endoplasmic', 'reticulum', 'er'],
  '高尔基体': ['golgi'],
  '溶酶体': ['lysosome'],
  '外泌体': ['exosome', 'vesicle', 'extracellular'],
  '囊泡': ['vesicle', 'endosome', 'exosome', 'mvb'],
  '核糖体': ['ribosome'],
  '肿瘤': ['tumor', 'tumour', 'cancer', 'carcinoma', 'oncology', 'neoplasm'],
  '癌': ['cancer', 'tumor', 'carcinoma', 'oncology'],
  '乳腺': ['breast', 'mammary'],
  '骨': ['bone', 'femur', 'skeleton', 'osteoblast', 'osteoclast', 'marrow'],
  '骨髓': ['bone', 'marrow', 'hematopoietic'],
  '成骨细胞': ['osteoblast', 'bone', 'osteocyte'],
  '破骨细胞': ['osteoclast', 'bone'],
  '免疫': ['immune', 'immunology', 'leukocyte', 'lymphocyte'],
  '巨噬细胞': ['macrophage', 'monocyte', 'phagocyte'],
  '树突状细胞': ['dendritic', 'dc', 'apc'],
  '中性粒细胞': ['neutrophil', 'granulocyte'],
  '淋巴细胞': ['lymphocyte', 't_cell', 'b_cell', 't-cell', 'b-cell'],
  't细胞': ['t_cell', 't-cell', 'tcell', 'lymphocyte', 'cd8', 'cd4', 'cytotoxic'],
  'b细胞': ['b_cell', 'b-cell', 'bcell', 'plasma', 'lymphocyte'],
  'nk细胞': ['nk', 'natural_killer', 'killer', 'lymphocyte'],
  '红细胞': ['erythrocyte', 'red_blood', 'rbc', 'blood'],
  '血小板': ['platelet', 'thrombocyte'],
  '血管': ['vessel', 'blood_vessel', 'artery', 'vein', 'capillary', 'endothelial', 'vascular'],
  '内皮细胞': ['endothelial', 'endothelium', 'vessel'],
  '上皮细胞': ['epithelial', 'epithelium'],
  '成纤维细胞': ['fibroblast', 'caf', 'stroma'],
  '神经元': ['neuron', 'nerve', 'axon', 'synapse', 'brain'],
  '大脑': ['brain', 'cerebrum', 'cortex', 'neuro'],
  '脑': ['brain', 'neuro', 'cortex'],
  '心脏': ['heart', 'cardiac', 'cardiovascular'],
  '心': ['heart', 'cardiac'],
  '肺': ['lung', 'lungs', 'pulmonary', 'alveoli', 'respiratory'],
  '肝': ['liver', 'hepatic', 'hepatocyte'],
  '肝脏': ['liver', 'hepatic', 'hepatocyte'],
  '肾': ['kidney', 'renal', 'nephron'],
  '肾脏': ['kidney', 'renal', 'nephron'],
  '肠': ['intestine', 'gut', 'colon', 'bowel', 'villi', 'digestive'],
  '胃': ['stomach', 'gastric'],
  '胰腺': ['pancreas', 'pancreatic', 'islet'],
  '脾': ['spleen', 'splenic'],
  '淋巴结': ['lymph_node', 'lymph', 'lymphatic'],
  '皮肤': ['skin', 'dermis', 'epidermis'],
  '肌肉': ['muscle', 'myocyte', 'skeletal'],
  '脂肪': ['adipose', 'adipocyte', 'fat'],
  '小鼠': ['mouse', 'mice', 'murine', 'rodent'],
  '大鼠': ['rat', 'rodent'],
  '人体': ['human', 'body', 'person', 'patient', 'anatomy'],
  '患者': ['patient', 'human', 'person'],
  '病毒': ['virus', 'viral', 'virion', 'coronavirus', 'hiv', 'phage'],
  '细菌': ['bacteria', 'bacterium', 'bacillus', 'coccus', 'microbe', 'ecoli'],
  '抗体': ['antibody', 'igg', 'immunoglobulin', 'fab'],
  '受体': ['receptor', 'gpcr', 'rtk', 'tcr', 'car', 'channel'],
  '通道': ['channel', 'pore', 'transporter', 'pump', 'gap_junction', 'connexin'],
  '蛋白': ['protein', 'enzyme', 'kinase', 'peptide', 'complex'],
  '酶': ['enzyme', 'kinase', 'protease'],
  '基因': ['gene', 'dna', 'rna', 'mrna', 'chromosome', 'crispr', 'plasmid'],
  '双螺旋': ['dna', 'helix', 'nucleic'],
  '质粒': ['plasmid', 'vector', 'dna'],
  '疫苗': ['vaccine', 'syringe', 'lnp', 'nanoparticle'],
  '纳米粒': ['nanoparticle', 'liposome', 'lnp', 'micelle'],
  '药物': ['drug', 'pill', 'capsule', 'molecule', 'compound', 'medicine', 'chemotherapy'],
  '注射器': ['syringe', 'needle', 'injection'],
  '培养皿': ['petri', 'dish', 'plate', 'well', 'culture', 'flask'],
  '试管': ['tube', 'eppendorf', 'microtube', 'falcon', 'centrifuge'],
  '移液枪': ['pipette', 'pipet', 'micropipette'],
  '显微镜': ['microscope', 'microscopy', 'confocal', 'lens'],
  '测序': ['sequencer', 'sequencing', 'ngs', 'illumina', 'rna-seq'],
  '流式': ['flow', 'cytometer', 'facs'],
  '质谱': ['mass_spec', 'spectrometer', 'ms', 'hplc'],
  '切片': ['section', 'histology', 'slide', 'tissue', 'biopsy'],
  '箭头': ['arrow', 'pathway'],
  '凋亡': ['apoptosis', 'apoptotic', 'death', 'bleb'],
  '铁死亡': ['ferroptosis', 'iron', 'lipid', 'ros', 'mitochondria'],
  '自噬': ['autophagy', 'autophagosome', 'lysosome'],
};

const EN_SYNONYMS = {
  tumor: ['tumour', 'cancer', 'carcinoma', 'oncology', 'neoplasm'],
  cancer: ['tumor', 'tumour', 'carcinoma', 'oncology'],
  tcell: ['t_cell', 't-cell', 'lymphocyte', 'cd8', 'cd4'],
  bcell: ['b_cell', 'b-cell', 'lymphocyte', 'plasma'],
  macrophage: ['monocyte', 'phagocyte', 'm1', 'm2'],
  dc: ['dendritic', 'apc'],
  mitochondria: ['mitochondrion', 'mito'],
  mitochondrion: ['mitochondria', 'mito'],
  antibody: ['igg', 'immunoglobulin', 'ab'],
  vessel: ['artery', 'vein', 'capillary', 'vascular', 'blood'],
  mouse: ['mice', 'murine', 'rodent'],
  exosome: ['vesicle', 'ev', 'mvb'],
  dna: ['helix', 'nucleic', 'gene', 'chromosome'],
  rna: ['mrna', 'sirna', 'nucleic'],
  bone: ['femur', 'skeleton', 'osteoblast', 'osteoclast', 'marrow'],
  breast: ['mammary'],
  gut: ['intestine', 'colon', 'bowel'],
  brain: ['cortex', 'cerebrum', 'neuron', 'neuro'],
  lab: ['flask', 'beaker', 'pipette', 'microscope', 'tube', 'centrifuge'],
};

let cachedCatalog = null;
let cachedMtime = 0;

export function getBundledIndexPath() {
  return join(PKG_ROOT, 'index', 'catalog-index.json.gz');
}

export function loadCatalog(force = false) {
  if (!force && cachedCatalog) return cachedCatalog;
  const localPath = getCatalogPath();
  if (existsSync(localPath)) {
    cachedCatalog = JSON.parse(readFileSync(localPath, 'utf8'));
    return cachedCatalog;
  }
  // Zero-download instant startup: fall back seamlessly to the lightweight bundled URL index!
  const bundled = getBundledIndexPath();
  if (existsSync(bundled)) {
    const raw = gunzipSync(readFileSync(bundled)).toString('utf8');
    cachedCatalog = JSON.parse(raw);
    return cachedCatalog;
  }
  return { version: 1, updatedAt: null, stats: { total: 0, bySource: {} }, assets: [] };
}

export function writeBundledIndex(assets, outPath = getBundledIndexPath()) {
  const bySource = {};
  const byCategory = {};
  let pureVector = 0;
  // Compact schema for minimal repo footprint (~400 KB gzipped for ~9,000 items)
  const slim = assets.map((a) => {
    bySource[a.source] = (bySource[a.source] || 0) + 1;
    byCategory[a.category] = (byCategory[a.category] || 0) + 1;
    if (!a.hasRaster) pureVector++;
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
      aspect: a.aspect ?? 1,
      hasRaster: Boolean(a.hasRaster),
      tags: a.tags,
      description: a.description,
    };
  });
  const payload = {
    version: 1,
    updatedAt: new Date().toISOString(),
    mode: 'lazy-remote-index',
    stats: { total: slim.length, pureVector, bySource, byCategory },
    assets: slim,
  };
  writeFileSync(outPath, gzipSync(JSON.stringify(payload), { level: 9 }));
  return payload.stats;
}

export function saveCatalog(assets, meta = {}) {
  const bySource = {};
  const byCategory = {};
  let pureVector = 0;
  for (const a of assets) {
    bySource[a.source] = (bySource[a.source] || 0) + 1;
    byCategory[a.category] = (byCategory[a.category] || 0) + 1;
    if (!a.hasRaster) pureVector++;
  }
  const catalog = {
    version: 1,
    updatedAt: new Date().toISOString(),
    stats: {
      total: assets.length,
      pureVector,
      bySource,
      byCategory,
    },
    ...meta,
    assets,
  };
  writeFileSync(getCatalogPath(), JSON.stringify(catalog, null, 2), 'utf8');
  cachedCatalog = catalog;
  return catalog;
}

function expandQuery(query) {
  const raw = String(query || '').trim().toLowerCase();
  const primary = new Set();
  const expanded = new Set();

  // Match Chinese phrases (longest first)
  const zhKeys = Object.keys(ZH_TO_EN).sort((a, b) => b.length - a.length);
  let remaining = raw;
  for (const k of zhKeys) {
    if (remaining.includes(k)) {
      primary.add(k);
      for (const en of ZH_TO_EN[k]) primary.add(en);
      remaining = remaining.replaceAll(k, ' ');
    }
  }

  // Split Latin/numeric tokens
  for (const tok of remaining.split(/[\s,;/|_+()[\]-]+/).filter(Boolean)) {
    if (tok.length >= 2 || /^[a-z0-9]$/.test(tok)) {
      primary.add(tok);
      if (EN_SYNONYMS[tok]) {
        for (const syn of EN_SYNONYMS[tok]) expanded.add(syn);
      }
      // Simple singular/plural normalization
      if (tok.endsWith('s') && tok.length > 3) expanded.add(tok.slice(0, -1));
      else if (tok.length > 2) expanded.add(tok + 's');
    }
  }

  return { raw, primary: [...primary], expanded: [...expanded] };
}

export function searchCatalog(query, opts = {}) {
  const {
    source,
    category,
    license,
    pureVectorOnly = true,
    limit = 24,
    offset = 0,
  } = opts;

  const catalog = loadCatalog();
  const { raw, primary, expanded } = expandQuery(query);
  const srcFilter = source ? String(source).toLowerCase() : null;
  const catFilter = category ? String(category).toLowerCase() : null;
  const licFilter = license ? String(license).toLowerCase() : null;

  const scored = [];
  for (const item of catalog.assets) {
    if (pureVectorOnly && item.hasRaster) continue;
    if (srcFilter && item.source.toLowerCase() !== srcFilter) continue;
    if (catFilter && !item.category.toLowerCase().includes(catFilter)) continue;
    if (licFilter && !String(item.license || '').toLowerCase().includes(licFilter)) continue;

    if (!raw) {
      scored.push({ item, score: 1 });
      continue;
    }

    const nameLow = (item.name || '').toLowerCase();
    const idLow = (item.id || '').toLowerCase();
    const catLow = (item.category || '').toLowerCase();
    const tagStr = (item.tags || []).join(' ').toLowerCase();
    const descLow = (item.description || '').toLowerCase();
    const full = `${idLow} ${nameLow} ${catLow} ${tagStr} ${descLow}`;

    let score = 0;
    if (nameLow === raw || idLow === raw) score += 100;
    else if (nameLow.includes(raw)) score += 45;

    let primaryHits = 0;
    for (const tok of primary) {
      if (nameLow === tok) { score += 50; primaryHits++; }
      else if (nameLow.includes(tok)) { score += 24; primaryHits++; }
      else if (tagStr.includes(tok)) { score += 16; primaryHits++; }
      else if (catLow.includes(tok)) { score += 12; primaryHits++; }
      else if (descLow.includes(tok)) { score += 8; primaryHits++; }
    }

    for (const syn of expanded) {
      if (nameLow.includes(syn)) score += 10;
      else if (full.includes(syn)) score += 5;
    }

    if (score > 0) {
      // Bonus when all primary terms match, and slight boost for clean rich medical art
      if (primary.length > 1 && primaryHits >= primary.length) score += 20;
      if (item.source === 'niaid-bioart') score += 4;
      else if (item.source === 'bioicons') score += 3;
      else if (item.source === 'togotv') score += 2.5;
      else if (item.source === 'reactome') score += 2;
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name));
  const totalMatches = scored.length;
  const slice = scored.slice(offset, offset + limit).map(({ item, score }) => ({
    ...item,
    score: +score.toFixed(1),
  }));

  return {
    query,
    expandedTerms: { primary, expanded: expanded.slice(0, 12) },
    totalCatalog: catalog.stats?.total || 0,
    totalMatches,
    returned: slice.length,
    items: slice,
  };
}

export function getAssetById(id) {
  const catalog = loadCatalog();
  return catalog.assets.find((a) => a.id === id) || null;
}
