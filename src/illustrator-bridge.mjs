// Open a rendered true-vector SVG directly in macOS Adobe Illustrator without modal alert timeouts,
// converting every embedded vector asset and live text frame into native editable Illustrator layers.

import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

export function openInIllustrator(svgPath) {
  if (process.platform !== 'darwin') {
    throw new Error('openInIllustrator is only supported on macOS with Adobe Illustrator installed.');
  }
  const abs = resolve(svgPath);
  if (!existsSync(abs)) throw new Error(`SVG file not found: ${abs}`);

  // Illustrator blocks on non-ASCII or dot-hidden paths in some CC versions; stage to clean ASCII path if needed
  let openPath = abs;
  if (/[^\x20-\x7E]/.test(abs) || /\/\./.test(abs)) {
    const stageDir = join(tmpdir(), 'bvk-ai-open');
    mkdirSync(stageDir, { recursive: true });
    const safeName = basename(abs).replace(/[^a-zA-Z0-9._-]/g, '_');
    openPath = join(stageDir, safeName);
    copyFileSync(abs, openPath);
  }

  const escaped = openPath.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const script = `tell application "Adobe Illustrator"
  activate
  do javascript "var old=app.userInteractionLevel; app.userInteractionLevel=UserInteractionLevel.DONTDISPLAYALERTS; try{app.open(new File(\\"${escaped}\\"));}finally{app.userInteractionLevel=old;}"
end tell`;

  execFileSync('osascript', ['-e', script], { timeout: 25000, stdio: 'pipe' });
  return { opened: openPath, original: abs };
}
