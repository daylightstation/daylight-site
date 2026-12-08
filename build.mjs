// Build the site into dist/: copy the static files and generate
// hardware/index.html from kits.yml.
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

const root = path.dirname(new URL(import.meta.url).pathname);
const out = path.join(root, 'dist');
const STATIC = ['index.html', 'styles.css', 'assets'];

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function fail(msg) { console.error('kits.yml: ' + msg); process.exit(1); }

function link(ex, tag) {
  if (ex.nolink) return null;
  if (ex.asin) {
    if (!/^[A-Z0-9]{10}$/.test(ex.asin)) fail(`bad ASIN "${ex.asin}" for ${ex.name}`);
    return { href: `https://www.amazon.com/dp/${ex.asin}?tag=${tag}`, label: 'Amazon', exact: true };
  }
  if (ex.url) {
    if (/(^|\.)amazon\./.test(new URL(ex.url).hostname)) fail(`${ex.name}: use asin or search for Amazon, not url`);
    return { href: ex.url, label: 'Maker', exact: true };
  }
  if (ex.search) return { href: `https://www.amazon.com/s?k=${encodeURIComponent(ex.search)}&tag=${tag}`, label: 'Search Amazon', exact: false };
  fail(`${ex.name} needs asin, url, search or nolink`);
}

function thumb(ex) {
  if (!ex.image) return '<span class="hw-thumb none" aria-hidden="true"></span>';
  if (!/^assets\/hardware\/[\w.-]+\.webp$/.test(ex.image)) fail(`${ex.name}: image must be assets/hardware/<name>.webp`);
  if (!fs.existsSync(path.join(root, ex.image))) fail(`${ex.name}: missing ${ex.image}`);
  if (!ex.image_source) fail(`${ex.name}: image needs image_source (the maker page it came from)`);
  return `<img class="hw-thumb" src="/${esc(ex.image)}" width="56" height="56" alt="" loading="lazy" decoding="async">`;
}

