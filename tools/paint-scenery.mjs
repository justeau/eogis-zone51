// Paints the materials, the posters, the full figures and the held gear of floor 1 with the local generator.
// node tools/paint-scenery.mjs <try> [key …]   (no key: everything not painted yet)
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const project = new URL('..', import.meta.url).pathname;
const images = project + '../ia-images/';
const flat =
  'Seamless game texture seen perfectly flat from the front, orthographic, no perspective, even light, fills the whole picture, realistic gritty painted materials, no letters, no text.';
const mood =
  'Gritty painted illustration for an adult science fiction horror game, realistic proportions, visible brush strokes, cinematic light, strong contrast. No text, no letters.';
const figure =
  'Video game character concept, one single full body standing person seen from the front, whole body from head to shoes visible, feet slightly apart, arms hanging straight down a little away from the body, empty hands, small in the centre with wide empty margins, realistic adult proportions, gritty painted realistic materials, even soft studio light, isolated on a perfectly flat uniform light grey background.';
const armed = figure.replace('arms hanging straight down a little away from the body, empty hands, ', '');
const badge =
  'One single large bright yellow rectangular identity badge on the chest on the right side of the picture, the other side of the chest is bare.';
const held =
  'First person view for a video game, seen from the eyes of the soldier, the object enters the picture from the bottom right corner and points towards the centre, realistic gritty painted materials, isolated on a perfectly flat uniform pure bright green background, no scenery.';

