// Build the site into dist/: copy the static files and generate
// hardware/index.html from hardware.yml.
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

const root = path.dirname(new URL(import.meta.url).pathname);
const out = path.join(root, 'dist');
const STATIC = ['index.html', 'styles.css', 'assets'];

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function fail(msg) { console.error('hardware.yml: ' + msg); process.exit(1); }

function link(item, tag) {
  if (item.asin) {
    if (!/^[A-Z0-9]{10}$/.test(item.asin)) fail(`bad ASIN "${item.asin}" for ${item.name}`);
    return { href: `https://www.amazon.com/dp/${item.asin}?tag=${tag}`, amazon: true };
  }
  if (item.url) {
    if (/(^|\.)amazon\./.test(new URL(item.url).hostname)) fail(`${item.name}: use asin or search for Amazon, not url`);
    return { href: item.url, amazon: false };
  }
  if (item.search) return { href: `https://www.amazon.com/s?k=${encodeURIComponent(item.search)}&tag=${tag}`, amazon: true };
  fail(`${item.name} needs asin, url or search`);
}

function renderHardware(data) {
  const { tag, categories } = data;
  if (!/^[\w-]+-\d+$/.test(tag || '')) fail('missing or bad tag');
  if (!Array.isArray(categories) || !categories.length) fail('no categories');

  const toc = categories.map(c => `<a href="#${slug(c.id || c.name)}">${esc(c.name)}</a>`).join('');
  const sections = categories.map(c => {
    if (!c.name || !Array.isArray(c.items) || !c.items.length) fail(`category ${c.id || '?'} needs a name and items`);
    const items = c.items.map(item => {
      if (!item.name || !item.use) fail(`item in ${c.name} needs name and use`);
      const l = link(item, tag);
      const label = l.amazon ? (item.asin ? 'View on Amazon' : 'Find on Amazon') : 'Product page';
      const note = item.note ? `<p class="hw-note">${esc(item.note)}</p>` : '';
      return `<li class="hw-item">
          <h3>${esc(item.name)}</h3>
          <p>${esc(item.use)}</p>${note}
          <a class="hw-link" href="${esc(l.href)}" rel="sponsored noopener" target="_blank">${label}</a>
        </li>`;
    }).join('\n        ');
    const blurb = c.blurb ? `<p class="hw-blurb">${esc(c.blurb)}</p>` : '';
    return `<section id="${slug(c.id || c.name)}" class="hw-cat">
      <h2>${esc(c.name)}</h2>${blurb}
      <ul class="hw-grid">
        ${items}
      </ul>
    </section>`;
  }).join('\n\n    ');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Hardware we use: Daylight Station</title>
  <meta name="description" content="The tablets, sensors, printers, scanners and other hardware we run Daylight Station on, grouped by what they do.">
  <link rel="icon" href="/assets/logo.svg" type="image/svg+xml">
  <link rel="preload" href="/assets/fonts/roboto-condensed-600.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <header class="nav">
    <a class="brand" href="/"><img src="/assets/logo.svg" width="32" height="32" alt="">Daylight Station</a>
    <nav>
      <a href="/#areas">What it does</a>
      <a href="/hardware/">Hardware</a>
      <a href="https://github.com/daylightstation/daylight-station">GitHub</a>
    </nav>
  </header>

  <main class="hw">
    <header class="hw-head">
      <h1>Hardware we use</h1>
      <p class="lede">The devices Daylight Station runs on in our own home, grouped by what they do. Nothing here is required: these are the parts we have tested, not a shopping list.</p>
      <p class="hw-disclosure">As an Amazon Associate we earn from qualifying purchases. Links marked “Find on Amazon” open a search, because we have not pinned an exact listing.</p>
      <nav class="hw-toc" aria-label="Categories">${toc}</nav>
    </header>

    ${sections}
  </main>

  <footer class="foot">
    <p>As an Amazon Associate we earn from qualifying purchases.</p>
    <p><a href="https://github.com/daylightstation/daylight-station">github.com/daylightstation/daylight-station</a></p>
  </footer>
</body>
</html>
`;
}

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
for (const f of STATIC) fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });

const data = yaml.load(fs.readFileSync(path.join(root, 'hardware.yml'), 'utf8'));
fs.mkdirSync(path.join(out, 'hardware'));
fs.writeFileSync(path.join(out, 'hardware/index.html'), renderHardware(data));
const n = data.categories.reduce((s, c) => s + c.items.length, 0);
console.log(`built dist/ with hardware page: ${data.categories.length} categories, ${n} items`);