function renderHardware(data) {
  const { tag, parts, areas } = data;
  if (!/^[\w-]+-\d+$/.test(tag || '')) fail('missing or bad tag');
  if (!parts || !Array.isArray(areas) || !areas.length) fail('needs parts and areas');
  for (const [id, p] of Object.entries(parts)) {
    if (!p.role || !Array.isArray(p.examples) || !p.examples.length) fail(`part ${id} needs role and examples`);
    for (const ex of p.examples) if (!ex.name) fail(`part ${id}: example needs a name`);
  }

  const credits = Object.values(parts).flatMap(p => p.examples).filter(e => e.image_credit)
    .map(e => `<a href="${esc(e.image_source)}">${esc(e.name)}</a> by ${esc(e.image_credit)}`);
  const used = new Set();
  const kitNames = new Map();
  for (const a of areas) for (const k of a.kits || []) {
    if (!k.id || !k.name || !k.get || !Array.isArray(k.parts) || !k.parts.length) fail(`kit ${k.id || k.name || '?'} needs id, name, get and parts`);
    if (kitNames.has(k.id)) fail(`duplicate kit id ${k.id}`);
    kitNames.set(k.id, k.name);
  }
  const usedBy = new Map();
  for (const a of areas) for (const k of a.kits) for (const n of k.needs || []) {
    if (!kitNames.has(n)) fail(`kit ${k.id}: needs unknown kit "${n}"`);
    if (!usedBy.has(n)) usedBy.set(n, []);
    usedBy.get(n).push(k);
  }
  const jump = id => `<a href="#${esc(id)}" data-jump="${esc(id)}">${esc(kitNames.get(id))}</a>`;

  const partRow = (ref, kit) => {
    const r = typeof ref === 'string' ? { part: ref } : ref;
    const p = parts[r.part];
    if (!p) fail(`kit ${kit.id}: unknown part "${r.part}"`);
    used.add(r.part);
    const egs = p.examples.map((ex, i) => {
      const l = link(ex, tag);
      const a = l ? ` <a class="hw-link${l.exact ? ' exact' : ''}" href="${esc(l.href)}" rel="sponsored noopener" target="_blank">${l.label}</a>` : '';
      const note = ex.note ? ` <span class="hw-note">${esc(ex.note)}</span>` : '';
      return `<li><span class="hw-eg">${i ? 'or' : 'e.g.'}</span> ${esc(ex.name)}${a}${note}</li>`;
    }).join('');
    const tags = [
      r.optional ? '<span class="hw-tag">Optional</span>' : '',
      p.adapter ? '<span class="hw-tag adapter" title="Works through a device adapter. Ours is the supported example; other models need an adapter, and contributions are welcome.">Device adapter</span>' : '',
    ].join('');
    const why = r.note ? `<p class="hw-why">${esc(r.note)}</p>` : '';
    const text = [kit.name, p.role, ...p.examples.map(e => e.name), r.note || ''].join(' ').toLowerCase();
    return `<li class="hw-row${r.optional ? ' optional' : ''}" data-text="${esc(text)}">
            ${thumb(p.examples.find(e => e.image) || p.examples[0])}
            <div class="hw-what"><h3>${esc(p.role)}${tags}</h3>${why}<ul class="hw-egs">${egs}</ul></div>
          </li>`;
  };

  let total = 0;
  const side = [], sections = [];
  for (const a of areas) {
    const aid = slug(a.name);
    for (const k of a.kits) {
      total++;
      if (k.needs && !Array.isArray(k.needs)) fail(`kit ${k.id}: needs must be a list`);
      const needs = [
        k.needs?.length ? `<p class="hw-needs">Needs ${k.needs.map(jump).join(', ')}.</p>` : '',
        usedBy.has(k.id) ? `<p class="hw-needs">Used by ${usedBy.get(k.id).map(u => jump(u.id)).join(', ')}.</p>` : '',
        k.pick === 'one' ? `<p class="hw-pick">Any one of these${k.parts.some(r => r.optional) ? '; the optional parts work with either' : ''}</p>` : '',
      ].join('');
      sections.push(`<section id="${esc(k.id)}" class="hw-kit" data-area="${aid}">
        <header class="hw-kit-head"><p class="hw-area">${esc(a.name)}</p><h2>${esc(k.name)}</h2><p class="hw-get">${esc(k.get)}</p>${needs}</header>
        <ul class="hw-list" style="--rows:${Math.ceil(k.parts.length / 2)}">
          ${k.parts.map(ref => partRow(ref, k)).join('\n          ')}
        </ul>
      </section>`);
    }
    side.push(`<li><a href="#${aid}" data-area="${aid}">${esc(a.name)}<span class="hw-count">${a.kits.length}</span></a></li>`);
  }
  const unused = Object.keys(parts).filter(id => !used.has(id));
  if (unused.length) fail(`parts in no kit: ${unused.join(', ')}`);

  return { total, parts: Object.keys(parts).length, html: `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Hardware kits: Daylight Station</title>
  <meta name="description" content="What to get for each thing Daylight Station can do in your home, with the hardware we use as examples.">
  <link rel="icon" href="/assets/logo.svg" type="image/svg+xml">
  <link rel="preload" href="/assets/fonts/roboto-condensed-600.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/styles.css">
</head>
<body class="hw-page">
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
      <h1>Hardware</h1>
      <p class="hw-lede">Pick what you want your home to do and see what to get. Parts are named by their job; the models are the ones we use, as examples.</p>
    </header>

    <div class="hw-layout">
      <aside class="hw-side" aria-label="Kits">
        <label class="hw-search"><span class="visually-hidden">Filter</span>
          <input type="search" id="hw-q" placeholder="Filter kits and parts" autocomplete="off">
        </label>
        <ul class="hw-cats">
          <li><a href="#" data-area="" aria-current="true">All kits<span class="hw-count">${total}</span></a></li>
          ${side.join('\n          ')}
        </ul>
        <p class="hw-disclosure">As an Amazon Associate we earn from qualifying purchases. <strong>Amazon</strong> links go to the exact item we bought; <strong>Search Amazon</strong> links open a search. <strong>Device adapter</strong> marks a part whose other models need an adapter first; contributions are welcome.</p>
      </aside>

      <div class="hw-main">
        <div class="hw-kits">
      ${sections.join('\n\n      ')}
        </div>
        <p class="hw-empty" hidden>Nothing matches that filter.</p>
      </div>
    </div>
  </main>

  <footer class="foot">
    <p>As an Amazon Associate we earn from qualifying purchases.${credits.length ? ` Photos via Wikimedia Commons: ${credits.join('; ')}.` : ''}</p>
    <p><a href="https://github.com/daylightstation/daylight-station">github.com/daylightstation/daylight-station</a></p>
  </footer>

  <script>
  (() => {
    const q = document.getElementById('hw-q');
    const links = [...document.querySelectorAll('.hw-cats a')];
    const kits = [...document.querySelectorAll('.hw-kit')];
    const empty = document.querySelector('.hw-empty');
    let area = '';
    function apply() {
      const words = q.value.toLowerCase().split(/\\s+/).filter(Boolean);
      let shown = 0;
      for (const s of kits) {
        let n = 0;
        for (const r of s.querySelectorAll('.hw-row')) {
          const ok = (!area || s.dataset.area === area) && words.every(w => r.dataset.text.includes(w));
          r.hidden = !ok; if (ok) n++;
        }
        s.hidden = n === 0; shown += n;
      }
      empty.hidden = shown > 0;
    }
    function pick(a, scroll) {
      area = a;
      links.forEach(l => l.setAttribute('aria-current', String(l.dataset.area === a)));
      apply();
      if (scroll) document.querySelector('.hw-main').scrollIntoView({ block: 'start', behavior: 'smooth' });
      history.replaceState(null, '', a ? '#' + a : location.pathname);
    }
    links.forEach(l => l.addEventListener('click', e => { e.preventDefault(); pick(l.dataset.area, true); }));
    document.querySelectorAll('a[data-jump]').forEach(l => l.addEventListener('click', e => {
      e.preventDefault(); q.value = ''; pick('', false);
      document.getElementById(l.dataset.jump).scrollIntoView({ block: 'start', behavior: 'smooth' });
    }));
    q.addEventListener('input', apply);
    const h = location.hash.slice(1);
    if (h && links.some(l => l.dataset.area === h)) pick(h, false);
  })();
  </script>
</body>
</html>
` };
}

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
for (const f of STATIC) fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });

const page = renderHardware(yaml.load(fs.readFileSync(path.join(root, 'kits.yml'), 'utf8')));
fs.mkdirSync(path.join(out, 'hardware'));
fs.writeFileSync(path.join(out, 'hardware/index.html'), page.html);
console.log(`built dist/ with hardware page: ${page.total} kits, ${page.parts} parts`);
