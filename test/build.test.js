// The built page must be the one that src/ and art/ give.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { buildSync } from 'esbuild';

const root = new URL('../', import.meta.url);
const page = readFileSync(new URL('EoGIS-Zone51.html', root), 'utf8');

test('the built page is up to date', () => {
  const code = buildSync({
    entryPoints: [new URL('src/main.js', root).pathname],
    bundle: true,
    minify: true,
    format: 'esm',
    target: 'es2022',
    write: false,
    legalComments: 'none',
  }).outputFiles[0].text.replaceAll('</script', '<\\/script');
  assert.ok(page.includes(code), 'the code changed: run npm run build');
});
test('the page carries its credits, its licences and every picture', () => {
  for (const words of ['# Credits and licences', 'MIT License', 'three.js authors', 'Apache License'])
    assert.ok(page.includes(words), words);
  for (const file of readdirSync(new URL('art/', root)).filter(f => f.endsWith('.webp')))
    assert.ok(page.includes(`"${file.replace('.webp', '')}":"data:image/webp`), file);
});
