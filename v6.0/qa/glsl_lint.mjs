// Extrait les shaders du bundle ALIZÉS et les parse avec un vrai parseur GLSL.
import { readFileSync } from 'node:fs';
import { parser } from '@shaderfrog/glsl-parser';

const html = readFileSync(process.argv[2], 'utf8');

function extract(name) {
  const i = html.indexOf(`const ${name} = \``);
  if (i < 0) throw new Error(name + ' introuvable');
  const j = html.indexOf('`;', i);
  return html.slice(i + `const ${name} = \``.length, j);
}

let fail = 0;
for (const name of ['fsG', 'fsC']) {
  const src = extract(name);
  try {
    parser.parse(src, { quiet: true });
    console.log(`ok   ${name} parse GLSL (${src.split('\n').length} lignes)`);
  } catch (e) {
    fail = 1;
    console.error(`FAIL ${name}: ${e.message}`);
  }
}
// le vertex shader (inchangé) aussi
const vsIdx = html.indexOf('const vs = `');
const vsSrc = html.slice(vsIdx + 'const vs = `'.length, html.indexOf('`;', vsIdx));
try {
  parser.parse(vsSrc, { quiet: true });
  console.log('ok   vs  parse GLSL');
} catch (e) {
  fail = 1;
  console.error('FAIL vs: ' + e.message);
}
process.exit(fail);
