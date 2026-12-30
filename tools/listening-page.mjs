// Makes ecoute-sons.html: every version of every weapon sound, heard through the game's own corridor. node tools/listening-page.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { buildSync } from 'esbuild';
const root = new URL('..', import.meta.url).pathname;
// "shot-a-1" becomes "shot_a-1": to the game's sound module, each version is a sound of its own.
const sounds = Object.fromEntries(
  readdirSync(root + 'dessins/sons').map(f => [
    f.replace('.mp3', '').replace(/-(.)-/, '_$1-'),
    readFileSync(root + 'dessins/sons/' + f, 'base64'),
  ]),
);
const code = buildSync({
  stdin: {
    contents: `import { play, startSound } from './src/sound.js'; Object.assign(window, { play, startSound });`,
    resolveDir: root,
  },
  bundle: true,
  minify: true,
  format: 'iife',
  write: false,
}).outputFiles[0].text;
writeFileSync(
  root + 'ecoute-sons.html',
  `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Zone 51 : écoute des sons</title>
<style>body{margin:0 auto;max-width:640px;padding:16px;background:#14171a;color:#e8e4da;font:17px/1.45 system-ui}h1{font-size:22px;margin:0 0 6px}p{margin:0 0 14px;color:#b9b5aa}
.row{border-top:1px solid #333a40;padding:12px 0}.row b{display:block;margin-bottom:8px}.set{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
button{min-height:48px;border:1px solid #4a535b;border-radius:8px;background:#22282d;color:inherit;font:inherit}button.on{background:#c8792b;border-color:#c8792b;color:#14171a;font-weight:700}
#bar{position:sticky;bottom:0;background:#14171a;padding:12px 0;display:grid;grid-template-columns:1fr 1fr;gap:8px;border-top:1px solid #333a40}#sum{user-select:all;padding:8px 0}</style>
<h1>Quels sons pour les armes ?</h1><p>Touchez A, B ou C : le son se joue et devient votre choix. Retouchez pour entendre une autre prise. « Ancien » rejoue celui d’avant.</p>
<div id="list"></div><p id="sum"></p><div id="bar"><button id="scene">Jouer un combat</button><button id="copy">Copier mes choix</button></div>
<script>window.PACKED=${JSON.stringify({ sounds })}</script><script>${code}</script>
<script>
const NAMES={shot:'Tir au fusil',pistol:'Tir au pistolet',pump:'Fusil à pompe',hit:'Balle dans un ennemi',miss:'Balle dans le mur',blow:'Coup au contact',cut:'Couper, déblayer',flame:'Lance-flammes',jam:'Arme enrayée',ready:'Mise en veille',shock:'Décharge électrique'};
const pick=Object.fromEntries(Object.keys(NAMES).map(n=>[n,n==='cut'?'b':'a']));
const wait=s=>new Promise(r=>setTimeout(r,s));
// The first touch starts the sound engine, which then needs a moment to read the recordings.
let ready;const start=()=>ready??=(startSound(),wait(900));
const sum=()=>document.getElementById('sum').textContent=Object.entries(NAMES).map(([n,t])=>t+' : '+pick[n].toUpperCase()).join(' ; ');
for(const [n,title] of Object.entries(NAMES)){const row=document.createElement('div');row.className='row';row.innerHTML='<b>'+title+'</b><div class="set"></div>';
for(const v of ['a','b','c','']){const b=document.createElement('button');b.textContent=v?v.toUpperCase():'Ancien';b.dataset.of=n+v;if(pick[n]===v)b.className='on';
b.onclick=async()=>{if(v){pick[n]=v;for(const o of row.querySelectorAll('button'))o.classList.toggle('on',o===b);sum()}await start();play(v?n+'_'+v:n,0,1)};row.querySelector('.set').append(b)}list.append(row)}
sum();
const SCENE=[['ready',0,0,700],['shot',0,1,170],['miss',.6,4,620],['shot',0,1,170],['hit',.4,4,800],['pistol',-.6,2,170],['hit',.2,4,700],['pump',.6,2,1500],['jam',0,1,700],['blow',0,1,750],['flame',-.3,2,2200]];
document.getElementById('scene').onclick=async()=>{await start();for(const [n,side,far,pause] of SCENE){play(n+'_'+pick[n],side,far);await wait(pause)}};
document.getElementById('copy').onclick=async e=>{try{await navigator.clipboard.writeText(sum.textContent||document.getElementById('sum').textContent);e.target.textContent='Copié'}catch{getSelection().selectAllChildren(document.getElementById('sum'));e.target.textContent='Texte sélectionné'}};
</script></html>`,
);
