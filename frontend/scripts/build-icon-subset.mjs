#!/usr/bin/env node
/**
 * Regenerates src/components/ui/solar-subset.json from the icon registry.
 * Run after adding a new icon key to icon-registry.ts:
 *   node scripts/build-icon-subset.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const solar = require('@iconify-json/solar/icons.json');

const root = path.resolve(import.meta.dirname, '..');
const registryPath = path.join(root, 'src/components/ui/icon-registry.ts');
const outPath = path.join(root, 'src/components/ui/solar-subset.json');

const registry = fs.readFileSync(registryPath, 'utf8');
const used = [
  ...new Set([...registry.matchAll(/'solar:([a-z0-9-]+)'/g)].map((m) => m[1])),
];

const subset = {
  prefix: 'solar',
  width: solar.width,
  height: solar.height,
  icons: {},
};

const missing = [];
for (const name of used) {
  if (solar.icons[name]) subset.icons[name] = solar.icons[name];
  else missing.push(name);
}

if (missing.length) {
  console.error('❌ These icons are not in Solar bold-duotone:', missing.join(', '));
  process.exit(1);
}

fs.writeFileSync(outPath, JSON.stringify(subset));
console.log(`✅ Wrote ${used.length} icons to ${path.relative(root, outPath)} (${(fs.statSync(outPath).size / 1024).toFixed(1)} KB)`);
