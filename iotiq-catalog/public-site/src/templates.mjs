// The one set of templates for the public site. Pure functions: data in, HTML out.
import { svg, SPRITES } from './pixel.mjs';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const win = (title, body, { tag = 'h2', cls = '', id = '' } = {}) =>
  `<section class="win ${cls}"${id ? ` id="${id}"` : ''} aria-labelledby="${id || slugify(title)}-t"><div class="win-bar"><${tag} id="${id || slugify(title)}-t">${esc(title)}</${tag}><span class="win-btns" aria-hidden="true"><i></i><i></i><i></i></span></div><div class="win-body">${body}</div></section>`;
const slugify = (s) => String(s).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const SPOT_LABEL = { wall: 'Wall switchboard', ceiling: 'Ceiling', window: 'Window', door: 'Main door', table: 'In your hand', panel: 'Electrical panel', tank: 'Water tank and pump', gate: 'Gate', corner: 'Room corner' };

function clip(s, max) {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,.;:]$/, '') + '…';
}
const pageTitle = (t) => `${clip(t, 43)} | IOTIQ CATALOG`;

// Minimal, safe text format for owner-edited pages: "## " headings, "- " lists, blank-line paragraphs.
function prose(text) {
  return String(text).trim().split(/\n{2,}/).map((block) => {
    if (block.startsWith('## ')) return `<h2>${esc(block.slice(3))}</h2>`;
    const lines = block.split('\n');
    if (lines.every((l) => l.startsWith('- '))) return `<ul>${lines.map((l) => `<li>${esc(l.slice(2))}</li>`).join('')}</ul>`;
    return `<p>${lines.map(esc).join('<br>')}</p>`;
  }).join('');
}

// Thumbnails (<= 200 CSS px) use the 320 px file only; large images get the full srcset.
function picture(img, alt, { large = false } = {}) {
  if (!img) return `<div class="ph" role="img" aria-label="${esc(alt)}: image coming soon">IMAGE<br>COMING<br>SOON</div>`;
  const set = (f) => (large ? `srcset="${img[f + '320']} 320w, ${img[f + '640']} 640w" sizes="(min-width:56rem) 20rem, 90vw"` : `srcset="${img[f + '320']}"`);
  return `<picture><source type="image/avif" ${set('avif')}><img src="${img.webp320}" ${large ? set('webp') : ''} width="320" height="320" alt="${esc(alt)}" loading="lazy" decoding="async"></picture>`;
}

function layout(ctx, { title, desc, path, body, crumbs = [], ld = [], ogImage, ogType = 'website', active = '' }) {
  const { site, a, base } = ctx;
  const url = site.baseUrl + path;
  const trail = [{ name: 'Home', path: '/' }, ...crumbs];
  const ldAll = [ctx.orgLd, ...(crumbs.length ? [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: trail.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: site.baseUrl + c.path })) }] : []), ...ld];
  const nav = [['Home', '/'], ['About', '/about/'], ['Categories', '/categories/'], ['Contact', '/contact/']];
  const og = ctx.abs(ogImage || a.og);
  return `<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="${ogType}"><meta property="og:site_name" content="IOTIQ CATALOG"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(og)}"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#11271C"><link rel="icon" href="${base}favicon.png" type="image/png"><link rel="apple-touch-icon" href="${base}apple-touch-icon.png">
<link rel="preload" href="${a.fontDisplay}" as="font" type="font/woff2" crossorigin><link rel="preload" href="${a.fontBody}" as="font" type="font/woff2" crossorigin>
<style>${a.css}</style><script type="module" src="${a.mainJs}"></script>
${ldAll.map((o) => `<script type="application/ld+json">${json(o)}</script>`).join('')}
</head><body><a class="skip" href="#main">Skip to content</a>
<header class="hdr"><div class="wrap"><a class="brand" href="${base}"><img class="logo" src="${a.logo}" width="180" height="39" alt="IOTIQ"><span>CATALOG</span></a>
<nav class="nav" aria-label="Main"><ul>${nav.map(([n, p]) => `<li><a href="${base}${p.slice(1)}"${active === p ? ' aria-current="page"' : ''}>${n}</a></li>`).join('')}</ul></nav>
<a class="btn btn-enter" href="${base}categories/">Enter</a></div></header>
<main id="main">${crumbs.length ? `<nav class="crumbs wrap" aria-label="Breadcrumb"><ol>${trail.map((c, i) => `<li>${i === trail.length - 1 ? `<span aria-current="page">${esc(c.name)}</span>` : `<a href="${base}${c.path.slice(1)}">${esc(c.name)}</a>`}</li>`).join('')}</ol></nav>` : ''}${body}</main>
${footer(ctx)}</body></html>`;
}

