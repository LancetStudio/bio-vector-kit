#!/usr/bin/env bash
# One-line installer for bio-vector-kit (https://github.com/LancetStudio/bio-vector-kit)
# Usage: curl -fsSL https://raw.githubusercontent.com/LancetStudio/bio-vector-kit/main/install.sh | bash
set -euo pipefail

REPO_URL="https://github.com/LancetStudio/bio-vector-kit.git"
INSTALL_DIR="${BIO_VECTOR_INSTALL_DIR:-$HOME/.bio-vector-kit/app}"
BIN_DIR="${BIO_VECTOR_BIN_DIR:-$HOME/.local/bin}"

echo "==> Installing bio-vector-kit into ${INSTALL_DIR}..."

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js >= 22 is required. Install from https://nodejs.org/ and re-run." >&2
  exit 1
fi

NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
if [ "$NODE_MAJOR" -lt 22 ]; then
  echo "Error: Node.js >= 22 is required (found v$(node -p 'process.versions.node'))." >&2
  exit 1
fi

mkdir -p "$(dirname "$INSTALL_DIR")" "$BIN_DIR"

if [ -d "$INSTALL_DIR/.git" ]; then
  echo "==> Updating existing installation..."
  git -C "$INSTALL_DIR" pull --ff-only
else
  echo "==> Cloning bio-vector-kit..."
  git clone --depth 1 "$REPO_URL" "$INSTALL_DIR"
fi

chmod +x "$INSTALL_DIR/bin/biofig.mjs" "$INSTALL_DIR/src/mcp-server.mjs"
ln -sf "$INSTALL_DIR/bin/biofig.mjs" "$BIN_DIR/biofig"

echo ""
echo "==> Running environment check (biofig doctor)..."
node "$INSTALL_DIR/bin/biofig.mjs" doctor

echo ""
echo "Installed! Add ${BIN_DIR} to your PATH if not already set."
echo "Next steps:"
echo "  1. Try searching 9,078 open biomedical vectors:  biofig search \"macrophage\""
echo "  2. Auto-register MCP + Skill into your AI tools: biofig setup --dry-run  (then run: biofig setup)"
