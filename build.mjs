// Makes the game: one HTML page with the code, the pictures, the characters and the font inside. node build.mjs
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { buildSync } from 'esbuild';

const root = new URL('.', import.meta.url).pathname;
const text = file => readFileSync(root + file, 'utf8');
const base64 = file => readFileSync(root + file, 'base64');
const pack = (folder, end, head = '') =>
  Object.fromEntries(
    (existsSync(root + folder) ? readdirSync(root + folder) : [])
      .filter(f => f.endsWith(end))
      .map(f => [f.replace(end, ''), head + base64(folder + '/' + f)]),
  );
const pictures = 'data:image/webp;base64,';
const fronts = Object.fromEntries(
  Object.entries(pack('art/devants', '.webp', pictures)).map(([name, data]) => ['devant_' + name, data]),
);
const packed = {
  art: { ...pack('art', '.webp', pictures), ...fronts },
  models: pack('art/modeles', '.glb'),
  sounds: pack('art/sons', '.mp3'),
};
const code = buildSync({
  entryPoints: [root + 'src/main.js'],
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2022',
  write: false,
  legalComments: 'none',
}).outputFiles[0].text.replaceAll('</script', '<\\/script');
const style = text('src/style.css').replace(
  '/*FONT*/',
  () => `data:font/ttf;base64,${base64('art/titres.ttf')}`,
);
// The page can travel alone, so it carries its credits and licences.
const licences = [
  'CREDITS.md',
  'LICENSE',
  'src/vendor/three-LICENSE.txt',
  'src/vendor/roboto-condensed-LICENSE.txt',
]
  .map(text)
  .join('\n\n----------\n\n')
  .replace(/<\/script/gi, '');
const page = text('src/page.html')
  .replace('/*STYLE*/', () => style)
  .replace('/*LICENCES*/', () => licences)
  .replace('/*PACKED*/', () => JSON.stringify(packed))
  .replace('/*CODE*/', () => code);
writeFileSync(root + 'EoGIS-Zone51.html', page);
console.log(
  `EoGIS-Zone51.html: ${(page.length / 1e6).toFixed(2)} MB (code ${(code.length / 1e6).toFixed(2)}, ${Object.keys(packed.models).length} characters)`,
);
