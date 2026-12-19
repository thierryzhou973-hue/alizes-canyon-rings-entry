// build-hangar.mjs — assemble le game.html « tout-en-un » de la v6.0 :
//   1. tools/build-single.mjs emballe ALIZÉS (game/src/*) comme avant ;
//   2. les jeux compilés de depot-temporaire (hangar/*.html) sont injectés dans une balise
//      <script type="application/json" id="hangar-data"> avant le script principal ; du texte
//      inerte (pas exécuté au boot), parsé par game/src/hangar.js à l'ouverture du hangar.
// Run: node tools/build-hangar.mjs   (après avoir rebuildé les hangar/*.html si besoin)
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const target = join(root, 'game.html');

execFileSync(process.execPath, [join(root, 'tools', 'build-single.mjs')], { stdio: 'inherit' });

const mo = (p) => `${(statSync(p).size / 1048576).toFixed(2).replace('.', ',')} Mo`;

const GAMES = [
  {
    id: 'skytail',
    name: 'Skytail',
    tagline: 'Vol sans fin au-dessus d’un monde en anneau : étoiles à collecter, énergie à tenir, cycle jour/nuit, barrell roll.',
    meta: 'three.js 0.185 · TypeScript · licence MIT',
    file: 'hangar/skytail.html',
  },
  {
    id: 'drone-range',
    name: 'Drone Range',
    tagline: 'Choisis un drone, un terrain et une mission : physique venue des fichiers JSON, radar, LiDAR, 9 drones, 7 missions.',
    meta: 'React + three.js · TypeScript · licence AGPL-3.0',
    file: 'hangar/drone-range.html',
  },
  {
    id: 'webgl-flight-simulator',
    name: 'Flight Simulator',
    tagline: 'Simulateur WebGL : anneaux à traverser, obstacles qui coûtent des points de vie, souris pour piloter, chrono.',
    meta: 'three.js 0.160 · JavaScript · aucune licence déclarée',
    file: 'hangar/webgl-flight-simulator.html',
  },
];

const games = GAMES.map((g) => {
  const path = join(root, g.file);
  const html = readFileSync(path, 'utf8');
  return { id: g.id, name: g.name, tagline: g.tagline, meta: `${g.meta} · ${mo(path)}`, html };
});

// JSON dans une balise <script type="application/json"> : « < » devient \u003c pour qu'aucun
// </script> du contenu ne ferme la balise.
const json = JSON.stringify(games)
  .replace(/</g, '\\u003c')
  .replace(/\u2028/g, '\\u2028')
  .replace(/\u2029/g, '\\u2029');

let out = readFileSync(target, 'utf8');
const after = out.indexOf('</noscript>');
const at = out.indexOf('<script>', after);
if (after < 0 || at < 0) throw new Error('build-hangar: point d’injection introuvable dans game.html');
out = out.slice(0, at) + `<script type="application/json" id="hangar-data">${json}</script>\n  ` + out.slice(at);
writeFileSync(target, out);

const total = statSync(target).size;
console.log(`game.html v6.0 (hangar) : ${games.length} jeux embarqués, ${(total / 1048576).toFixed(2)} Mo`);
for (const g of games) console.log(`  - ${g.id}: ${(g.html.length / 1048576).toFixed(2)} Mo`);