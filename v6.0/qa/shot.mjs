#!/usr/bin/env node
// Capture d'écran du jeu dans Chromium headless (SwiftShader).
// Usage : node qa/shot.mjs <fichier.html> '<search>' <sortie.png> [attente_ms]
import { chromium } from 'playwright';

const [, , file, search = '', out = 'shot.png', waitMs = '2600'] = process.argv;
if (!file) { console.error('usage: node qa/shot.mjs <file.html> [?shot=..] [out.png] [wait_ms]'); process.exit(1); }

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });

await page.goto('file://' + file + search);
await page.waitForTimeout(Number(waitMs));
await page.screenshot({ path: out, timeout: 60000 });
await browser.close();
if (errors.length) { console.log(errors.slice(0, 6).join('\n')); process.exit(2); }
console.log('shot ok ->', out);
