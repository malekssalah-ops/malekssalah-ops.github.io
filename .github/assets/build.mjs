// Minify src/*.css and src/*.js into <name>.<hash>.<ext> in the repository root, then point every page at the new names.
// Usage: cd .github/assets && npm ci && npm run build   (npm run check only verifies that the site matches src/)
import {createHash} from 'node:crypto';
import {existsSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {buildSync, transformSync} from 'esbuild';

const root = fileURLToPath(new URL('../../', import.meta.url));
const lf = text => text.replace(/\r\n/g, '\n');
const check = process.argv.includes('--check');
const problems = [];
const pages = new Map();
function collect(dir = '') {
  for (const item of readdirSync(root + dir, {withFileTypes: true})) {
    if (item.name.startsWith('.') || (dir === '' && item.name === 'assets')) continue;
    if (item.isDirectory()) collect(dir + item.name + '/');
    else if (item.name.endsWith('.html') || dir + item.name === '_headers') pages.set(dir + item.name, readFileSync(root + dir + item.name, 'utf8'));
  }
}
collect();
const original = new Map(pages);

for (const file of ['app.css', 'site.js', 'motion.js', 'case-studies.css', 'case-studies.js', 'home.css', 'home.js', 'result-scene.js']) {
  const [, name, ext] = file.match(/^(.+)\.(css|js)$/);
  const source = lf(readFileSync(new URL('src/' + file, import.meta.url), 'utf8'));
  // No target: syntax is never lowered or upgraded. Classic scripts keep their top-level names.
  const options = {minify: true, charset: 'utf8', legalComments: 'none',
    supported: {'inset-property': false},
  };
  // The scene imports three.js, so it is bundled; the banner keeps the library's licence notice.
  let code, warnings;
  if (file === 'result-scene.js') {
    const result = buildSync({...options, entryPoints: [fileURLToPath(new URL('src/' + file, import.meta.url))], bundle: true, format: 'iife', write: false,
      banner: {js: '/*! three.js 0.170.0 | MIT | https://threejs.org/license */'}});
    code = result.outputFiles[0].text;
    warnings = result.warnings;
  } else ({code, warnings} = transformSync(source, {...options, loader: ext}));
  problems.push(...warnings.map(w => `${file}: ${w.text}`));
  const output = `${name}.${createHash('sha256').update(code).digest('hex').slice(0, 10)}.${ext}`;
  // Older fingerprinted files stay so cached pages keep working.
  if (existsSync(root + output)) {
    if (lf(readFileSync(root + output, 'utf8')) !== code) problems.push(`${output} differs from its source`);
  } else if (check) problems.push(`missing ${output}`);
  else writeFileSync(root + output, code);
  const reference = new RegExp(`(?<=["/])${name}\\.[0-9a-f]{10}\\.${ext}`, 'g');
  let changed = 0;
  for (const [page, text] of pages) {
    const next = text.replace(reference, output);
    if (next === text) continue;
    changed++;
    pages.set(page, next);
    if (check) problems.push(`${page} points at an old ${file}`);
  }
  console.log(`${file}: ${Buffer.byteLength(source)} -> ${Buffer.byteLength(code)} bytes, ${output}, ${changed} files updated`);
}
if (!check) for (const [page, text] of pages) if (text !== original.get(page)) writeFileSync(root + page, text);
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
