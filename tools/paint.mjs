// Paints test pictures with the local generator: node tools/paint.mjs <key> <number of tries>
import { spawnSync } from 'node:child_process';

const project = new URL('..', import.meta.url).pathname;
const images = project + '../ia-images/';
const style =
  'Gritty painted illustration for an adult science fiction horror game, realistic proportions, visible brush strokes, cold white laboratory light, sober colours.';
const soldier = (who, gear) =>
  `Front view portrait of ${who}, member of an armed rescue team, seen from the waist up, facing the viewer, tense and tired. Worn dark olive tactical vest with plain surfaces, ${gear}. One single large bright yellow rectangular identity badge on the chest on the right side of the picture, the other side of the chest is completely bare. Plain dark grey concrete wall behind.`;
const orders = {
  garde:
    'Front view portrait of a security guard of a secret underground laboratory, seen from the waist up, standing straight and facing the viewer, symmetrical pose, arms down. Plain dark slate blue uniform shirt with no pocket and no other ornament, black tie, short hair, tired blank stare, slightly grey sweaty skin. One single large bright yellow rectangular identity badge pinned on the chest on the right side of the picture, the other side of the chest is completely bare. Plain pale grey wall behind.',
  chef: soldier(
    'a stern black woman in her forties, shaved head, team leader',
    'no helmet, a small radio headset, a compact rifle held low across the belly',
  ),
  fusilier1: soldier(
    'a young man with a short red beard',
    'open helmet, a compact rifle held low across the belly',
  ),
  fusilier2: soldier(
    'an East Asian woman around thirty, hair tied back',
    'no helmet, a compact rifle held low across the belly',
  ),
  flammes: soldier(
    'a heavy man around fifty with a grey moustache',
    'fireproof hood pushed back, fuel tank straps on both shoulders, a flamethrower nozzle held low',
  ),
  bouclier: soldier(
    'a tall broad man with dark curly hair and a broken nose',
    'open helmet with visor up, a steel riot shield edge held low at the bottom of the picture',
  ),
};
const [key, tries = '1'] = process.argv.slice(2);
if (!orders[key]) throw new Error('unknown picture: ' + key);
for (let n = 1; n <= Number(tries); n++) {
  const output = `${project}dessins/${key}-${n}.png`;
  const run = spawnSync(
    images + 'programme/sd/sd-cli',
    [
      '--diffusion-model',
      images + 'modeles/z_image_turbo-Q6_K.gguf',
      '--llm',
      images + 'modeles/Qwen3-4B-Q6_K.gguf',
      '--vae',
      images + 'modeles/ae.safetensors',
      // Without tiling the graphics card can hang.
      '--offload-to-cpu',
      '--diffusion-fa',
      '--vae-tiling',
      '--cfg-scale',
      '1',
      '--steps',
      '8',
      '-W',
      '768',
      '-H',
      '1024',
      '-s',
      String(n * 101),
      '-p',
      orders[key] + ' ' + style,
      '-o',
      output,
    ],
    { env: { ...process.env, LD_LIBRARY_PATH: images + 'programme/sd' }, encoding: 'utf8' },
  );
  console.log(output, run.status === 0 ? 'ok' : 'FAILED ' + run.stderr.slice(-600));
}
