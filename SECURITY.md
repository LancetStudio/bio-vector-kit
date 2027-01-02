# Security Policy / 安全政策

## Reporting a Vulnerability / 报告安全漏洞

Please report suspected security vulnerabilities privately to **`support@lancet.studio`** instead of opening a public GitHub issue. Include the version (`bio-vector-kit` & Node.js), deployment mode (local stdio vs. remote HTTP/Docker), and minimal reproduction steps.

如发现疑似安全漏洞或敏感问题，请私信发送至 **`support@lancet.studio`**，勿在公开 Issue 中披露未修复漏洞。来信请附上版本号（`bio-vector-kit` 与 Node.js）、运行模式（本地 stdio 或远程 HTTP/Docker）与最小复现步骤。

## Security Boundaries / 安全边界

- **Remote HTTP Mode (`biofig serve` / Docker)**:
  - Non-loopback bindings require `BIO_VECTOR_API_KEY` (Bearer / `X-API-Key` authentication).
  - Local filesystem parameters (`figPath`, `outDir`) and local-only macOS Illustrator tooling are disabled.
  - Headless Chromium rendering enforces CDP `Fetch.enable` network isolation against SSRF and internal metadata access, bounded concurrency, and hard task timeouts.
- Never commit API tokens, `.env` files, or private figures to this repository.
