// Environment diagnostics (`biofig doctor`) and automated multi-client AI setup (`biofig setup`).
// Supports Claude Code, OpenAI Codex CLI, Cursor, Claude Desktop, VS Code, Windsurf, and generic Agent Skills.

import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { findChrome, findSchematicFoundation, getAssetsDir, getDataHome, PKG_ROOT } from './paths.mjs';
import { loadCatalog } from './catalog.mjs';

function which(cmd) {
  try {
    const tool = process.platform === 'win32' ? 'where' : 'which';
    return execFileSync(tool, [cmd], { stdio: 'pipe', encoding: 'utf8' }).trim().split(/\r?\n/)[0];
  } catch {
    return null;
  }
}

export function runDoctor() {
  const nodeVer = process.versions.node;
  const nodeMajor = Number(nodeVer.split('.')[0]);
  let chromePath = null;
  let chromeError = null;
  try {
    chromePath = findChrome();
  } catch (e) {
    chromeError = e.message;
  }
  const cat = loadCatalog(true);
  const gitPath = which('git');
  const claudeCli = which('claude');
  const codexCli = which('codex');
  const geminiCli = which('gemini');
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy || null;

  const checks = [
    { name: 'Node.js (>= 22)', ok: nodeMajor >= 22, detail: `v${nodeVer}` },
    { name: 'Chromium / Chrome / Edge', ok: Boolean(chromePath), detail: chromePath || chromeError },
    { name: 'Bundled/Local SVG Catalog', ok: (cat.stats?.total || 0) > 0, detail: `${cat.stats?.total || 0} indexed vectors (${Object.keys(cat.stats?.bySource || {}).join(', ') || 'none'})` },
    { name: 'git (optional, for bioicons full sync)', ok: Boolean(gitPath), detail: gitPath || 'not found (lazy CDN fetch still works)' },
    { name: 'Companion bio.js foundation (optional)', ok: true, detail: findSchematicFoundation() ? 'detected' : 'not installed (built-in standalone engine active)' },
    { name: 'HTTP(S) Proxy detected', ok: true, detail: proxy || 'direct connection' },
  ];

  return {
    ok: nodeMajor >= 22 && Boolean(chromePath) && (cat.stats?.total || 0) > 0,
    platform: process.platform,
    packageRoot: PKG_ROOT,
    dataHome: getDataHome(),
    assetsDir: getAssetsDir(),
    detectedAgents: {
      claudeCode: Boolean(claudeCli),
      codexCli: Boolean(codexCli),
      geminiCli: Boolean(geminiCli),
      cursorConfig: existsSync(join(homedir(), '.cursor')),
      claudeDesktop: existsSync(getClaudeDesktopConfigPath()),
    },
    checks,
  };
}

