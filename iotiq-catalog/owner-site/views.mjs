// Server-rendered owner pages. Every value is escaped; every form carries the CSRF token.
import { esc } from '../public-site/src/templates.mjs';

const ROOMS = ['living', 'bedroom', 'entrance', 'outdoor', 'utility'];
const SPOTS = ['wall', 'ceiling', 'window', 'door', 'table', 'panel', 'tank', 'gate', 'corner'];

export function page(title, body, { csrf, nav = true, flash = '' } = {}) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>${esc(title)} · IOTIQ Owner</title><link rel="icon" href="/static/mark.png" type="image/png"><link rel="stylesheet" href="/static/admin.css"><script src="/static/admin.js" defer></script></head><body${csrf ? ` data-idle="900"` : ''}>
<header><span class="brand"><img src="/static/logo.png" width="110" height="24" alt="IOTIQ"><span>Owner</span></span>${nav ? `<nav><a href="/">Dashboard</a><a href="/categories">Categories</a><a href="/products">Products</a><a href="/settings">Site settings</a><a href="/audit">Audit log</a><a href="/account">Account</a>
<form method="post" action="/logout"><input type="hidden" name="_csrf" value="${esc(csrf)}"><button>Log out</button></form></nav>` : ''}</header>
<main>${flash ? `<p class="flash" role="status">${esc(flash)}</p>` : ''}<h1>${esc(title)}</h1>${body}</main><p id="idle" hidden role="alert">Your session is about to expire. Save your work.</p></body></html>`;
}

const hidden = (csrf) => `<input type="hidden" name="_csrf" value="${esc(csrf)}">`;
const field = (label, name, value = '', type = 'text', extra = '') => `<label>${esc(label)}<input type="${type}" name="${name}" value="${esc(value)}" ${extra}></label>`;
const area = (label, name, value = '', rows = 4, hint = '') => `<label>${esc(label)}${hint ? ` <small>${esc(hint)}</small>` : ''}<textarea name="${name}" rows="${rows}">${esc(value)}</textarea></label>`;
const select = (label, name, opts, cur) => `<label>${esc(label)}<select name="${name}">${opts.map(([v, t]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const reauth = `<fieldset><legend>Confirm it is you</legend>${field('Current password', 'password', '', 'password', 'required autocomplete="current-password"')}${field('Authenticator or backup code', 'code', '', 'text', 'required autocomplete="one-time-code" inputmode="numeric"')}</fieldset>`;

export const login = (pre, error) => page('Sign in', `${error ? `<p class="error" role="alert">${esc(error)}</p>` : ''}
<form method="post" action="/login" class="card">${hidden(pre)}${field('Email', 'email', '', 'email', 'required autocomplete="username"')}${field('Password', 'password', '', 'password', 'required autocomplete="current-password" minlength="14"')}${field('Authenticator code (or backup code)', 'code', '', 'text', 'required autocomplete="one-time-code"')}<button>Sign in</button></form>`, { nav: false });

export const dashboard = (csrf, s, flash) => page('Dashboard', `<ul class="stats"><li><b>${s.products}</b> products (${s.published} published)</li><li><b>${s.categories}</b> categories</li><li>Last publish: <b>${esc(s.lastPublish || 'never')}</b></li></ul>
<div class="row"><form method="post" action="/preview">${hidden(csrf)}<button>Build preview</button></form><a class="button" href="/preview/">Open preview</a>
<form method="post" action="/publish">${hidden(csrf)}<button class="primary">Publish to live site</button></form></div>
${s.warnings.length ? `<h2>To confirm before go-live (${s.warnings.length})</h2><ul class="warn">${s.warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}`, { csrf, flash });

export const categories = (csrf, cats, flash) => page('Categories', `<table><thead><tr><th>Order</th><th>Name</th><th>Slug</th><th>Actions</th></tr></thead><tbody>
${cats.map((c, i) => `<tr><td>${i + 1}</td><td>${esc(c.name)}</td><td>${esc(c.slug)}</td><td class="row"><a href="/categories/${esc(c.slug)}">Edit</a>
<form method="post" action="/categories/${esc(c.slug)}/move">${hidden(csrf)}<input type="hidden" name="dir" value="up"><button${i ? '' : ' disabled'} aria-label="Move ${esc(c.name)} up">↑</button></form>
<form method="post" action="/categories/${esc(c.slug)}/move">${hidden(csrf)}<input type="hidden" name="dir" value="down"><button${i < cats.length - 1 ? '' : ' disabled'} aria-label="Move ${esc(c.name)} down">↓</button></form></td></tr>`).join('')}</tbody></table>
<h2>Add category</h2><form method="post" action="/categories" class="card">${hidden(csrf)}${field('Name', 'name', '', 'text', 'required maxlength="60"')}${field('Slug', 'slug', '', 'text', 'required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxlength="60"')}<button>Add</button></form>`, { csrf, flash });

export const categoryEdit = (csrf, c) => page(`Edit category: ${c.name}`, `<form method="post" class="card">${hidden(csrf)}${field('Name', 'name', c.name, 'text', 'required maxlength="60"')}<p>Slug: <code>${esc(c.slug)}</code></p><button>Save</button></form>`, { csrf });

export const products = (csrf, list, cats, flash) => page('Products', `<p><a class="button" href="/products/new">Add product</a></p><table><thead><tr><th>Name</th><th>Category</th><th>Status</th><th>Text</th></tr></thead><tbody>
${list.map((p) => `<tr><td><a href="/products/${esc(p.slug)}">${esc(p.name)}</a></td><td>${esc(cats.find((c) => c.slug === p.category)?.name || p.category)}</td><td>${p.published ? 'Published' : 'Hidden'}</td><td>${p.textConfirmed ? 'Confirmed' : '<span class="tag">OWNER TO CONFIRM</span>'}</td></tr>`).join('')}</tbody></table>`, { csrf, flash });

export function productEdit(csrf, p, cats, { flash, isNew = false } = {}) {
  const lines = (a) => (Array.isArray(a) ? a.join('\n') : a || '');
  const media = isNew ? '' : `<h2>Images and 3D model</h2>
<p>Image: ${p.image ? `<img src="/media/${esc(p.image)}" alt="" width="120" height="120">` : 'none (placeholder shown)'}</p>
<form method="post" action="/products/${esc(p.slug)}/media" enctype="multipart/form-data" class="card">${hidden(csrf)}<label>Upload JPG, PNG or WebP (max 5 MB) or GLB (max 300 KB)<input type="file" name="file" accept=".jpg,.jpeg,.png,.webp,.glb" required></label><button>Upload</button></form>
<p>3D model: ${p.glb ? 'custom .glb uploaded' : 'generated from settings'}</p>
${p.image || p.glb ? `<form method="post" action="/products/${esc(p.slug)}/media/remove" class="row">${hidden(csrf)}${p.image ? '<button name="kind" value="image">Remove image</button>' : ''}${p.glb ? '<button name="kind" value="glb">Remove .glb</button>' : ''}</form>` : ''}`;
  return page(isNew ? 'Add product' : `Edit: ${p.name}`, `<form method="post" class="card" action="${isNew ? '/products/new' : `/products/${esc(p.slug)}`}">${hidden(csrf)}
${field('Name', 'name', p.name, 'text', 'required maxlength="80"')}${field('Slug', 'slug', p.slug, 'text', 'required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxlength="80"')}
${field('SEO title (optional, max 43 characters)', 'seoTitle', p.seoTitle, 'text', 'maxlength="43"')}
${select('Category', 'category', cats.map((c) => [c.slug, c.name]), p.category)}${field('Tagline', 'tagline', p.tagline, 'text', 'maxlength="120"')}
${area('What is it', 'whatIs', p.whatIs, 3)}${area('History / evolution (2–3 short lines)', 'history', p.history, 3)}
<label class="check"><input type="checkbox" name="textConfirmed" value="1"${p.textConfirmed ? ' checked' : ''}> I confirm the "What is it" and history text</label>
${area('Key features', 'features', lines(p.features), 5, 'one per line, same wording as the catalogue')}${area('Benefits', 'benefits', lines(p.benefits), 5, 'one per line')}
${area('Variants', 'variants', Array.isArray(p.variants) ? p.variants.map((v) => `${v.label}|${v.slug}`).join('\n') : p.variants || '', 4, 'one per line: Label|product-slug')}
${area('Before (without IOTIQ)', 'before', p.scene?.before, 2)}${area('After (with IOTIQ)', 'after', p.scene?.after, 2)}
${select('Room', 'room', ROOMS.map((r) => [r, r]), p.scene?.room)}${select('Where it sits', 'spot', SPOTS.map((r) => [r, r]), p.scene?.spot)}
${area('3D model settings (JSON)', 'model', typeof p.model === 'string' ? p.model : JSON.stringify(p.model || { preset: 'box', w: 1, h: 1, d: 1, color: '#eeeeee', leds: 0 }), 3, 'advanced')}
<label class="check"><input type="checkbox" name="published" value="1"${p.published ? ' checked' : ''}> Published</label>
<button class="primary">Save</button></form>${media}`, { csrf, flash });
}

export const settings = (csrf, site, pages, flash) => page('Site settings', `<form method="post" class="card">${hidden(csrf)}
${area('Intro', 'intro', site.intro, 3)}${area('History', 'history', site.history, 3)}<label class="check"><input type="checkbox" name="historyConfirmed" value="1"${site.historyConfirmed ? ' checked' : ''}> I confirm the history text</label>
${field('Tagline', 'tagline', site.tagline)}${area('Badges', 'badges', site.badges.join('\n'), 4, 'one per line')}
${field('Phone', 'phone', site.contact.phone)}${field('Website', 'web', site.contact.web)}${field('Experience Zone label', 'zoneLabel', site.contact.zoneLabel)}${area('Address', 'address', site.contact.address, 2)}
<button class="primary">Save settings</button></form>
<h2>Legal and comparison pages</h2><ul>${pages.map((p) => `<li><a href="/pages/${esc(p.slug)}">${esc(p.title)}</a>${p.confirmed ? '' : ' <span class="tag">OWNER TO CONFIRM</span>'}</li>`).join('')}</ul>`, { csrf, flash });

export const pageEdit = (csrf, p) => page(`Edit page: ${p.title}`, `<form method="post" class="card">${hidden(csrf)}${field('Title', 'title', p.title, 'text', 'required maxlength="60"')}
${area('Body', 'body', p.body, 18, 'Blank line = new paragraph. "## " = heading. "- " = list item.')}<label class="check"><input type="checkbox" name="confirmed" value="1"${p.confirmed ? ' checked' : ''}> Content confirmed</label><button class="primary">Save</button></form>`, { csrf });

export const audit = (csrf, rows) => page('Audit log', `<table><thead><tr><th>Time (UTC)</th><th>Action</th><th>Detail</th><th>IP</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${new Date(r.ts).toISOString().replace('T', ' ').slice(0, 19)}</td><td>${esc(r.action)}</td><td>${esc(r.detail)}</td><td>${esc(r.ip)}</td></tr>`).join('')}</tbody></table>`, { csrf });

export const account = (csrf, flash, error) => page('Account', `${error ? `<p class="error" role="alert">${esc(error)}</p>` : ''}
<h2>Change password</h2><form method="post" action="/account/password" class="card">${hidden(csrf)}${reauth}${field('New password (min 14 characters)', 'newPassword', '', 'password', 'required minlength="14" autocomplete="new-password"')}${field('Repeat new password', 'newPassword2', '', 'password', 'required minlength="14" autocomplete="new-password"')}<button>Change password</button></form>
<h2>Re-generate 2-step verification</h2><form method="post" action="/account/2fa" class="card">${hidden(csrf)}${reauth}<button>Start</button></form>
<h2>Log out all sessions</h2><form method="post" action="/account/sessions" class="card">${hidden(csrf)}${reauth}<button>Log out everywhere</button></form>`, { csrf, flash });

export const twoFaConfirm = (csrf, qrSvgDataUrl, secretB32) => page('Confirm new 2-step verification', `<p>Scan this code in your authenticator app, then enter the 6-digit code to switch over.</p>
<img src="${qrSvgDataUrl}" width="240" height="240" alt="QR code for your authenticator app"><p>Or type this key: <code>${esc(secretB32)}</code></p>
<form method="post" action="/account/2fa/confirm" class="card">${hidden(csrf)}${field('Code from the new entry', 'code', '', 'text', 'required inputmode="numeric" autocomplete="one-time-code"')}<button>Confirm</button></form>`, { csrf });

export const backupCodes = (csrf, codes) => page('Your new backup codes', `<p>Save these 10 single-use codes somewhere safe. They are shown once.</p><ol class="codes">${codes.map((c) => `<li><code>${esc(c)}</code></li>`).join('')}</ol><p><a class="button" href="/account">Done</a></p>`, { csrf });
