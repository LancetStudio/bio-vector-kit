import { existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const PKG_ROOT = resolve(__dirname, '..');

/**
 * Local home for synced SVG assets and search catalog.
 * Kept outside the git repository so the repo stays lightweight and 100% license-clean.
 */
export function getDataHome() {
  const p = process.env.BIO_VECTOR_HOME
    ? resolve(process.env.BIO_VECTOR_HOME)
    : join(homedir(), '.bio-vector-kit');
  mkdirSync(p, { recursive: true });
  return p;
}

export function getAssetsDir() {
  const p = join(getDataHome(), 'assets');
  mkdirSync(p, { recursive: true });
  return p;
}

export function getRawDir() {
  const p = process.env.BIO_VECTOR_RAW_DIR
    ? resolve(process.env.BIO_VECTOR_RAW_DIR)
    : join(getDataHome(), 'raw');
  mkdirSync(p, { recursive: true });
  return p;
}

export function getCatalogPath() {
  return join(getDataHome(), 'catalog.json');
}

export function getThemesPath() {
  return join(PKG_ROOT, 'palettes', 'themes.json');
}

/**
 * Auto-detect companion schematic-figure foundation (optional, enhances bio.js primitives & check.mjs).
 */
export function findSchematicFoundation() {
  const candidates = [
    process.env.BIO_VECTOR_FOUNDATION,
    join(homedir(), '.t3', 'skills', 'sci-figure', 'schematic-figure', 'foundation'),
    join(homedir(), '.claude', 'skills', 'schematic-figure', 'foundation'),
    join(PKG_ROOT, 'vendor', 'foundation'),
  ].filter(Boolean);
  for (const c of candidates) {
    const r = resolve(c);
    if (existsSync(join(r, 'engine', 'lib.js'))) return r;
  }
  return null;
}

export function findChrome() {
  if (process.env.CHROME && existsSync(process.env.CHROME)) return process.env.CHROME;
  const pf = [
    process.env.PROGRAMFILES,
    process.env['PROGRAMFILES(X86)'],
    process.env.LOCALAPPDATA,
    'C:/Program Files',
    'C:/Program Files (x86)',
  ].filter(Boolean);
  const cands = [
    ...pf.flatMap((p) => [
      `${p}/Google/Chrome/Application/chrome.exe`,
      `${p}/Microsoft/Edge/Application/msedge.exe`,
      `${p}/Chromium/Application/chrome.exe`,
    ]),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    ...(process.env.PLAYWRIGHT_BROWSERS_PATH
      ? [`${process.env.PLAYWRIGHT_BROWSERS_PATH}/chromium`]
      : []),
  ];
  const dirs = (process.env.PATH || '').split(process.platform === 'win32' ? ';' : ':');
  for (const n of [
    'google-chrome',
    'google-chrome-stable',
    'chromium',
    'chromium-browser',
    'microsoft-edge',
  ]) {
    for (const d of dirs) cands.push(join(d, n));
  }
  const hit = cands.find((c) => {
    try {
      return existsSync(c);
    } catch {
      return false;
    }
  });
  if (!hit) {
    throw new Error(
      'No Chromium browser found (Chrome, Chromium, or Edge). Install one or set CHROME=/path/to/chrome.'
    );
  }
  return hit;
}
