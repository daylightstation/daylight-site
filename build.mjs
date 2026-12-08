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

  const total = categories.reduce((n, c) => n + (c.items?.length || 0), 0);
  const side = categories.map(c => {
    const id = slug(c.id || c.name);
    return `<li><a href="#${id}" data-cat="${id}">${esc(c.name)}<span class="hw-count">${c.items.length}</span></a></li>`;
  }).join('\n          ');

  const sections = categories.map(c => {
    if (!c.name || !Array.isArray(c.items) || !c.items.length) fail(`category ${c.id || '?'} needs a name and items`);
    const id = slug(c.id || c.name);
    const rows = c.items.map(item => {
      if (!item.name || !item.use) fail(`item in ${c.name} needs name and use`);
      const l = link(item, tag);
      const label = l.amazon ? (item.asin ? 'Amazon' : 'Search Amazon') : 'Maker';
      const note = item.note ? ` <span class="hw-note">${esc(item.note)}</span>` : '';
      const text = [item.name, item.use, item.note || ''].join(' ').toLowerCase();
      return `<li class="hw-row" data-text="${esc(text)}">
          <div class="hw-what"><h3>${esc(item.name)}</h3><p>${esc(item.use)}${note}</p></div>
          <a class="hw-link${item.asin ? ' exact' : ''}" href="${esc(l.href)}" rel="sponsored noopener" target="_blank">${label}</a>
        </li>`;
    }).join('\n        ');
    const blurb = c.blurb ? `<p class="hw-blurb">${esc(c.blurb)}</p>` : '';
    return `<section id="${id}" class="hw-cat" data-cat="${id}">
      <header class="hw-cat-head"><h2>${esc(c.name)}</h2><span class="hw-count">${c.items.length}</span></header>${blurb}
      <ul class="hw-list">
        ${rows}
      </ul>
    </section>`;
  }).join('\n\n      ');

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
      <a href="/hardware/" aria-current="page">Hardware</a>
      <a href="https://github.com/daylightstation/daylight-station">GitHub</a>
    </nav>
  </header>

  <main class="hw">
    <header class="hw-head">
      <h1>Hardware we use</h1>
      <p class="hw-lede">The devices Daylight Station runs on in our own home. None of it is required; it is what we have tested.</p>
    </header>

    <div class="hw-layout">
      <aside class="hw-side" aria-label="Filter hardware">
        <label class="hw-search"><span class="visually-hidden">Filter</span>
          <input type="search" id="hw-q" placeholder="Filter ${total} items" autocomplete="off">
        </label>
        <ul class="hw-cats">
          <li><a href="#" data-cat="" aria-current="true">All<span class="hw-count">${total}</span></a></li>
          ${side}
        </ul>
        <p class="hw-disclosure">As an Amazon Associate we earn from qualifying purchases. <strong>Amazon</strong> links go to the exact item we bought; <strong>Search Amazon</strong> links open a search.</p>
      </aside>

      <div class="hw-main">
      ${sections}
        <p class="hw-empty" hidden>Nothing matches that filter.</p>
      </div>
    </div>
  </main>

  <footer class="foot">
    <p>As an Amazon Associate we earn from qualifying purchases.</p>
    <p><a href="https://github.com/daylightstation/daylight-station">github.com/daylightstation/daylight-station</a></p>
  </footer>

  <script>
  (() => {
    const q = document.getElementById('hw-q');
    const links = [...document.querySelectorAll('.hw-cats a')];
    const sections = [...document.querySelectorAll('.hw-cat')];
    const empty = document.querySelector('.hw-empty');
    let cat = '';
    function apply() {
      const words = q.value.toLowerCase().split(/\\s+/).filter(Boolean);
      let shown = 0;
      for (const s of sections) {
        let n = 0;
        for (const r of s.querySelectorAll('.hw-row')) {
          const ok = (!cat || s.dataset.cat === cat) && words.every(w => r.dataset.text.includes(w));
          r.hidden = !ok; if (ok) n++;
        }
        s.hidden = n === 0; shown += n;
      }
      empty.hidden = shown > 0;
    }
    function pick(c, scroll) {
      cat = c;
      links.forEach(a => a.setAttribute('aria-current', String(a.dataset.cat === c)));
      apply();
      if (scroll) document.querySelector('.hw-main').scrollIntoView({ block: 'start', behavior: 'smooth' });
      history.replaceState(null, '', c ? '#' + c : location.pathname);
    }
    links.forEach(a => a.addEventListener('click', e => { e.preventDefault(); pick(a.dataset.cat, true); }));
    q.addEventListener('input', apply);
    const h = location.hash.slice(1);
    if (h && sections.some(s => s.dataset.cat === h)) pick(h, false);
  })();
  </script>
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
