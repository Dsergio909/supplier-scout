// Static guards for the demo page: it must deploy as-is to GitHub Pages and stay locked down.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'demo', 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'demo', 'app.js'), 'utf8');

test('every script the page loads exists and is one Pages deploys (demo/, src/core, src/data)', () => {
  const srcs = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(srcs.length > 10);
  for (const src of srcs) {
    const file = path.join(root, 'demo', src);
    assert.ok(fs.existsSync(file), src);
    assert.match(path.relative(root, file), /^(demo|src[\\/](core|data))[\\/]/, src);
  }
});

test('strict Content-Security-Policy: own scripts only, network only to OpenStreetMap services, no inline code', () => {
  const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
  assert.match(csp, /default-src 'none'/);
  const directives = Object.fromEntries(csp.split(';').map((d) => d.trim().split(/\s+/)).map(([k, ...v]) => [k, v]));
  assert.deepEqual(directives['connect-src'], ['https://nominatim.openstreetmap.org', 'https://overpass-api.de', 'https://router.project-osrm.org', 'https://www.datos.gov.co'],
    'the live search may reach place search, map data and driving times (all OpenStreetMap-based) and nothing else');
  assert.deepEqual(directives['img-src'], ["'self'", 'https://tile.openstreetmap.org'], 'map tiles come only from OpenStreetMap');
  for (const [name, values] of Object.entries(directives)) {
    if (name !== 'connect-src' && name !== 'img-src') assert.ok(!values.some((v) => /^https?:/.test(v)), `${name} allows no other site`);
  }
  assert.doesNotMatch(html, /<link[^>]+href="https?:/, 'no stylesheet or font from another site');
  assert.match(csp, /script-src 'self'(;|$)/);
  assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
  assert.doesNotMatch(html, /<script>(?!<\/script>)|<script(?![^>]*src=)[^>]*>/, 'no inline scripts');
  assert.doesNotMatch(html, /\son[a-z]+="/i, 'no inline event handlers');
});

test('the app never renders untrusted text as HTML', () => {
  assert.doesNotMatch(app, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function/);
});

test('only demo/live.js uses the network; the core modules and the rest of the page never do', () => {
  for (const file of fs.readdirSync(path.join(root, 'src', 'core'))) {
    const code = fs.readFileSync(path.join(root, 'src', 'core', file), 'utf8');
    assert.doesNotMatch(code, /fetch\(|XMLHttpRequest|WebSocket|sendBeacon/, file);
  }
  for (const file of fs.readdirSync(path.join(root, 'demo')).filter((f) => f.endsWith('.js') && f !== 'live.js')) {
    const code = fs.readFileSync(path.join(root, 'demo', file), 'utf8');
    assert.doesNotMatch(code, /fetch\(|XMLHttpRequest|WebSocket|sendBeacon/, file);
  }
});

test('no web fonts: the page uses each computer\'s system font', () => {
  const css = fs.readFileSync(path.join(root, 'demo', 'style.css'), 'utf8');
  assert.doesNotMatch(css, /@font-face|url\(/);
});

test('every interface text exists in Spanish, English, Portuguese and French', () => {
  global.window = global;
  require('../demo/i18n.js');
  const all = global.ScoutI18n;
  const keys = (o, prefix = '') => Object.keys(o).flatMap((k) => (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? keys(o[k], prefix + k + '.') : [prefix + k]));
  assert.deepEqual(Object.keys(all), ['es', 'en', 'pt', 'fr']);
  for (const lang of ['en', 'pt', 'fr']) {
    assert.deepEqual(keys(all[lang]).sort(), keys(all.es).sort(), lang);
    assert.equal(all[lang].examples.length, all.es.examples.length, lang);
    assert.equal(all[lang].csvHeaders.length, all.es.csvHeaders.length, lang);
    const placeholders = (text) => [...String(text).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
    for (const k of keys(all.es)) {
      const get = (o) => k.split('.').reduce((v, part) => v[part], o);
      assert.equal(placeholders(get(all[lang])), placeholders(get(all.es)), `${lang}.${k} keeps the same {placeholders}`);
    }
  }
  const buttons = [...html.matchAll(/data-lang="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(buttons, ['es', 'en', 'pt', 'fr'], 'one button per language');
});

test('hardening: Trusted Types on, no HTML-string sinks, every new tab opened without opener or referrer', () => {
  const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
  assert.match(csp, /require-trusted-types-for 'script'/);
  assert.match(csp, /trusted-types 'none'/);
  for (const file of ['app.js', 'live.js', 'map.js', 'i18n.js']) {
    const code = fs.readFileSync(path.join(root, 'demo', file), 'utf8');
    assert.doesNotMatch(code, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/, file);
  }
  const app = fs.readFileSync(path.join(root, 'demo', 'app.js'), 'utf8');
  assert.match(app, /a\.target = '_blank';\s*a\.rel = 'noopener noreferrer';/, 'the one link helper sets rel');
  assert.match(app, /Math\.round\(x \* 1000\) \/ 1000/, 'the browser location is coarsened before it is sent');
  for (const wf of fs.readdirSync(path.join(root, '.github', 'workflows'))) {
    const text = fs.readFileSync(path.join(root, '.github', 'workflows', wf), 'utf8');
    for (const use of text.match(/uses: \S+/g)) assert.match(use, /@[0-9a-f]{40}$/, `${wf}: ${use} is pinned to a commit`);
  }
});

test('the subject of a quote request is a subject, not the name of the button', () => {
  global.window = global;
  require('../demo/i18n.js');
  for (const lang of ['es', 'en', 'pt', 'fr']) {
    const texts = global.ScoutI18n[lang];
    assert.match(texts.quotesSubject, /\{need\}/, lang);
    assert.ok(!texts.quotesSubject.startsWith(texts.quotesTitle), lang);
  }
  assert.match(app, /subject = fmt\(t\('quotesSubject'\)/);
});