function footer({ site, a, base, pages }) {
  const c = site.contact;
  const legal = pages.filter((p) => p.legal);
  return `<footer class="ftr"><div class="wrap">
<div><img class="flogo" src="${a.logo}" width="180" height="39" alt="IOTIQ" loading="lazy"><h2>Contact</h2><address><p><a href="tel:${esc(c.phone.replace(/\s/g, ''))}">${esc(c.phone)}</a><br><a href="https://${esc(c.web.replace(/^https?:\/\//, ''))}" rel="noopener">${esc(c.web)}</a></p></address></div>
<div><h2>${esc(c.zoneLabel)}</h2><address><p>${esc(c.address)}</p></address></div>
<div><h2>Legal</h2><ul>${legal.map((p) => `<li><a href="${base}${p.slug}/">${esc(p.title)}</a></li>`).join('')}</ul></div>
<img class="mascot pxi" src="${a.mascot}" width="112" height="128" alt="Qbit, the IOTIQ pixel robot mascot" loading="lazy"></div>
<p class="legal">© ${new Date().getFullYear()} ACS Technologies Limited · IOTIQ CATALOG · Made with pixels</p></footer>`;
}

const catIcon = { 0: SPRITES.bulb, 1: SPRITES.sofa, 2: SPRITES.shield, 3: SPRITES.knx };
const badgeIcon = [SPRITES.plug, SPRITES.mic, SPRITES.globe, SPRITES.plate];

function thumbs(ctx, list) {
  return `<ul class="thumbs">${list.map((p) => `<li><a href="${ctx.base}products/${p.slug}/">${picture(ctx.img(p), p.name)}${esc(p.name)}</a></li>`).join('')}</ul>`;
}

export function home(ctx) {
  const { site, a, base, cats } = ctx;
  const body = `<section class="hero"><div class="wrap"><div>
<h1><span class="o">IOTIQ</span> <span class="t">CATALOG</span></h1>
<p class="tagline">${esc(site.tagline)}</p>
<div class="ctas"><a class="btn btn-solid" href="${base}categories/">+ View Products</a><a class="btn" href="${base}about/">Learn More<span class="vh"> about IOTIQ</span></a></div>
<p class="badge-best">Best experienced<br>in a smart home</p></div>
<img class="hero-art pxi" src="${a.hero}" width="528" height="480" alt="Pixel art of an IOTIQ smart touch panel" fetchpriority="high"></div>
<nav class="side" aria-label="Quick links"><a href="${base}">${svg(SPRITES.house)}HOME</a><a href="${base}about/">${svg(SPRITES.page)}ABOUT</a><a href="${base}categories/">${svg(SPRITES.box)}PRODUCTS</a><a href="${base}contact/">${svg(SPRITES.mail)}CONTACT</a></nav></section>
<section class="band band-gold" aria-labelledby="about-t"><div class="wrap about">${svg(SPRITES.smiley, { cls: 'smile' })}
<div><h2 id="about-t">Hello!</h2><p>${esc(site.intro)}</p><p>${esc(site.history)}</p></div>
<ul class="badges">${site.badges.map((b, i) => `<li>${svg(badgeIcon[i % 4])}${esc(b)}</li>`).join('')}</ul></div></section>
<section class="band band-ivory" aria-labelledby="cats-t"><div class="wrap"><h2 id="cats-t">Categories</h2><div class="grid">
${cats.map((c, i) => win(c.name, `${svg(catIcon[i % 4])}<p>${esc(c.products.slice(0, 4).map((p) => p.name).join(' · '))}${c.products.length > 4 ? ' and more' : ''}</p><a class="more" href="${base}categories/${c.slug}/">Open ${esc(c.name)} →</a>`, { tag: 'h3', cls: 'cat-card', id: `cat-${c.slug}` })).join('')}
</div></div></section>
<section class="band band-cream" aria-labelledby="feat-t"><div class="wrap"><h2 id="feat-t" class="vh">Featured products</h2><div class="featured">
${cats.map((c) => win(`Featured Products: ${c.name}`, thumbs(ctx, c.products) + extraLinks(ctx, c), { tag: 'h3', id: `feat-${c.slug}` })).join('')}
</div></div></section>`;
  return layout(ctx, { title: 'IOTIQ CATALOG | Smart Home & Building Automation', desc: clip(`IOTIQ CATALOG: smart touch panels, retrofits, curtains, water and gate automation, smart locks, security sensors and KNX. ${site.tagline}`, 155), path: '/', body, active: '/' });
}

