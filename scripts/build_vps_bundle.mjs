#!/usr/bin/env node
/**
 * Builds a clean, production-only deploy archive `cosmics-fr-v3-deploy.zip`
 * containing strictly public files for cosmics.fr (Oracle VPS / shared hosting).
 */

import { cpSync, existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const OUT_ZIP = resolve(ROOT, 'cosmics-fr-v3-deploy.zip');

const PUBLIC_FILES = [
  'index.html',
  'style.css',
  'app.js',
  'sw.js',
  'manifest.webmanifest',
  'favicon.svg',
  'favicon.ico',
  'partage.png',
  'robots.txt',
  'sitemap.xml',
  'llms.txt',
  'README.md',
];

const PUBLIC_DIRS = [
  '.well-known',
  'assets/icons',
  'assets/screenshots',
  'data',
  'docs',
  'mcp',
  'decouvrir',
  'jeux',
  'visites',
];

const EXTRA_FILES = ['assets/badge-cosmics-store.svg'];

const stage = join(tmpdir(), `cosmics-vps-stage-${Date.now()}`);
mkdirSync(stage, { recursive: true });

try {
  for (const f of [...PUBLIC_FILES, ...EXTRA_FILES]) {
    const src = resolve(ROOT, f);
    if (existsSync(src)) {
      const dst = resolve(stage, f);
      mkdirSync(dirname(dst), { recursive: true });
      cpSync(src, dst);
    }
  }
  for (const d of PUBLIC_DIRS) {
    const src = resolve(ROOT, d);
    if (existsSync(src)) {
      cpSync(src, resolve(stage, d), { recursive: true });
    }
  }

  if (existsSync(OUT_ZIP)) rmSync(OUT_ZIP);

  if (process.platform === 'win32') {
    execFileSync('powershell', [
      '-NoProfile',
      '-Command',
      `Compress-Archive -Path '${stage}\\*' -DestinationPath '${OUT_ZIP}' -Force`,
    ]);
  } else {
    execFileSync('zip', ['-rq', OUT_ZIP, '.'], { cwd: stage });
  }

  const sizeKb = Math.round(statSync(OUT_ZIP).size / 1024);
  console.log(`BUILT_VPS_BUNDLE: ${OUT_ZIP} (${sizeKb} Ko)`);
} finally {
  rmSync(stage, { recursive: true, force: true });
}
