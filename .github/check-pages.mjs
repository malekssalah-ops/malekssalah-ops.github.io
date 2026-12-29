// Run with Node 18+ from any directory. Reads the deployable site without network access.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFileSync(join(root, file), 'utf8');
const host = 'https://malekgrowth.com';
const errors = [];
function check(value, message) {
  if (!value) errors.push(message);
}
const tag = (xml, key) => xml.split('<' + key + '>')[1]?.split('</' + key + '>')[0];
function sitemap(file) {
  const entries = new Map();
  for (const [block] of read(file).matchAll(/<url>[\s\S]*?<\/url>/g)) {
    const url = tag(block, 'loc');
    check(url?.startsWith(host + '/'), file + ': invalid URL ' + url);
    check(!entries.has(url), file + ': duplicate ' + url);
    entries.set(url, block);
  }
  check(entries.size, file + ': empty');
  return entries;
}
const pages = sitemap('sitemap.xml');
const videos = sitemap('sitemap-videos.xml');
const routes = new Map();
const assets = new Set();
const aliases = new Map();
const files = new Set();
function collect(dir = '') {
  for (const item of readdirSync(join(root, dir), { withFileTypes: true })) {
    if (item.name.startsWith('.')) continue;
    const name = dir + item.name;
    if (item.isDirectory()) collect(name + '/');
    else files.add(name);
  }
}
collect();
check(existsSync(join(root,'.nojekyll')), 'Missing .nojekyll');
for (const file of files) {
  if (!file.endsWith('.html') || file === '404.html') continue;
  const html = read(file);
  const alias = html.match(/<script>location\.replace\("([^"]+)"/)?.[1];
  if (alias) {
    aliases.set(file, alias);
    continue;
  }
  const route = file === 'index.html' ? '/' : '/' + file.slice(0,-5);
  routes.set(route, file);
  check(html.includes('location.pathname==="/' + file + '")location.replace("' + route + '"+location.search+location.hash)'), file + ': clean URL redirect');
}
for (const [file, target] of aliases) check(routes.has(target), file + ': missing destination ' + target);
let refs = 0;
const live = files.has('CNAME');
const sectionIds = new Map();
const sections = [];
let images = 0;
for (const [route, file] of [...routes, ['/404.html', '404.html']]) {
  const html = read(file);
  const ids = Array.from(html.matchAll(/\sid="([^"]+)"/g), m => m[1]);
  sectionIds.set(route, new Set(ids));
  check(ids.length === sectionIds.get(route).size, file + ': duplicate IDs');
  check(html.match(/<h1\b/gi)?.length === 1, file + ': expected one H1');
  check(html.includes('<script type="text/plain" data-preview-gtm>') === !live, file + ': check analytics mode');
  check(html.includes('<noscript><iframe src="https://www.googletagmanager.com/') === live, file + ': check analytics fallback');
  for (const [image] of html.matchAll(/<img\b[^>]*>/gi)) {
    images++;
    check(/\salt="/i.test(image), file + ': missing image alt attribute');
  }
  for (const [, attr, value] of html.matchAll(/\s(href|src|poster|srcset)="([^"]+)"/gi)) {
    const urls = attr === 'srcset' ? value.split(',').map(v => v.trim().split(/\s+/)[0]) : [value];
    for (const ref of urls) {
      const url = new URL(ref, host + route);
      if (url.origin !== host) continue;
      const path = decodeURIComponent(url.pathname);
      if (url.hash && attr === 'href') sections.push([file, path, decodeURIComponent(url.hash.slice(1))]);
      check(files.has(path.slice(1)) || files.has(path.slice(1) + '.html') || routes.has(path), file + ': missing ' + path);
      refs++;
    }
  }
}
for (const [file, path, id] of sections) {
  check(sectionIds.get(path)?.has(id), file + ': missing section ' + path + '#' + id);
}
console.log(sections.length, 'section links,', images, 'image tags,', live ? 'production' : 'preview');
console.log(refs, 'local references,', aliases.size, 'legacy aliases');
for (const url of pages.keys()) check(routes.has(new URL(url).pathname), 'Unmapped URL ' + url);
for (const url of videos.keys()) check(pages.has(url), 'Video page absent from main sitemap ' + url);
const fields = new Map();
let videoCount = 0;
for (const [path, file] of routes) {
  const url = host + path;
  const html = read(file);
  check(pages.has(url) !== /name="robots" content="[^"]*noindex/i.test(html), file + ': check sitemap and noindex');
  for (const [, name] of html.matchAll(/(?:href|src)="\/?([^"/?]+\.[a-f0-9]{10}\.(?:css|js))"/g)) assets.add(name);
  if (!pages.has(url)) continue;
  check(html.includes('rel="canonical" href="' + url + '"'), file + ': canonical mismatch');
  for (const [key, text] of [
    ['title', html.match(/<title>(.*?)<\/title>/is)?.[1]],
    ['description', html.match(/<meta name="description" content="([^"]*)"/i)?.[1]],
  ]) {
    const id = key + ':' + text;
    check(text?.trim(), file + ': empty ' + key);
    check(!fields.has(id), file + ': duplicate ' + key + ' with ' + fields.get(id));
    fields.set(id, file);
  }
  const nodes = Array.from(html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi),
    match => JSON.parse(match[1])).flatMap(data => data['@graph'] || [data]);
  const byId = new Map(nodes.filter(n => n['@id']).map(n => [n['@id'], n]));
  const clip = videos.get(url);
  check(nodes.some(n => n['@type'] === 'VideoObject') === !!clip, file + ': video sitemap mismatch');
  for (const node of nodes) {
    if (node['@type'] === 'Article') check(!node.breadcrumb, file + ': breadcrumb belongs on WebPage');
    if (node.breadcrumb?.['@id']) {
      check(byId.get(node.breadcrumb['@id'])?.['@type'] === 'BreadcrumbList', file + ': unresolved breadcrumb');
    }
    if (node['@type'] !== 'VideoObject' || !clip) continue;
    videoCount++;
    check(node.embedUrl !== url, file + ': watch page used as embed URL');
    check(tag(clip, 'lastmod') === tag(pages.get(url), 'lastmod'), file + ': sitemap dates disagree');
    for (const [key, xmlKey, attribute] of [['contentUrl', 'content_loc', 'src'], ['thumbnailUrl', 'thumbnail_loc', 'poster']]) {
      const resource = node[key];
      check(resource && resource === tag(clip, 'video:' + xmlKey), file + ': sitemap mismatch for ' + key);
      if (!resource?.startsWith(host + '/')) continue;
      const relative = resource.slice(host.length);
      check(existsSync(join(root, relative)), file + ': missing ' + relative);
      check(html.includes(attribute + '="' + relative + '"'), file + ': check video ' + attribute);
    }
  }
}
for (const file of assets) {
  const fingerprint = createHash('sha256').update(read(file).replace(/\r\n/g, '\n')).digest('hex').slice(0, 10);
  check(file.includes('.' + fingerprint + '.'), file + ': incorrect fingerprint');
}
if (!live) {
  check(read('robots.txt').trim().replaceAll('\r','') === 'User-agent: *\nDisallow: /', 'Keep the public preview blocked in robots.txt');
} else {
  check(read('CNAME').trim() === new URL(host).hostname, 'Unexpected production domain');
  const rules = read('robots.txt').replaceAll('\r','');
  check(/^User-agent: \*\nAllow: \/\n\n/.test(rules), 'Review domain indexing');
  for (const file of ['sitemap.xml','sitemap-videos.xml']) {
    check(rules.split('\n').includes('Sitemap: ' + host + '/' + file), 'Missing sitemap ' + file);
  }
}
console.log(routes.size, 'routes,', pages.size, 'sitemap URLs,', videoCount, 'videos,', assets.size, 'CSS/JS assets');
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
}
