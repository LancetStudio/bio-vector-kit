// Environment diagnostics (`biofig doctor`) and automated multi-client AI setup (`biofig setup`).
// Supports Claude Code, OpenAI Codex CLI, Cursor, Claude Desktop, VS Code, Windsurf, and generic Agent Skills.

import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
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

export function redactProxyUrl(raw) {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    const cred = u.username || u.password ? '***@' : '';
    return `${u.protocol}//${cred}${u.host}`;
  } catch {
    return '(configured)';
  }
}

export function runDoctor() {
  const nodeVer = process.versions.node;
  const nodeMajor = Number(nodeVer.split('.')[0]);
  const supportsEnvProxy = Boolean(process.allowedNodeEnvironmentFlags?.has('--use-env-proxy'));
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
  const proxyRaw = process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy || null;

  const checks = [
    { name: 'Node.js (>= 22)', ok: nodeMajor >= 22, detail: `v${nodeVer}${supportsEnvProxy ? ' (env-proxy supported)' : ' (upgrade to >=22.21 or >=24.5 for built-in HTTP_PROXY fetch)'}` },
    { name: 'Chromium / Chrome / Edge', ok: Boolean(chromePath), detail: chromePath || chromeError },
    { name: 'Bundled/Local SVG Catalog', ok: (cat.stats?.total || 0) > 0, detail: `${cat.stats?.total || 0} indexed vectors (${Object.keys(cat.stats?.bySource || {}).join(', ') || 'none'})` },
    { name: 'git (optional, for bioicons full sync)', ok: Boolean(gitPath), detail: gitPath || 'not found (lazy CDN fetch still works)' },
    { name: 'Companion bio.js foundation (optional)', ok: true, detail: findSchematicFoundation() ? 'detected' : 'not installed (built-in standalone engine active)' },
    { name: 'HTTP(S) Proxy detected', ok: true, detail: redactProxyUrl(proxyRaw) || 'direct connection' },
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
    const raw = readFileSync(filePath, 'utf8').trim();
    if (raw) {
      try {
        obj = JSON.parse(raw);
      } catch (e) {
        throw new Error(`Existing MCP config is not valid JSON (${filePath}): ${e.message}. Fix or back it up manually before running biofig setup.`);
      }
    }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    throw new Error(`Existing MCP config root must be a JSON object (${filePath}).`);
  }
  if (!obj.mcpServers || typeof obj.mcpServers !== 'object') obj.mcpServers = {};
  // Preserve any custom user env vars if bio-vector-kit was already configured
  const prevEnv = obj.mcpServers['bio-vector-kit']?.env;
  obj.mcpServers['bio-vector-kit'] = prevEnv && typeof prevEnv === 'object'
    ? { ...serverEntry, env: { ...prevEnv, ...(serverEntry.env || {}) } }
    : serverEntry;

  if (!dryRun) {
    mkdirSync(dirname(filePath), { recursive: true });
    if (existed) {
      const ts = new Date().toISOString().replace(/[:.]/g, '-');
      copyFileSync(filePath, `${filePath}.${ts}.bak`);
    }
    const tmpFile = `${filePath}.${process.pid}.tmp`;
    writeFileSync(tmpFile, JSON.stringify(obj, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
    renameSync(tmpFile, filePath);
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

function isEphemeralNpxPath(p) {
  return /[/\\]_npx[/\\]/i.test(String(p || ''));
}

export function runSetup({ client = 'auto', dryRun = false } = {}) {
  const mcpServerPath = join(PKG_ROOT, 'src', 'mcp-server.mjs');
  // Avoid writing brittle ephemeral _npx cache paths into permanent AI client configs
  // And never hardcode --use-env-proxy (mcp-server.mjs enables it dynamically only when Node supports it)
  const useNpx = isEphemeralNpxPath(PKG_ROOT);
  const serverEntry = useNpx
    ? { command: 'npx', args: ['-y', 'bio-vector-kit'] }
    : { command: process.execPath, args: [mcpServerPath] };
  const cliCmdArgs = useNpx
    ? ['npx', '-y', 'bio-vector-kit']
    : [process.execPath, mcpServerPath];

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
          execFileSync(claude, ['mcp', 'add', '-s', 'user', 'bio-vector-kit', '--', ...cliCmdArgs], { stdio: 'pipe' });
          actions.push({ step: 'claude-code mcp', registered: true });
        } catch (e) {
          manualHints.push(`claude mcp add -s user bio-vector-kit -- npx -y bio-vector-kit`);
          actions.push({ step: 'claude-code mcp', registered: false, note: e.message });
        }
      } else {
        actions.push({ step: 'claude-code mcp', dryRun: true, command: `claude mcp add -s user bio-vector-kit -- ${cliCmdArgs.join(' ')}` });
      }
    } else if (client !== 'auto') {
      manualHints.push(`claude mcp add -s user bio-vector-kit -- npx -y bio-vector-kit`);
    }
  }

  // 3. OpenAI Codex CLI
  if (targets.includes('codex')) {
    const codex = which('codex');
    if (codex) {
      if (!dryRun) {
        try {
          execFileSync(codex, ['mcp', 'add', 'bio-vector-kit', '--', ...cliCmdArgs], { stdio: 'pipe' });
          actions.push({ step: 'codex mcp', registered: true });
        } catch (e) {
          manualHints.push(`codex mcp add bio-vector-kit -- npx -y bio-vector-kit`);
          actions.push({ step: 'codex mcp', registered: false, note: e.message });
        }
      } else {
        actions.push({ step: 'codex mcp', dryRun: true, command: `codex mcp add bio-vector-kit -- ${cliCmdArgs.join(' ')}` });
      }
    } else if (client !== 'auto') {
      manualHints.push(`codex mcp add bio-vector-kit -- npx -y bio-vector-kit`);
    }
  }

  // 4. Cursor (~/.cursor/mcp.json)
  if (targets.includes('cursor') && (client !== 'auto' || existsSync(join(home, '.cursor')))) {
    const cursorCfg = join(home, '.cursor', 'mcp.json');
    try {
      actions.push({ step: 'cursor mcp', ...mergeMcpJsonFile(cursorCfg, serverEntry, { dryRun }) });
    } catch (e) {
      actions.push({ step: 'cursor mcp', updated: false, error: e.message });
    }
  }

  // 5. Claude Desktop
  const desktopCfg = getClaudeDesktopConfigPath();
  if (targets.includes('claude-desktop') && (client !== 'auto' || existsSync(dirname(desktopCfg)))) {
    try {
      actions.push({ step: 'claude-desktop mcp', ...mergeMcpJsonFile(desktopCfg, serverEntry, { dryRun }) });
    } catch (e) {
      actions.push({ step: 'claude-desktop mcp', updated: false, error: e.message });
    }
  }

  return {
    dryRun,
    mcpServer: serverEntry,
    actions,
    manualHints,
  };
}
