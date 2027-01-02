// Open a rendered true-vector SVG directly in macOS Adobe Illustrator without modal alert timeouts,
// converting every embedded vector asset and live text frame into native editable Illustrator layers.

import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, statSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

export function openInIllustrator(svgPath) {
  if (process.platform !== 'darwin') {
    throw new Error('openInIllustrator is only supported on macOS with Adobe Illustrator installed.');
  }
  const abs = resolve(svgPath);
  if (!existsSync(abs) || !statSync(abs).isFile()) {
    throw new Error(`SVG file not found: ${abs}`);
  }
  if (extname(abs).toLowerCase() !== '.svg') {
    throw new Error(`Expected an .svg file, got: ${basename(abs)}`);
  }

  // Illustrator blocks on non-ASCII or dot-hidden paths in some CC versions; stage to a unique clean ASCII path if needed
  let openPath = abs;
  if (/[^\x20-\x7E]/.test(abs) || /\/\./.test(abs)) {
    const stageDir = mkdtempSync(join(tmpdir(), 'bvk-ai-'));
    const safeName = basename(abs).replace(/[^a-zA-Z0-9._-]/g, '_') || 'figure.svg';
    openPath = join(stageDir, safeName);
    copyFileSync(abs, openPath);
  }

  // Pass file path via argv -> ExtendScript via JSON.stringify so quotes, backslashes, and special chars cannot inject
  const jsCode = `var old=app.userInteractionLevel; app.userInteractionLevel=UserInteractionLevel.DONTDISPLAYALERTS; try{app.open(new File(${JSON.stringify(openPath)}));}finally{app.userInteractionLevel=old;}`;
  const script = `on run argv
  set jsPayload to item 1 of argv
  tell application "Adobe Illustrator"
    activate
    do javascript jsPayload
  end tell
end run`;

  execFileSync('osascript', ['-e', script, '--', jsCode], { timeout: 25000, stdio: 'pipe' });
  return { opened: openPath, original: abs };
}
