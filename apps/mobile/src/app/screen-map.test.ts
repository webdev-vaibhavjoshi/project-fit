// @vitest-environment node
/**
 * @file Verification guard failing the test suite if any screen-designs ID is unmapped, partial, or points to a missing route/component.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../');

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(fullPath));
    } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('docs/SCREEN_MAP.md completeness guard', () => {
  it('maps all 73 screen-designs folders with done status, valid routes, and existing components', () => {
    const designFolders = fs
      .readdirSync(path.join(ROOT_DIR, 'screen-designs'), { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();

    expect(designFolders).toHaveLength(73);

    const screenMapMd = fs.readFileSync(path.join(ROOT_DIR, 'docs/SCREEN_MAP.md'), 'utf8');
    const rowLines = screenMapMd
      .split('\n')
      .filter((line) => line.startsWith('|') && /^\|\s*\d+\.\d+\s*\|/.test(line));

    expect(rowLines).toHaveLength(designFolders.length);

    const appSource = fs.readFileSync(path.join(ROOT_DIR, 'apps/mobile/src/app/app.tsx'), 'utf8');
    const routesInApp = new Set(
      [...appSource.matchAll(/<Route\s+path="([^"]+)"/g)].map((m) => m[1]!),
    );

    const componentFiles = [
      ...collectTsFiles(path.join(ROOT_DIR, 'apps/mobile/src/features')),
      ...collectTsFiles(path.join(ROOT_DIR, 'apps/mobile/src/components')),
    ];
    const allExportsSource = componentFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');

    const seenFolders = new Set<string>();
    for (const line of rowLines) {
      const cells = line
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim());
      const [id, folderRaw, targetRaw, , status] = cells;
      const folder = folderRaw?.replace(/`/g, '') ?? '';

      expect(id).toBeTruthy();
      expect(folder.startsWith(`${id}_`)).toBe(true);
      expect(designFolders).toContain(folder);
      expect(seenFolders.has(folder)).toBe(false);
      seenFolders.add(folder);

      // Zero missing or partial screens allowed.
      expect(status).toBe('done');

      // Every route token referenced cleanly in target column must exist in app.tsx
      const routeMatches = [...(targetRaw ?? '').matchAll(/`(\/[^`\s]+)`/g)].map((m) => m[1]!);
      for (const routePath of routeMatches) {
        expect(routesInApp.has(routePath)).toBe(true);
      }

      // Every PascalCase component token referenced cleanly in target column must be exported
      const componentMatches = [...(targetRaw ?? '').matchAll(/`([A-Z][A-Za-z0-9]+)`/g)].map(
        (m) => m[1]!,
      );
      expect(componentMatches.length).toBeGreaterThan(0);
      for (const symbol of componentMatches) {
        const exportPattern = new RegExp(`export\\s+(?:function|const)\\s+${symbol}\\b`);
        expect(exportPattern.test(allExportsSource)).toBe(true);
      }
    }

    expect(seenFolders.size).toBe(designFolders.length);
  });
});
