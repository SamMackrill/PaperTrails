// Package the isolated studies for file:// use. Only the referenced atlases
// and the static ES module graph are embedded. No production files change.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { storyAtlases } from '../../src/storyPanels.js';
import { scientificBorderAtlases } from '../../src/scientificBorders.js';
import { timelineFiles } from './ribbons.js';

const dir = fileURLToPath(new URL('.', import.meta.url));
const output = resolve(dir, '../../tmp');
await mkdir(output, { recursive: true });

const modules = new Map();
async function bundle(path) {
  if (modules.has(path)) return modules.get(path);
  let source = await readFile(path, 'utf8');
  for (const [, specifier] of source.matchAll(/from '([.][^']+)'/g)) {
    const target = fileURLToPath(new URL(specifier, pathToFileURL(path)));
    source = source.replace("'" + specifier + "'", "'" + await bundle(target) + "'");
  }
  const url = 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
  modules.set(path, url);
  return url;
}

async function pack(name, template, entry, atlases) {
  const script = await bundle(resolve(dir, entry));
  const images = await Promise.all(atlases.map(async ({ file }) => {
    const src = 'data:image/webp;base64,' + await readFile(resolve(dir, '../..', file), 'base64');
    return '<img hidden alt="" decoding="sync" id="' + file + '" src="' + src + '">';
  }));
  const html = (await readFile(resolve(dir, template), 'utf8')).replace(
    '<script type="module" src="./' + entry + '">',
    images.join('\n') + '\n<script type="module" src="' + script + '">');
  await writeFile(resolve(output, name + '.html'), html);
  await writeFile(resolve(output, name + '-inline.html'), html.replace('<body>', '<body class="inline">'));
}

await pack('tapestry', 'index.html', 'study.js', [storyAtlases.opening, scientificBorderAtlases.early]);
await pack('tapestry-timeline', 'timeline.html', 'timeline.js', [...timelineFiles()].map(file => ({ file })));
