// Read-only by default. Set the domain in GitHub Pages separately.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = name => readFileSync(join(root, name), 'utf8');
const domain = 'malekgrowth.com';
const configured = existsSync(join(root,'CNAME'));
if (configured) assert.equal(read('CNAME').trim(), domain, 'Unexpected Pages domain');
const [mode, flag, ...extra] = process.argv.slice(2);
assert(['preview','production'].includes(mode) && (!flag || flag === '--apply') && !extra.length,
  'Usage: node .github/site-mode.mjs preview|production [--apply]');
const live = mode === 'production';
if (flag) assert.equal(live, configured, 'Requested mode disagrees with the GitHub Pages CNAME');

const rules = live ? `User-agent: *
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: GPTBot
Disallow: /

Sitemap: https://malekgrowth.com/sitemap.xml
Sitemap: https://malekgrowth.com/sitemap-videos.xml
` : 'User-agent: *\nDisallow: /\n';
const changes = new Map();
const active = '<script>(function(w,d){var done=0,ev=';
const paused = '<script type="text/plain" data-preview-gtm>(function(w,d){var done=0,ev=';
const fallback = /<noscript>(?:<!--preview-gtm )?(<iframe src="https:\/\/www\.googletagmanager\.com\/ns\.html\?id=[^"]+"[^>]*><\/iframe>)(?: -->)?<\/noscript>/g;
function render(html, production) {
  return html.replace(production ? paused : active, production ? active : paused)
    .replace(fallback, (_, frame) => '<noscript>' + (production ? frame : '<!--preview-gtm ' + frame + ' -->') + '</noscript>');
}
function collect(dir = '') {
  for (const entry of readdirSync(join(root,dir),{withFileTypes:true})) {
    if (entry.name.startsWith('.')) continue;
    const path = dir + entry.name;
    if (entry.isDirectory()) { collect(path + '/'); continue; }
    if (!path.endsWith('.html')) continue;
    const html = read(path);
    if (html.includes('<script>location.replace("')) continue;
    assert.equal(html.match(fallback)?.length, 1, path + ': check fallback tag');
    assert.equal(html.split(active).length + html.split(paused).length, 3, path + ': check GTM loader');
    const output = render(html,live);
    assert.equal(render(render(output,!live),live),output,path + ': mode change is not reversible');
    if (output !== html) changes.set(path,output);
  }
}
collect();
if (read('robots.txt').replaceAll('\r','') !== rules) changes.set('robots.txt',rules);
if (flag) for (const [name,body] of changes) writeFileSync(join(root,name),body);
console.log(mode, flag ? 'applied' : 'dry run', changes.size, 'files', 'CNAME unchanged');
