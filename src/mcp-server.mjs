#!/usr/bin/env node
// Zero-dependency standard Model Context Protocol (MCP) stdio server for bio-vector-kit.
// Works natively with T3 Code (Gemini & Codex), Claude Code, Gemini CLI, Cursor, and any MCP host.
// All protocol traffic uses newline-delimited JSON-RPC 2.0 on stdout (with UTF-8 byte-safe Content-Length compatibility);
// logs strictly go to stderr.

import { spawnSync } from 'node:child_process';

// Dynamically enable built-in env proxy support for fetch() ONLY when supported by the running Node binary
// (Node >= 22.21.0 / >= 24.5.0) and an HTTP(S)_PROXY env var is set.
if (
  (process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy) &&
  process.env.NODE_USE_ENV_PROXY !== '1' &&
  !process.execArgv.includes('--use-env-proxy') &&
  process.allowedNodeEnvironmentFlags?.has('--use-env-proxy')
) {
  const res = spawnSync(process.execPath, ['--use-env-proxy', ...process.argv.slice(1)], {
    stdio: 'inherit',
    env: { ...process.env, NODE_USE_ENV_PROXY: '1' },
  });
  process.exit(res.status ?? 0);
}

import { handleJsonRpcMessage } from './mcp-core.mjs';

const MAX_FRAME_BYTES = 4 * 1024 * 1024; // 4 MB

function sendMsg(obj) {
  if (obj) process.stdout.write(JSON.stringify(obj) + '\n');
}

const inFlight = new Set();
let stdinEnded = false;

function maybeExit() {
  if (stdinEnded && inFlight.size === 0) {
    process.exitCode = 0;
  }
}

function dispatchMessage(rawText) {
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch (e) {
    console.error('[bio-vector-kit mcp] JSON parse error:', e.message);
    sendMsg({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
    return;
  }
  const p = (async () => {
    const reply = await handleJsonRpcMessage(parsed, { remote: false });
    sendMsg(reply);
  })().catch((e) => {
    console.error('[bio-vector-kit mcp] Unhandled dispatch error:', e.message);
  }).finally(() => {
    inFlight.delete(p);
    maybeExit();
  });
  inFlight.add(p);
}

// Byte-accurate stdin framing supporting both standard newline-delimited JSON and LSP-style Content-Length headers
// (safe for multi-byte UTF-8 Chinese characters).
let buf = Buffer.alloc(0);

process.stdin.on('data', (chunk) => {
  const nextChunk = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, 'utf8');
  buf = buf.length === 0 ? nextChunk : Buffer.concat([buf, nextChunk]);

  while (buf.length > 0) {
    // Trim leading whitespace/CR/LF before checking frame type
    let start = 0;
    while (start < buf.length && (buf[start] === 0x20 || buf[start] === 0x09 || buf[start] === 0x0d || buf[start] === 0x0a)) {
      start++;
    }
    if (start > 0) buf = buf.subarray(start);
    if (buf.length === 0) break;

    if (buf.length > MAX_FRAME_BYTES) {
      console.error('[bio-vector-kit mcp] Input frame exceeded 4 MB limit; dropping buffer.');
      buf = Buffer.alloc(0);
      break;
    }

    // Check for Content-Length header (ASCII case-insensitive)
    const headPreview = buf.subarray(0, Math.min(32, buf.length)).toString('ascii');
    if (/^Content-Length:/i.test(headPreview)) {
      const sepIdx = buf.indexOf('\r\n\r\n');
      const sepLen = 4;
      const altIdx = sepIdx === -1 ? buf.indexOf('\n\n') : -1;
      const headerEnd = sepIdx !== -1 ? sepIdx : altIdx;
      const delimLen = sepIdx !== -1 ? sepLen : 2;
      if (headerEnd === -1) break;

      const headerStr = buf.subarray(0, headerEnd).toString('ascii');
      const m = headerStr.match(/Content-Length:\s*(\d+)/i);
      if (!m) {
        buf = buf.subarray(headerEnd + delimLen);
        continue;
      }
      const byteLen = Number(m[1]);
      if (!Number.isFinite(byteLen) || byteLen < 0 || byteLen > MAX_FRAME_BYTES) {
        buf = buf.subarray(headerEnd + delimLen);
        continue;
      }
      const bodyStart = headerEnd + delimLen;
      if (buf.length < bodyStart + byteLen) break;
      const body = buf.subarray(bodyStart, bodyStart + byteLen).toString('utf8');
      buf = buf.subarray(bodyStart + byteLen);
      dispatchMessage(body);
    } else {
      const nl = buf.indexOf(0x0a); // '\n'
      if (nl === -1) break;
      const line = buf.subarray(0, nl).toString('utf8').trim();
      buf = buf.subarray(nl + 1);
      if (!line) continue;
      dispatchMessage(line);
    }
  }
});

process.stdin.on('end', () => {
  stdinEnded = true;
  // Flush any trailing complete line without trailing newline
  const rem = buf.toString('utf8').trim();
  buf = Buffer.alloc(0);
  if (rem && !/^Content-Length:/i.test(rem)) {
    dispatchMessage(rem);
  }
  maybeExit();
});