function extraLinks(ctx, c) {
  const extra = ctx.pages.filter((p) => p.category === c.slug);
  return extra.length ? `<p>${extra.map((p) => `<a href="${ctx.base}${p.slug}/">${esc(p.title)} →</a>`).join(' &nbsp; ')}</p>` : '';
}

export function categoryIndex(ctx) {
  const body = `<div class="wrap page"><h1>Product Categories</h1><div class="grid">${ctx.cats.map((c, i) => win(c.name, `${svg(catIcon[i % 4])}<p>${c.products.length} products</p><a class="more" href="${ctx.base}categories/${c.slug}/">Open ${esc(c.name)} →</a>`, { cls: 'cat-card', id: `c-${c.slug}` })).join('')}</div></div>`;
  return layout(ctx, { title: pageTitle('Product Categories'), desc: 'Browse IOTIQ smart home categories: Smart Living Essentials, Comfort & Convenience, Security & Access and Wired Automation (KNX).', path: '/categories/', body, crumbs: [{ name: 'Categories', path: '/categories/' }], active: '/categories/' });
}

export function category(ctx, c) {
  const body = `<div class="wrap page"><h1>${esc(c.name)}</h1>${win(`${c.products.length} products`, thumbs(ctx, c.products) + extraLinks(ctx, c), { id: 'list' })}</div>`;
  return layout(ctx, {
    title: pageTitle(c.name), desc: clip(`${c.name} from IOTIQ: ${c.products.map((p) => p.name).join(', ')}.`, 155), path: `/categories/${c.slug}/`, body,
    crumbs: [{ name: 'Categories', path: '/categories/' }, { name: c.name, path: `/categories/${c.slug}/` }], active: '/categories/',
  });
}

