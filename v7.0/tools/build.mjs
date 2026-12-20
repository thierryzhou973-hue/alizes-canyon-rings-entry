// Assembles src/*.js into one self-contained alizes.html (works from file://,
// no server, no module loader). Run: node tools/build.mjs  (or npm run build)
//
// Same tiny module bundler as the v6 repo root: each ES module keeps its own scope,
// wrapped in a factory, imports resolved through a local registry. Named
// imports/exports only — which is all src/ uses on purpose.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const srcRoot = join(root, 'src');
const entry = 'main.js';
const OUT_NAME = 'alizes.html';

const idOf = (abs) => relative(srcRoot, abs).split('\\').join('/');
const resolveImport = (fromId, spec) => idOf(resolve(srcRoot, dirname(fromId), spec));

const IMPORT_RE = /^import\s*\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"];?[ \t]*$/gm;

function parseNames(list) {
  return list
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const m = /^([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?$/.exec(s);
      if (!m) throw new Error(`import: cannot parse "${s}"`);
      return m[2] ? `${m[1]}: ${m[2]}` : m[1];
    })
    .join(', ');
}

function transform(id, code) {
  const deps = [];
  let out = code.replace(IMPORT_RE, (_all, names, spec) => {
    const dep = resolveImport(id, spec);
    deps.push(dep);
    return `const { ${parseNames(names)} } = __require(${JSON.stringify(dep)});`;
  });
  if (/^\s*import\s/m.test(out)) throw new Error(`${id}: unsupported import form`);

  const exported = [];
  out = out.replace(/^export\s+(function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm, (_m, kind, name) => {
    exported.push(name);
    return `${kind} ${name}`;
  });
  out = out.replace(/^export\s*\{([^}]*)\};?[ \t]*$/gm, (_m, list) => {
    for (const item of list.split(',').map((s) => s.trim()).filter(Boolean)) {
      const [local, alias] = item.split(/\s+as\s+/);
      exported.push(alias ? `${alias}: ${local}` : local);
    }
    return '';
  });
  if (/^\s*export\s/m.test(out)) throw new Error(`${id}: unsupported export form`);

  return { code: out, deps, exported };
}

function collect() {
  const modules = new Map();
  const order = [];
  const visit = (id) => {
    if (modules.has(id)) return;
    const abs = join(srcRoot, id);
    const raw = readFileSync(abs, 'utf8');
    const t = transform(id, raw);
    modules.set(id, t);
    for (const d of t.deps) visit(d);
    order.push(id);
  };
  visit(entry);
  return { modules, order };
}

function bundle() {
  const { modules, order } = collect();
  const parts = [];
  parts.push('(function () {');
  parts.push("'use strict';");
  parts.push('const __defs = Object.create(null);');
  parts.push('const __cache = Object.create(null);');
  parts.push(`function __require(id) {
  const hit = __cache[id];
  if (hit) return hit;
  const def = __defs[id];
  if (!def) throw new Error('module inconnu: ' + id);
  const ex = {};
  __cache[id] = ex;
  def(ex, __require);
  return ex;
}`);
  for (const id of order) {
    const m = modules.get(id);
    const tail = m.exported.length
      ? `\n${m.exported.map((e) => (e.includes(': ')
        ? `__exports[${JSON.stringify(e.split(': ')[0])}] = ${e.split(': ')[1]};`
        : `__exports.${e} = ${e};`)).join('\n')}\n`
      : '';
    parts.push(`// ── ${id} ──`);
    parts.push(`__defs[${JSON.stringify(id)}] = function (__exports, __require) {\n${m.code}${tail}\n};`);
  }
  parts.push(`__require(${JSON.stringify(entry)});`);
  parts.push('})();');
  const code = parts.join('\n');
  return { code, count: order.length, bytes: code.length };
}

const { code, count, bytes } = bundle();
const html = readFileSync(join(root, 'index.html'), 'utf8');
const marker = '<script type="module" src="./src/main.js"></script>';
if (!html.includes(marker)) throw new Error('index.html: module script tag not found');
const safe = code.replace(/<\/script/gi, '<\\/script');
const out = html.replace(marker, `<script>\n${safe}\n</script>`);
const outPath = join(root, OUT_NAME);
writeFileSync(outPath, out);
console.log(`${OUT_NAME}: ${count} modules, ${bytes} bytes of script, ${out.length} bytes total`);