const orders = {
  mur: [
    768,
    768,
    'Wall of a secret 1960s underground laboratory: large glossy off-white enamel panels with thin dark joints, a horizontal teal painted band at mid height, worn dark rubber skirting at the bottom, stains and scratches. ' +
      flat,
  ],
  sol: [
    768,
    768,
    'Floor of an old laboratory: square pale grey green linoleum tiles in a regular grid, worn, scuffed, slightly wet shiny patches, dirt in the joints. ' +
      flat,
  ],
  plafond: [
    768,
    768,
    'Suspended ceiling of an old laboratory: square off-white perforated tiles in a dark metal grid, water stains, one missing tile showing dark cables. ' +
      flat,
  ],
  hall: [
    1024,
    768,
    'Wall of the entrance hall of a secret 1960s military laboratory: warm walnut wood panels in the upper part, a big round plain brass emblem of an atom in the middle, dark marble lower part, dusty. ' +
      flat,
  ],
  vestiaire: [
    1024,
    768,
    'Row of six tall narrow metal lockers in a staff changing room, pale green chipped paint, one door ajar and dark inside, dents and scratches, a bench line at the bottom. ' +
      flat,
  ],
  poste: [
    1024,
    768,
    'Wall of a 1960s security control room: grey metal consoles with rows of small round cathode ray screens showing blue static, switches, small red and amber lamps, thick cables. ' +
      flat,
  ],
  ascenseur: [
    768,
    768,
    'Inside wall of an industrial lift: brushed dark steel plates with rivets, vertical ribs, a horizontal handrail, one narrow strip of greenish light, scratches. ' +
      flat,
  ],
  porte: [
    768,
    768,
    'Heavy sliding security door of a laboratory, closed, deep petrol blue painted steel, two leaves meeting in the middle, thick frame, a small narrow window with wire glass on each leaf, chipped paint. ' +
      flat,
  ],
  portebadge: [
    768,
    768,
    'Heavy sliding security door, closed, dark steel with wide diagonal yellow and black hazard stripes, two leaves meeting in the middle, thick frame, a small card reader with a red lamp on the right side, chipped paint. ' +
      flat,
  ],

  // Floor 2, the offices
  bureaux: [
    1024,
    768,
    'Wall of a 1960s open plan office in a secret underground laboratory: grey green metal filing cabinets side by side at the bottom, above them a cork board covered with pinned blank yellowed paper sheets, cream painted wall, dust. ' +
      flat,
  ],
  archives: [
    1024,
    768,
    'Tall dark metal shelves of an archive room, completely filled with rows of worn brown cardboard boxes and grey folders, one empty shelf, dust. ' +
      flat,
  ],
  direction: [
    1024,
    768,
    'Wall of the office of a director in the 1960s: dark walnut wood panels, a wide closed grey venetian blind in the middle, a thin brass rail, dusty. ' +
      flat,
  ],
  escalier: [
    768,
    768,
    'Bare wall: raw grey concrete with board marks, a wide perfectly horizontal faded yellow painted band at mid height, rust streaks, bare wall without stairs and without handrail. ' +
      flat,
  ],
  eboulement: [
    768,
    768,
    'Dense heap of rubble that fills the whole picture up to the top edge, nothing visible behind it: stacked broken concrete blocks, bent rusty steel rods, grey rocks, torn ceiling tiles, hanging cables, thick old dust. Close view seen flat from the front, realistic gritty painted materials, cold light, no opening, no letters, no text.',
  ],
  gagne2: [
    1024,
    768,
    'Raw concrete emergency staircase seen from above, going down into darkness, three armed rescue soldiers in dark olive gear going down with small lamps, seen from behind, a faded yellow band on the wall, heavy steel door closing above them. ' +
      mood,
  ],

  // Floors 3 to 20: walls and floors
  chenil: [
    1024,
    768,
    'Wall of a kennel in a 1960s military base: white glazed bricks at the bottom with rust stains and scratches, a row of heavy closed steel cages above, dirty drain. ' +
      flat,
  ],
  serveurs: [
    1024,
    768,
    'Wall of a 1960s computer room: tall grey metal cabinets with big round magnetic tape reels, rows of small amber lamps and switches. ' +
      flat,
  ],
  froid: [
    1024,
    768,
    'Wall of a mortuary cold room: grid of closed square stainless steel drawers with handles, frost on the edges, bluish. ' +
      flat,
  ],
  mur2: [
    768,
    768,
    'Wall of an old concrete military bunker: raw dark concrete with formwork marks, a rusty pipe running horizontally at mid height, orange rust streaks, water stains. ' +
      flat,
  ],
  dortoir: [
    1024,
    768,
    'Wall of a bunker dormitory: grey concrete, steel bunk beds with thin striped mattresses seen from the side, small lockers. ' +
      flat,
  ],
  serre: [
    1024,
    768,
    'Wall of an underground greenhouse: fogged glass panes in a rusty green iron frame, wild pale plants pressing behind the glass. ' +
      flat,
  ],
  plans: [
    1024,
    768,
    'Wall of a map room: wide shallow dark wooden drawers for maps at the bottom, above them large blank pinned blue drawing sheets without writing. ' +
      flat,
  ],
  commandement: [
    1024,
    768,
    'Wall of an underground military command room: big dark world map without letters made of small lamps, under it olive green consoles with dials, some orange lamps lit. ' +
      flat,
  ],
  mur3: [
    768,
    768,
    'Wall of an old mine gallery: rough dark brown rock held by thick vertical and horizontal wooden beams, dust, small roots. ' +
      flat,
  ],
  forage: [
    768,
    768,
    'Wall of a deep drilling site: black wet rock with regular curved cutting marks, a thick steel cable bolted across. ' +
      flat,
  ],
  ville: [
    1024,
    768,
    'Front of a fake 1950s small American wooden house built underground for tests: pale yellow painted planks, one window with closed white curtains, dusty, peeling paint. ' +
      flat,
  ],
  mur4: [
    768,
    768,
    'Nightmare wall where an old white laboratory wall with a horizontal teal band slowly turns into dark wet cave rock from left to right, the teal band sinks into the stone and continues crooked, black glossy liquid veins between both. ' +
      flat,
  ],
  origine: [
    768,
    768,
    'Wall made of smooth black mirror like dark liquid glass, with faint vertical ripples and dim blurred pale human reflections deep inside. ' +
      flat,
  ],
  racines: [
    768,
    768,
    'Dense tangle of thick pale living roots and vines filling the whole picture from edge to edge, wet, nothing visible behind. ' +
      flat,
  ],
  planches: [
    768,
    768,
    'Blocked mine gallery: heap of dark broken rocks and snapped wooden beams filling the whole picture from edge to edge, nothing visible behind. ' +
      flat,
  ],
  wagon: [
    1024,
    768,
    'Side of an old heavy steel mine cart loaded with a large olive green electric generator, rivets, rust, two small wheels at the bottom. ' +
      flat,
  ],
  sol2: [
    768,
    768,
    'Floor of an old bunker: raw dark concrete slabs with thin joints, cracks, puddles and rust stains, seen straight from above. ' +
      flat,
  ],
  sol3: [
    768,
    768,
    'Floor of a mine gallery: packed dark earth and small gravel with dust, seen straight from above. ' +
      flat,
  ],
  // People to rescue, and what goes down there
  p_novak: [
    768,
    1024,
    'A woman electrician around thirty five with short blond hair, dirty grey blue work overalls, tool belt, heavy boots, alert living face. ' +
      badge +
      ' ' +
      figure,
  ],
  p_haddad: [
    768,
    1024,
    'A young Middle Eastern man with a short black beard, member of an armed rescue team: dark cap, worn dark olive tactical vest and trousers, boots, compact rifle held low across the belly. ' +
      armed,
  ],
  p_ferrer: [
    768,
    1024,
    'A male army doctor around fifty with glasses and grey temples, olive field jacket, white armband without sign, trousers, boots, medical shoulder bag, alert living face. ' +
      badge +
      ' ' +
      figure,
  ],
  p_whitlock: [
    768,
    1024,
    'An old thin man around seventy, archivist, white moustache, brown cardigan over a shirt, corduroy trousers, roll of drawings under one arm, alert living face. ' +
      badge +
      ' ' +
      figure,
  ],
  p_silva: [
    768,
    1024,
    'A sturdy Latin American woman soldier around forty with a dark braid, old fashioned khaki garrison uniform, sleeves rolled up, boots, short pump shotgun held low across the belly. ' +
      armed,
  ],
  p_aronsen: [
    768,
    1024,
    'A tall Scandinavian woman scientist around forty with loose red hair, dirty open white lab coat over a dark sweater and trousers, boots, alert living face. ' +
      badge +
      ' ' +
      figure,
  ],
  p_petrov: [
    768,
    1024,
    'A huge bald man around fifty with a thick dark beard, miner: orange helmet with a lamp, dirty brown leather jacket, heavy trousers and boots, big steel pickaxe held low across the belly. ' +
      armed,
  ],
  p_releve: [
    768,
    1024,
    'A tall black man soldier around thirty with a closed grey helmet with visor up, plain grey tactical vest and trousers, boots, compact rifle held low across the belly. ' +
      armed,
  ],
  p_grimpeur: [
    768,
    1024,
    'A thin deformed copy of a human, very long arms with long fingers reaching the knees, torn grey overalls, bent legs, bald, pale empty face without mouth, frightening, no blood. ' +
      badge +
      ' ' +
      figure,
  ],
  p_masse: [
    768,
    1024,
    'A hulking deformed copy of a human miner, twice as wide as a normal man, one shoulder much higher than the other, thick heavy arms, pale grey human skin, tiny expressionless human face with closed eyes sunk between the shoulders, dented miner helmet with a broken lamp, torn dirty brown work jacket and trousers, heavy boots, frightening, no blood, not made of rock. ' +
      figure,
  ],
  p_muet: [
    768,
    1024,
    'A very tall slim human silhouette entirely wrapped in matt black cloth like a shadow, smooth pale face without eyes and without mouth, long black coat, frightening. ' +
      figure,
  ],
  p_mannequin: [
    768,
    1024,
    'A 1950s plastic shop window mannequin of a man in a brown suit and a hat, shiny beige plastic skin, painted fixed smile, visible joints at the wrists and neck. ' +
      figure,
  ],
  p_origine2: [
    768,
    1024,
    'A tall human shape made of smooth black liquid mirror, without face, its surface reflecting pale lights, slightly dripping, standing still, majestic and frightening. ' +
      figure,
  ],
  // Further down the copies get their colours back.
  p_gardien: [
    768,
    1024,
    'A security guard of a secret underground laboratory: plain dark slate blue uniform shirt, black tie, dark trousers, black belt, black shoes, short brown hair, blank stare, natural pale skin. ' +
      badge +
      ' ' +
      figure,
  ],
  p_docteure: [
    768,
    1024,
    'A woman laboratory scientist around fifty: long white lab coat buttoned up, dark skirt, flat black shoes, grey hair in a tight bun, blank stare, natural pale skin. ' +
      badge +
      ' ' +
      figure,
  ],
  p_mecano: [
    768,
    1024,
    'A maintenance technician of a laboratory: worn brown orange one-piece work overalls, heavy boots, bald, short beard, blank stare, natural tanned skin. ' +
      badge +
      ' ' +
      figure,
  ],
  p_chien: [
    768,
    1024,
    'One single guard dog, a German shepherd, standing on its four legs, seen exactly from the front, whole body visible, grey stone skin and fur, blank white eyes, wide leather collar with a bright yellow plate, small in the centre with wide empty margins, gritty painted realistic materials, even soft studio light, isolated on a perfectly flat uniform light grey background.',
  ],
  // What happens on each floor
  scene3: [
    1024,
    768,
    'Close view through a small dirty square window in a heavy steel door: exactly one frightened young woman with short blond hair, in a blue work overall, alone behind the glass, her palm pressed on it, warm lamp behind her, dark empty kennel corridor around the door. ' +
      ' ' +
      mood,
  ],
  scene4: [
    1024,
    768,
    'Computer room of the 1960s, all the lamps suddenly lit, and at the end of the room a row of heavy doors all standing wide open on darkness.' +
      ' ' +
      mood,
  ],
  scene5: [
    1024,
    768,
    'Mortuary cold room, one steel drawer pulled open, a security guard in dark blue uniform lying as if asleep under frost, yellow badge on his chest, a soldier lights him with a small lamp.' +
      ' ' +
      mood,
  ],
  scene6: [
    1024,
    768,
    'Bottom of a dark concrete lift shaft, a crushed lift cabin fallen in a cloud of dust, broken cables hanging, orange warning lamp.' +
      ' ' +
      mood,
  ],
  scene7: [
    1024,
    768,
    'Flooded bunker corridor with two identical steel doors side by side, weak light under one of them, black water reflecting, two soldiers hesitate, seen from behind.' +
      ' ' +
      mood,
  ],
  scene8: [
    1024,
    768,
    'Underground greenhouse in the dark, thick pale roots crawling over the floor towards a puddle of water near an open steel door.' +
      ' ' +
      mood,
  ],
  scene9: [
    1024,
    768,
    'Wide view of an empty dark archive room, deserted. In the middle a tilted drafting table with a large sheet whose blue lines of corridors glow by themselves and spill over the edge of the paper onto the wood and the floor. Empty chair pushed back, rolled plans on shelves. ' +
      ' ' +
      mood,
  ],
  scene10: [
    1024,
    768,
    'Old round television screen in a dark command room showing a grainy grey picture of five armed soldiers entering a white hall, seen from above.' +
      ' ' +
      mood,
  ],
  scene11: [
    1024,
    768,
    'Mine shaft with wooden platform, floor planks bursting while a huge dark stone figure falls through, dust and splinters.' +
      ' ' +
      mood,
  ],
  scene12: [
    1024,
    768,
    'Old military field radio on a wooden crate in a dark mine gallery, small lit dial, three tired soldiers listen around it with worried faces.' +
      ' ' +
      mood,
  ],
  scene13: [
    1024,
    768,
    'Complete darkness in a mine gallery, a red haired woman in a dirty lab coat sits motionless on the ground, finger on her lips, lit by one small lamp, tall black silhouettes barely visible behind her.' +
      ' ' +
      mood,
  ],
  scene14: [
    1024,
    768,
    'Inside a dusty 1950s living room built underground, fully dressed plastic shop mannequins in 1950s brown suits, ties and long dresses sitting at the dinner table, an old black telephone in the foreground, warm lamp.' +
      ' ' +
      mood,
  ],
  scene15: [
    1024,
    768,
    'Huge vertical round hole in the rock floor of a cavern, its edges bent upwards as if opened from below, an unused drilling machine beside it, tiny soldiers at the edge.' +
      ' ' +
      mood,
  ],
  scene16: [
    1024,
    768,
    'White laboratory entrance door standing alone, embedded crooked in dark cave rock, a soldier in olive gear waiting in front of it, seen from the front, smiling slightly, disquieting.' +
      ' ' +
      mood,
  ],
  scene17: [
    1024,
    768,
    "White laboratory reception hall in cold neon light, an old black telephone on a walnut desk with the receiver off the hook, a soldier's gloved hand reaches for it." +
      ' ' +
      mood,
  ],
  scene18: [
    1024,
    768,
    'Dark pillared hall with a black mirror floor, five motionless armed soldiers in olive gear with grey faces stand far away in fog, one of them points to the side.' +
      ' ' +
      mood,
  ],
  scene19: [
    1024,
    768,
    'Two identical women soldiers with dark hair in olive gear standing face to face like in a mirror, dark corridor, others aim small lamps at them.' +
      ' ' +
      mood,
  ],
  scene20: [
    1024,
    768,
    'Tall human shape of black liquid mirror surrounded by four tall standing mirrors in a vast round dark hall, frozen, cracks of white light, soldiers kneel around.' +
      ' ' +
      mood,
  ],
  fin1: [
    1024,
    768,
    'Rain at dawn in the desert at the gate of a military base, five grey stone statues of soldiers in full gear standing in the mud, tired living soldiers walk past them, seen from behind.' +
      ' ' +
      mood,
  ],
  fin2: [
    1024,
    768,
    'Inside a rising steel lift, tired soldiers look in horror at one of them who has turned into a grey stone statue among them.' +
      ' ' +
      mood,
  ],
  fin3: [
    1024,
    768,
    'One single exhausted soldier in olive gear looks at their own reflection in a dark steel lift door, the reflection stands slightly differently.' +
      ' ' +
      mood,
  ],

  titre: [
    1344,
    768,
    'Long white laboratory corridor under cold neon tubes, seen from the end. In the foreground at the right, five armed rescue soldiers in dark olive gear seen from behind as dark silhouettes. Far away in the blinding light stands one motionless security guard in dark blue uniform with a bright yellow badge, and his reflection on the wet floor does not match him. Wide empty dark area at the left. Oppressive. ' +
      mood,
  ],
  gagne: [
    1024,
    768,
    'Inside a dark steel industrial lift going down, three exhausted armed rescue soldiers in dark olive gear, seen from the front, lit from above by a greenish lamp, the doors behind them closing on a white corridor full of motionless human silhouettes. ' +
      mood,
  ],
  perdu: [
    1024,
    768,
    'Empty white laboratory corridor at floor level, a military helmet with a broken visor camera lying on wet linoleum in the foreground, small red recording lamp still on, far away several blurred motionless human silhouettes under a flickering neon. ' +
      mood,
  ],

  p_garde: [
    768,
    1024,
    'A security guard of a secret underground laboratory: plain dark slate blue uniform shirt, black tie, dark trousers, black belt, black shoes, short hair, blank stare, grey skin. ' +
      badge +
      ' ' +
      figure,
  ],
  p_assis: [
    768,
    1024,
    'A security guard of a secret underground laboratory sitting upright on a simple grey metal office chair, seen from the front, hands on the knees, head slightly bowed: plain dark slate blue uniform shirt, black tie, dark trousers, black shoes, short hair, eyes closed, grey stone skin. ' +
      badge +
      ' ' +
      figure.replace(
        'one single full body standing person seen from the front, whole body from head to shoes visible, feet slightly apart, arms hanging straight down a little away from the body, empty hands',
        'one single person sitting on a chair, whole body and whole chair visible',
      ),
  ],
  p_chercheuse: [
    768,
    1024,
    'A woman laboratory scientist around fifty: long white lab coat buttoned up, dark skirt, flat black shoes, grey hair in a tight bun, blank stare, grey skin. ' +
      badge +
      ' ' +
      figure,
  ],
  p_technicien: [
    768,
    1024,
    'A maintenance technician of a laboratory: worn brown orange one-piece work overalls, heavy boots, bald, short beard, blank stare, grey skin. ' +
      badge +
      ' ' +
      figure,
  ],
  p_chef: [
    768,
    1024,
    'A stern black woman in her forties, shaved head, team leader of an armed rescue team: worn dark olive tactical vest and trousers, boots, small radio on the shoulder, compact rifle held low across the belly. ' +
      armed,
  ],
  p_fusilier1: [
    768,
    1024,
    'A young man with a short red beard, member of an armed rescue team: open dark helmet, worn dark olive tactical vest and trousers, boots, compact rifle held low across the belly. ' +
      armed,
  ],
  p_fusilier2: [
    768,
    1024,
    'An East Asian woman around thirty, hair tied back, member of an armed rescue team: no helmet, worn dark olive tactical vest and trousers, boots, compact rifle held low across the belly. ' +
      armed,
  ],
  p_flammes: [
    768,
    1024,
    'A heavy man around fifty with a grey moustache, member of an armed rescue team: dark hood, worn dark olive fireproof suit, boots, two fuel tanks on the back, flamethrower held low across the belly. ' +
      armed,
  ],
  p_bouclier: [
    768,
    1024,
    'A tall broad man, member of an armed rescue team: closed dark helmet, worn dark olive tactical vest and trousers, boots, holding a tall rectangular dark steel riot shield in front of his left side. ' +
      armed,
  ],

  chercheuse: [
    768,
    1024,
    'Front view portrait of a woman laboratory scientist around fifty, seen from the waist up, standing straight and facing the viewer, symmetrical pose, arms down. Plain white lab coat with no pocket, grey hair in a tight bun, tired blank stare, slightly grey sweaty skin. ' +
      badge +
      ' Plain pale grey wall behind. ' +
      mood,
  ],
  technicien: [
    768,
    1024,
    'Front view portrait of a bald maintenance technician with a short beard, seen from the waist up, standing straight and facing the viewer, symmetrical pose, arms down. Plain worn brown orange overalls with no pocket, tired blank stare, slightly grey sweaty skin. ' +
      badge +
      ' Plain pale grey wall behind. ' +
      mood,
  ],

  m_fusil: [
    1024,
    768,
    'A compact black modern rifle with a small lamp under the barrel, held by two hands in worn olive gloves. ' +
      held,
  ],
  m_flammes: [
    1024,
    768,
    'The long nozzle of a flamethrower with a small blue pilot flame at its tip, held by two hands in thick brown fireproof gloves. ' +
      held,
  ],
  tole: [
    768,
    768,
    'Bare inner side of a dark steel plate: blackened gunmetal, fine scratches, worn matt paint, faint rust, no rivets, no holes. ' +
      flat,
  ],
  m_bras: [
    768,
    768,
    'First person view: one single left forearm of a soldier in a worn olive green sleeve, entering from the bottom left corner, the gloved left hand closed in a fist around a short horizontal black steel bar in the centre of the picture, back of the hand towards the viewer, realistic gritty painted materials, soft light, isolated on a perfectly flat uniform pure bright green background, no scenery, no shield, no weapon.',
  ],
  m_bouclier: [
    1024,
    768,
    'First person view for a video game, seen from the eyes of the soldier. On the left, the inner back side of a tall curved dark steel riot shield, very close, cut by the left and bottom edges of the picture; the left forearm of the soldier in a worn olive sleeve and glove is strapped against it, the hand gripping its handle. High in the shield, a narrow horizontal viewing slot, an empty hole through which only the bright green background is seen. On the right, a short black baton held by a gloved right hand entering from the bottom right corner. Realistic gritty painted materials, isolated on a perfectly flat uniform pure bright green background, no scenery, no other person.',
  ],
};

const [attempt = '1', ...keys] = process.argv.slice(2);
for (const key of keys.length ? keys : Object.keys(orders)) {
  const output = `${project}dessins/3d/${key}-${attempt}.png`;
  if (existsSync(output)) continue;
  const [width, height, prompt] = orders[key];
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
      String(width),
      '-H',
      String(height),
      '-s',
      String(Number(attempt) * 101),
      '-p',
      prompt,
      '-o',
      output,
    ],
    { env: { ...process.env, LD_LIBRARY_PATH: images + 'programme/sd' }, encoding: 'utf8' },
  );
  console.log(
    new Date().toLocaleTimeString(),
    key,
    run.status === 0 ? 'ok' : 'FAILED ' + run.stderr.slice(-400),
  );
}
