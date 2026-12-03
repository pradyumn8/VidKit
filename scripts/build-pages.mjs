// Generates one static HTML page per entry in config/site.mjs, plus the home
// page, sitemap.xml and robots.txt, and copies the ffmpeg.wasm core into
// site/public/ffmpeg so it is self-hosted.
import { mkdirSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE, PAGES, COMMON_FAQS } from '../config/site.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SITE_DIR = join(ROOT, 'site');
const PUBLIC_DIR = join(SITE_DIR, 'public');
const BASE_URL = SITE.url.replace(/\/$/, '');
const bySlug = Object.fromEntries(PAGES.map((p) => [p.slug, p]));

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const stripTags = (s) => String(s).replace(/<[^>]+>/g, '');
const jsonLd = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
const write = (file, content) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
};

const GROUPS = ['Compress', 'Convert', 'Edit'];

function header() {
  const nav = PAGES.filter((p) => p.nav)
    .map((p) => `<a href="/${p.slug}/">${esc(p.nav)}</a>`)
    .join('');
  return `<header class="site-header"><div class="wrap">
  <a class="logo" href="/"><span class="logo-mark" aria-hidden="true">▶</span>${esc(SITE.name)}</a>
  <nav class="nav">${nav}</nav>
</div></header>`;
}

function footer() {
  const cols = GROUPS.map(
    (g) => `<div><h3>${g}</h3><ul>${PAGES.filter((p) => p.group === g)
      .map((p) => `<li><a href="/${p.slug}/">${esc(p.h1)}</a></li>`)
      .join('')}</ul></div>`
  ).join('');
  return `<footer class="site-footer"><div class="wrap">
  <div class="footer-cols">${cols}</div>
  <p class="footer-note">🔒 All processing happens in your browser with FFmpeg + WebAssembly. Files are never uploaded.<br>© ${new Date().getFullYear()} ${esc(SITE.name)}</p>
</div></footer>`;
}

function layout({ title, description, path, body, schema = [] }) {
  const url = `${BASE_URL}${path}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(SITE.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#4f46e5">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/src/styles.css">
${schema.map(jsonLd).join('\n')}
</head>
<body>
${header()}
${body}
${footer()}
<script type="module" src="/src/app.js"></script>
</body>
</html>
`;
}

function toolPage(p) {
  const faqs = [...p.faqs, ...COMMON_FAQS];
  const related = p.related.map((s) => bySlug[s]).filter(Boolean);
  const steps = [
    'Choose or drop a video file — it opens instantly, nothing is uploaded.',
    'Adjust the settings if you like (the defaults are tuned for this page).',
    `Click “${p.button}” and download the result when it is ready.`,
  ];

  const body = `<main>
<section class="hero"><div class="wrap narrow">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> › <span>${esc(p.h1)}</span></nav>
  <h1>${esc(p.h1)}</h1>
  <p class="lead">${esc(p.lead)}</p>
  <div id="tool" class="tool" data-tool="${p.tool}" data-preset="${esc(JSON.stringify(p.preset))}" data-button="${esc(p.button)}">
    <noscript><p class="error">This tool needs JavaScript enabled.</p></noscript>
  </div>
  <ul class="badges"><li>🔒 No upload</li><li>✨ No watermark</li><li>⚡ No signup</li></ul>
</div></section>

<section class="content"><div class="wrap narrow">
  <h2>How to ${esc(p.h1.charAt(0).toLowerCase() + p.h1.slice(1))}</h2>
  <ol class="steps">${steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
  ${p.sections.map(([h, html]) => `<h2>${esc(h)}</h2><p>${html}</p>`).join('\n  ')}
  <h2>Frequently asked questions</h2>
  <div class="faq">${faqs.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
  <h2>Related tools</h2>
  <div class="cards">${related.map(card).join('')}</div>
</div></section>
</main>`;

  const path = `/${p.slug}/`;
  return layout({
    title: p.title,
    description: p.description,
    path,
    body,
    schema: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: `${p.h1} — ${SITE.name}`,
        url: `${BASE_URL}${path}`,
        description: p.description,
        applicationCategory: 'MultimediaApplication',
        operatingSystem: 'Any (runs in the browser)',
        browserRequirements: 'Requires JavaScript and WebAssembly',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'HowTo',
        name: `How to ${p.h1.toLowerCase()}`,
        step: steps.map((text, i) => ({ '@type': 'HowToStep', position: i + 1, text })),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqs.map(([q, a]) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: stripTags(a) },
        })),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${BASE_URL}/` },
          { '@type': 'ListItem', position: 2, name: p.h1, item: `${BASE_URL}${path}` },
        ],
      },
    ],
  });
}

function card(p) {
  return `<a class="card" href="/${p.slug}/"><strong>${esc(p.h1)}</strong><span>${esc(p.card)}</span></a>`;
}

function homePage() {
  const groups = GROUPS.map(
    (g) => `<h2>${g}</h2><div class="cards">${PAGES.filter((p) => p.group === g).map(card).join('')}</div>`
  ).join('\n');
  const body = `<main>
