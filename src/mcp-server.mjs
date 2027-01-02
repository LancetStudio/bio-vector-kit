#!/usr/bin/env node
// Zero-dependency standard Model Context Protocol (MCP) stdio server for bio-vector-kit.
// Works natively with T3 Code (Gemini & Codex), Claude Code, Gemini CLI, Cursor, and any MCP host.
// All protocol traffic uses newline-delimited JSON-RPC 2.0 on stdout; logs strictly go to stderr.

import { spawnSync } from 'node:child_process';

// Automatically enable Node 24 built-in env proxy support for fetch() when HTTP(S)_PROXY is set
if (
  (process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy) &&
  process.env.NODE_USE_ENV_PROXY !== '1' &&
  !process.execArgv.includes('--use-env-proxy')
) {
  const res = spawnSync(process.execPath, ['--use-env-proxy', ...process.argv.slice(1)], {
    stdio: 'inherit',
    env: { ...process.env, NODE_USE_ENV_PROXY: '1' },
  });
  process.exit(res.status ?? 0);
}

import { handleJsonRpcMessage } from './mcp-core.mjs';

function sendMsg(obj) {
  if (obj) process.stdout.write(JSON.stringify(obj) + '\n');
}

async function processMessage(msg) {
  const reply = await handleJsonRpcMessage(msg, { remote: false });
  sendMsg(reply);
}

// Robust stdin framing supporting both newline-delimited JSON and Content-Length headers
let buffer = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buffer += chunk;
  while (true) {
    const trimmed = buffer.trimStart();
    if (!trimmed) { buffer = ''; break; }
    if (trimmed.startsWith('Content-Length:')) {
      const headerEnd = buffer.indexOf('\r\n\r\n');
      if (headerEnd === -1) break;
      const header = buffer.slice(0, headerEnd);
      const m = header.match(/Content-Length:\s*(\d+)/i);
      if (!m) { buffer = buffer.slice(headerEnd + 4); continue; }
      const len = Number(m[1]);
      const bodyStart = headerEnd + 4;
      if (Buffer.byteLength(buffer.slice(bodyStart), 'utf8') < len) break;
      const body = buffer.slice(bodyStart, bodyStart + len);
      buffer = buffer.slice(bodyStart + len);
      try {
        void processMessage(JSON.parse(body));
      } catch (e) {
        console.error('[bio-vector-kit mcp] JSON parse error:', e.message);
      }
    } else {
      const nl = buffer.indexOf('\n');
      if (nl === -1) break;
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line) continue;
      try {
        void processMessage(JSON.parse(line));
      } catch (e) {
        console.error('[bio-vector-kit mcp] Line parse error:', e.message);
      }
    }
  }
});

process.stdin.on('end', () => {
  process.exit(0);
});