function getClaudeDesktopConfigPath() {
  if (process.platform === 'darwin') {
    return join(homedir(), 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json');
  }
  if (process.platform === 'win32') {
    return join(process.env.APPDATA || join(homedir(), 'AppData', 'Roaming'), 'Claude', 'claude_desktop_config.json');
  }
  return join(homedir(), '.config', 'Claude', 'claude_desktop_config.json');
}

function mergeMcpJsonFile(filePath, serverEntry, { dryRun = false } = {}) {
  let obj = {};
  let existed = false;
  if (existsSync(filePath)) {
    existed = true;
    obj = JSON.parse(readFileSync(filePath, 'utf8'));
  }
  if (!obj.mcpServers || typeof obj.mcpServers !== 'object') obj.mcpServers = {};
  obj.mcpServers['bio-vector-kit'] = serverEntry;
  if (!dryRun) {
    mkdirSync(dirname(filePath), { recursive: true });
    if (existed) {
      copyFileSync(filePath, `${filePath}.bak`);
    }
    writeFileSync(filePath, JSON.stringify(obj, null, 2) + '\n', 'utf8');
  }
  return { filePath, updated: !dryRun, backedUp: existed && !dryRun };
}

function installSkillTo(targetDir, { dryRun = false } = {}) {
  const src = join(PKG_ROOT, 'skills', 'biorender-vector-composer', 'SKILL.md');
  const destDir = join(targetDir, 'biorender-vector-composer');
  const dest = join(destDir, 'SKILL.md');
  if (!dryRun) {
    mkdirSync(destDir, { recursive: true });
    copyFileSync(src, dest);
  }
  return { dest, installed: !dryRun };
}

export function runSetup({ client = 'auto', dryRun = false } = {}) {
  const mcpServerPath = join(PKG_ROOT, 'src', 'mcp-server.mjs');
  const serverEntry = {
    command: process.execPath,
    args: ['--use-env-proxy', mcpServerPath],
  };

  const actions = [];
  const manualHints = [];
  const home = homedir();
  const targets = client === 'auto' || client === 'all'
    ? ['skills', 'claude-code', 'codex', 'cursor', 'claude-desktop']
    : client.split(',').map((s) => s.trim().toLowerCase());

  // 1. Install portable Agent Skill to standard discovery folders (~/.agents/skills & ~/.claude/skills)
  if (targets.includes('skills') || targets.includes('claude-code') || targets.includes('codex') || targets.includes('cursor')) {
    actions.push({ step: 'skill (~/.agents/skills)', ...installSkillTo(join(home, '.agents', 'skills'), { dryRun }) });
    if (existsSync(join(home, '.claude')) || targets.includes('claude-code')) {
      actions.push({ step: 'skill (~/.claude/skills)', ...installSkillTo(join(home, '.claude', 'skills'), { dryRun }) });
    }
  }

  // 2. Claude Code CLI
  if (targets.includes('claude-code')) {
    const claude = which('claude');
    if (claude) {
      if (!dryRun) {
        try {
          execFileSync(claude, ['mcp', 'add', '-s', 'user', 'bio-vector-kit', '--', process.execPath, '--use-env-proxy', mcpServerPath], { stdio: 'pipe' });
          actions.push({ step: 'claude-code mcp', registered: true });
        } catch (e) {
          manualHints.push(`claude mcp add -s user bio-vector-kit -- node --use-env-proxy "${mcpServerPath}"`);
          actions.push({ step: 'claude-code mcp', registered: false, note: e.message });
        }
      } else {
        actions.push({ step: 'claude-code mcp', dryRun: true, command: `claude mcp add -s user bio-vector-kit -- ${process.execPath} --use-env-proxy ${mcpServerPath}` });
      }
    } else if (client !== 'auto') {
      manualHints.push(`claude mcp add -s user bio-vector-kit -- node --use-env-proxy "${mcpServerPath}"`);
    }
  }

  // 3. OpenAI Codex CLI
  if (targets.includes('codex')) {
    const codex = which('codex');
    if (codex) {
      if (!dryRun) {
        try {
          execFileSync(codex, ['mcp', 'add', 'bio-vector-kit', '--', process.execPath, '--use-env-proxy', mcpServerPath], { stdio: 'pipe' });
          actions.push({ step: 'codex mcp', registered: true });
        } catch (e) {
          manualHints.push(`codex mcp add bio-vector-kit -- node --use-env-proxy "${mcpServerPath}"`);
          actions.push({ step: 'codex mcp', registered: false, note: e.message });
        }
      } else {
        actions.push({ step: 'codex mcp', dryRun: true, command: `codex mcp add bio-vector-kit -- ${process.execPath} --use-env-proxy ${mcpServerPath}` });
      }
    } else if (client !== 'auto') {
      manualHints.push(`codex mcp add bio-vector-kit -- node --use-env-proxy "${mcpServerPath}"`);
    }
  }

  // 4. Cursor (~/.cursor/mcp.json)
  if (targets.includes('cursor') && (client !== 'auto' || existsSync(join(home, '.cursor')))) {
    const cursorCfg = join(home, '.cursor', 'mcp.json');
    actions.push({ step: 'cursor mcp', ...mergeMcpJsonFile(cursorCfg, serverEntry, { dryRun }) });
  }

  // 5. Claude Desktop
  const desktopCfg = getClaudeDesktopConfigPath();
  if (targets.includes('claude-desktop') && (client !== 'auto' || existsSync(dirname(desktopCfg)))) {
    actions.push({ step: 'claude-desktop mcp', ...mergeMcpJsonFile(desktopCfg, serverEntry, { dryRun }) });
  }

  return {
    dryRun,
    mcpServer: serverEntry,
    actions,
    manualHints,
  };
}