export function product(ctx, p, c, related) {
  const { base, site, a } = ctx;
  const img = ctx.img(p), poster = img ? img.poster : a.placeholder, s = p.scene;
  const appSpot = /app|mobile|phone|anywhere|remote/i.test(p.features.join(' ')) && p.slug !== 'mobile-app';
  const spots = [{ id: s.spot, label: p.name, text: `${SPOT_LABEL[s.spot]}: ${p.whatIs}` }, ...(appSpot ? [{ id: 'table', label: 'IOTIQ Mobile App', text: `Control ${p.name} from your phone with the IOTIQ Mobile App.`, link: `${base}products/mobile-app/` }] : [])]
    .filter((x, i, arr) => arr.findIndex((y) => y.id === x.id) === i);
  const cfg = { model: p.model, glb: p.glbUrl || null, scene: { room: s.room, spot: s.spot }, spots: spots.map((x) => x.id) };
  const room = a.rooms[s.room];
  const mark = (cls) => `<span class="mark s-${s.spot} ${cls}">${cls === 'bad' ? '!' : `<img class="pxi" src="${poster}" width="48" height="48" alt="">`}</span>`;
  const body = `<div class="wrap page stack">
<div class="p-head"><section class="win" aria-labelledby="v-t"><div class="win-bar"><h2 id="v-t">3D view</h2><span class="win-btns" aria-hidden="true"><i></i><i></i><i></i></span></div>
<div class="stage" data-3d="viewer"><img class="pxi" src="${poster}" width="480" height="360" alt="Pixel-art picture of ${esc(p.name)}" fetchpriority="high"></div>
<div class="tools"><button class="btn needs-3d" type="button" data-act="explode" aria-pressed="false" disabled>Explode</button><p class="hint needs-3d">Drag the model to orbit it.</p></div></section>
<div><h1>${esc(p.name)}</h1><p class="lead">${esc(p.tagline)}</p>${picture(img, p.name, { large: true })}
<div class="ctas"><a class="btn btn-solid call" href="tel:${esc(site.contact.phone.replace(/\s/g, ''))}">Call ${esc(site.contact.phone)}</a></div></div></div>
${win('What is it?', `<p>${esc(p.whatIs)}</p><h3>A short history</h3><p>${esc(p.history)}</p>`, { id: 'what' })}
<section class="win ba" aria-labelledby="ba-t"><div class="win-bar"><h2 id="ba-t">Before vs after IOTIQ</h2><span class="win-btns" aria-hidden="true"><i></i><i></i><i></i></span></div>
<div class="ba-cap"><p class="b"><strong>Before</strong>${esc(s.before)}</p><p class="a"><strong>After</strong>${esc(s.after)}</p></div>
<div class="stage" data-3d="compare"><div class="layer"><img class="pxi" src="${room.before}" width="640" height="400" alt="Before: an ordinary ${esc(s.room)} without ${esc(p.name)}">${mark('bad')}</div>
<div class="layer after"><img class="pxi" src="${room.after}" width="640" height="400" alt="After: the same ${esc(s.room)} with ${esc(p.name)}">${mark('good')}</div><span class="divider" aria-hidden="true"></span></div>
<label>Drag to compare before and after<input type="range" min="0" max="100" value="50" data-act="split"></label></section>
<div class="fb">${win('Key features', `<ul class="cards">${p.features.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>`, { id: 'features' })}${win('Benefits', `<ul class="cards benefits">${p.benefits.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>`, { id: 'benefits' })}</div>
<section class="win" aria-labelledby="how-t"><div class="win-bar"><h2 id="how-t">How it works in your home</h2><span class="win-btns" aria-hidden="true"><i></i><i></i><i></i></span></div>
<div class="stage" data-3d="tour"><img class="pxi" src="${room.after}" width="640" height="400" alt="A ${esc(s.room)} showing where ${esc(p.name)} sits">
${spots.map((x, i) => `<button class="hotspot s-${x.id}" type="button" data-spot="${x.id}" aria-expanded="${i === 0}" aria-controls="tip" aria-label="${esc(x.label)}">${i + 1}</button>`).join('')}</div>
<div class="tip" id="tip" aria-live="polite">${spots.map((x, i) => `<p data-tip="${x.id}"${i ? ' hidden' : ''}><strong>${esc(x.label)}.</strong> ${esc(x.text)}${x.link ? ` <a href="${x.link}">About the IOTIQ Mobile App</a>` : ''}</p>`).join('')}</div></section>
${p.variants.length ? win('Variants', `<ul class="variants">${p.variants.map((v) => `<li><a href="${base}products/${v.slug}/"${v.slug === p.slug ? ' aria-current="page"' : ''}>${esc(v.label)}</a></li>`).join('')}</ul>`, { id: 'variants' }) : ''}
${win('Related products', thumbs(ctx, related) + `<div class="ctas"><a class="btn btn-solid call" href="tel:${esc(site.contact.phone.replace(/\s/g, ''))}">Call us: ${esc(site.contact.phone)}</a></div>`, { id: 'related' })}
</div><script type="application/json" id="cfg">${json(cfg)}</script>`;
  const desc = clip(`${p.name} by IOTIQ: ${p.features.join(', ')}. ${p.benefits[0]}.`, 155);
  const prodLd = { '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: desc, brand: { '@type': 'Brand', name: 'IOTIQ' }, category: c.name, url: `${site.baseUrl}/products/${p.slug}/`, ...(img ? { image: ctx.abs(img.webp640) } : {}) };
  return layout(ctx, {
    title: pageTitle(p.seoTitle || p.name), desc, path: `/products/${p.slug}/`, body, ld: [prodLd], ogImage: img?.webp640, ogType: 'product', active: '/categories/',
    crumbs: [{ name: 'Categories', path: '/categories/' }, { name: c.name, path: `/categories/${c.slug}/` }, { name: p.name, path: `/products/${p.slug}/` }],
  });
}

export function contentPage(ctx, pg) {
  const c = pg.category && ctx.cats.find((x) => x.slug === pg.category);
  const crumbs = [...(c ? [{ name: 'Categories', path: '/categories/' }, { name: c.name, path: `/categories/${c.slug}/` }] : []), { name: pg.title, path: `/${pg.slug}/` }];
  const body = `<div class="wrap page"><h1>${esc(pg.title)}</h1><div class="prose">${prose(pg.body)}</div></div>`;
  return layout(ctx, { title: pageTitle(pg.title), desc: clip(`${pg.title} for IOTIQ CATALOG. ${pg.body.replace(/^## .*$/gm, '').replace(/\s+/g, ' ').trim()}`, 155), path: `/${pg.slug}/`, body, crumbs });
}

export function about(ctx) {
  const { site } = ctx;
  const body = `<div class="wrap page"><h1>About IOTIQ</h1><div class="prose"><p>${esc(site.intro)}</p><h2>Our story</h2><p>${esc(site.history)}</p><h2>Why IOTIQ</h2><ul>${site.badges.map((b) => `<li>${esc(b)}</li>`).join('')}</ul></div></div>`;
  return layout(ctx, { title: pageTitle('About IOTIQ'), desc: clip(`About IOTIQ, a sub-brand of ACS Technologies Limited. ${site.intro}`, 155), path: '/about/', body, crumbs: [{ name: 'About', path: '/about/' }], active: '/about/' });
}

export function contact(ctx) {
  const c = ctx.site.contact;
  const body = `<div class="wrap page"><h1>Contact IOTIQ</h1>${win(c.zoneLabel, `<address><p>${esc(c.address)}</p><p><a class="btn btn-solid call" href="tel:${esc(c.phone.replace(/\s/g, ''))}">Call ${esc(c.phone)}</a></p><p><a href="https://${esc(c.web.replace(/^https?:\/\//, ''))}" rel="noopener">${esc(c.web)}</a></p></address>`, { id: 'zone' })}</div>`;
  return layout(ctx, { title: pageTitle('Contact & Experience Zone'), desc: clip(`Call IOTIQ on ${c.phone} or visit our Experience Zone at ${c.address}.`, 155), path: '/contact/', body, crumbs: [{ name: 'Contact', path: '/contact/' }], active: '/contact/' });
}

export function notFound(ctx) {
  const body = `<div class="wrap page"><h1>404: Page not found</h1><p>This page took a wrong turn.</p><p><a class="btn btn-solid" href="${ctx.base}">Go home</a></p></div>`;
  return layout(ctx, { title: pageTitle('Page not found'), desc: 'The page you asked for does not exist on IOTIQ CATALOG.', path: '/404.html', body });
}
