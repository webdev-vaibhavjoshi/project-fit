/**
 * @file Cobalt Glass design system guard (`pnpm check:design`).
 * Fails on raw hex colors, arbitrary Tailwind bracket values like `[#123]`,
 * inline `style=` props, or `@mui/*` imports inside mobile/shared code.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SCAN_DIRS = [path.join(ROOT, 'apps/mobile/src'), path.join(ROOT, 'packages/shared/src')];

const ALLOW_TOKEN_FILES = new Set([path.join(ROOT, 'apps/mobile/src/styles/tokens.css')]);

const CHECK_EXTENSIONS = new Set(['.ts', '.tsx', '.css']);

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (CHECK_EXTENSIONS.has(path.extname(entry.name))) out.push(full);
  }
  return out;
}

const violations = [];

for (const dir of SCAN_DIRS) {
  for (const file of walk(dir)) {
    const rel = path.relative(ROOT, file);
    const content = fs.readFileSync(file, 'utf8');
    const lines = content.split(/\r?\n/);

    lines.forEach((line, idx) => {
      const lineNum = idx + 1;
      if (/@mui\//.test(line)) {
        violations.push(`${rel}:${lineNum} forbidden @mui/* import`);
      }
      if (ALLOW_TOKEN_FILES.has(file)) return;

      if (/\[#[0-9a-fA-F]{3,8}\]/.test(line)) {
        violations.push(`${rel}:${lineNum} forbidden arbitrary Tailwind hex class`);
      }
      if (/(?:['"`\s:=])#[0-9a-fA-F]{3,8}\b/.test(line) && !/^\s*\/\//.test(line)) {
        violations.push(`${rel}:${lineNum} raw hex color outside tokens.css`);
      }
      if (/\bstyle=\{\{?/.test(line)) {
        violations.push(`${rel}:${lineNum} inline style prop forbidden; use CSS/Tailwind tokens`);
      }
    });
  }
}

if (violations.length > 0) {
  console.error('Design guard failed:\n' + violations.map((v) => `  - ${v}`).join('\n'));
  process.exit(1);
}

console.log('Design guard passed: Cobalt Glass tokens clean.');