<section class="hero home"><div class="wrap narrow">
  <h1>${esc(SITE.tagline)}</h1>
  <p class="lead">${esc(SITE.description)}</p>
  <ul class="badges"><li>🔒 Files never leave your device</li><li>✨ No watermark</li><li>⚡ No signup</li></ul>
</div></section>
<section class="content"><div class="wrap">
${groups}
  <div class="narrow">
    <h2>Why browser-based?</h2>
    <p>Most online video tools upload your file to a server, process it there and make you wait for a download. ${esc(SITE.name)} runs <strong>FFmpeg</strong> — the engine behind almost every video app — directly in your browser via WebAssembly. Your videos stay private, there is no upload queue, and there are no daily limits.</p>
  </div>
</div></section>
</main>`;
  return layout({
    title: `${SITE.name} — ${SITE.tagline}`,
    description: SITE.description,
    path: '/',
    body,
    schema: [
      { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE.name, url: `${BASE_URL}/` },
    ],
  });
}

// ---- write pages
write(join(SITE_DIR, 'index.html'), homePage());
for (const p of PAGES) write(join(SITE_DIR, p.slug, 'index.html'), toolPage(p));

// ---- sitemap + robots
const today = new Date().toISOString().slice(0, 10);
const urls = ['/', ...PAGES.map((p) => `/${p.slug}/`)];
write(
  join(PUBLIC_DIR, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${BASE_URL}${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`
);
write(join(PUBLIC_DIR, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${BASE_URL}/sitemap.xml\n`);

// ---- self-host the ffmpeg core (skip when loading it from a CDN)
if (!(process.env.VITE_FFMPEG_ST_BASE && process.env.VITE_FFMPEG_MT_BASE)) {
  // st = single-thread (works everywhere), mt = multi-thread (needs COOP/COEP headers)
  const cores = { st: ['core', ['ffmpeg-core.js', 'ffmpeg-core.wasm']], mt: ['core-mt', ['ffmpeg-core.js', 'ffmpeg-core.wasm', 'ffmpeg-core.worker.js']] };
  for (const [dir, [pkg, files]] of Object.entries(cores)) {
    const src = join(ROOT, 'node_modules', '@ffmpeg', pkg, 'dist', 'esm');
    const dest = join(PUBLIC_DIR, 'ffmpeg', dir);
    mkdirSync(dest, { recursive: true });
    for (const f of files) {
      if (!existsSync(join(src, f))) throw new Error(`Missing @ffmpeg/${pkg}/${f} — run npm install`);
      copyFileSync(join(src, f), join(dest, f));
    }
  }
}

console.log(`Generated ${PAGES.length + 1} pages, sitemap.xml and robots.txt`);
if (BASE_URL.includes('example.com')) console.warn('⚠  Set SITE.url in config/site.mjs to your real domain before deploying.');
