// Regenerate the panel's copy of the i18n module.
//
// panel/client.js is a prebuilt classic module: it cannot import panel/i18n.js,
// so it carries a verbatim copy between two markers. Edit panel/i18n.js and run
// this script; `--check` fails instead of writing when the copy has drifted.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceFile = path.join(root, 'panel', 'i18n.js');
const targetFile = path.join(root, 'panel', 'client.js');
const BEGIN = '/* --- panel copy: generated from panel/i18n.js by scripts/build-panel-i18n.mjs --- */';
const BEGIN_PREFIX = '/* --- panel copy: generated from panel/i18n.js';
const END = '/* --- end panel copy --- */';

const source = fs.readFileSync(sourceFile, 'utf8');
const start = source.indexOf('export const MESSAGES =');
if (start < 0) throw new Error('panel/i18n.js no longer starts with "export const MESSAGES ="');
const body = source
  .slice(start)
  .replace(/^export /gm, '')
  .trimEnd()
  .split('\n')
  .map((line) => (line === '' ? line : `    ${line}`))
  .join('\n');

const client = fs.readFileSync(targetFile, 'utf8');
const marker = client.indexOf(BEGIN_PREFIX);
const to = client.indexOf(END);
if (marker < 0 || to < marker) throw new Error('panel/client.js lost its copy markers');
const lineStart = client.lastIndexOf('\n', marker) + 1;
const lineEnd = client.indexOf('\n', marker);
const next = `${client.slice(0, lineStart)}    ${BEGIN}\n${body}\n    ${client.slice(to)}`;

if (process.argv.includes('--check')) {
  if (next === client) {
    console.log('panel/client.js copy is up to date');
  } else {
    console.error('panel/client.js copy is stale; run node scripts/build-panel-i18n.mjs');
    process.exit(1);
  }
} else if (next === client) {
  console.log('nothing to write: the copy is up to date');
} else {
  fs.writeFileSync(targetFile, next, 'utf8');
  console.log('rewrote the i18n copy in panel/client.js');
}
