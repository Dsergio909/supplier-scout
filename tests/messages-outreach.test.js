const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const M = require('../src/core/messages');
const O = require('../src/core/outreach');

test('every code the core can emit has a sentence in every language', () => {
  const src = ['capture', 'quotes', 'score', 'dedupe']
    .map((f) => fs.readFileSync(path.join(__dirname, '..', 'src', 'core', f + '.js'), 'utf8'))
    .join('\n');
  const codes = new Set([...src.matchAll(/code: '([a-z_]+)'/g)].map((m) => m[1]));
  assert.ok(codes.size > 20, 'found the codes');
  for (const code of codes) {
    for (const lang of M.LANGUAGES) {
      const text = M.explain({ code, symbol: 'Bs', options: 'VES / BOB', km: 1.2, value: 4, basis: 'none', level: 1, days: 2, total: 1, unitCost: 1, budget: 1, similarity: 0.9, minOrder: 1, unit: 'unit', extra: 1, currency: 'USD', rate: 1, needed: 1, how: 'heading', label: 'NIT' }, lang, { country: 'CO' });
      assert.notEqual(text, code, `${code} is missing in ${lang}`);
    }
  }
});

test('explanations format money and distance', () => {
  assert.match(M.explain({ code: 'price', total: 1457750, unitCost: 2916, paymentDays: 15 }, 'es', { country: 'CO' }), /1\.457\.750.*15 días/);
  assert.equal(M.explain({ code: 'distance', km: 0.35 }, 'en'), '350 m from your search point.');
});

test('the quote request asks for everything needed to compare fairly', () => {
  const text = O.rfqMessage({ category: 'packaging', item: 'cajas de cartón', quantity: 500, unit: 'unidad', neededInDays: 7 }, 'Doña Rosa', 'es', 'CO');
  for (const word of ['500 unidades', 'cajas de cartón', 'IVA', 'envío', 'pedido mínimo', 'tiempo de entrega', 'forma de pago', '7 días']) {
    assert.ok(text.includes(word), word);
  }
  assert.ok(O.rfqMessage({ category: 'packaging', quantity: 10, unit: 'kg' }, null, 'en').includes('10 kg of packaging'));
});

test('labels exist in every language, and unknown languages fall back to English', () => {
  assert.deepEqual(M.LANGUAGES, ['es', 'en', 'pt', 'fr']);
  for (const lang of M.LANGUAGES) {
    assert.equal(M.LEVELS[lang].length, 5, lang);
    assert.deepEqual(Object.keys(M.SOURCES[lang]).sort(), Object.keys(M.SOURCES.es).sort(), lang);
    assert.deepEqual(Object.keys(M.BASIS[lang]).sort(), Object.keys(M.BASIS.es).sort(), lang);
  }
  assert.equal(M.pickLanguage('pt-BR'), 'pt');
  assert.equal(M.pickLanguage('fr_CA'), 'fr');
  assert.equal(M.pickLanguage('de-DE'), 'en');
  assert.equal(M.explain({ code: 'distance', km: 2 }, 'de'), '2 km from your search point.');
  assert.equal(M.explain({ code: 'distance', km: 2 }, 'pt'), 'A 2 km do seu ponto de busca.');
  assert.equal(M.explain({ code: 'distance', km: 2.5 }, 'fr'), 'À 2,5 km de votre point de recherche.', 'decimal comma');
  assert.equal(M.explain({ code: 'distance', km: 2.5 }, 'en'), '2.5 km from your search point.');
  assert.equal(M.formatPercent(0.115, 'es'), '11,5%');
});

test('the quote request names the local sales tax and speaks Portuguese and French', () => {
  const need = { category: 'packaging', quantity: 100, unit: 'unidad' };
  assert.match(O.rfqMessage(need, null, 'es', 'PE'), /si incluye IGV/);
  assert.match(O.rfqMessage(need, null, 'es', 'DO'), /si incluye ITBIS/);
  assert.match(O.rfqMessage(need, null, 'es', 'PA'), /si incluye ITBMS/);
  assert.match(O.rfqMessage(need, null, 'es'), /si incluye impuestos/);
  const pt = O.rfqMessage(need, 'Ferragens Demo', 'pt', 'BR');
  assert.match(pt, /^Olá Ferragens Demo/);
  assert.match(pt, /100 unidades de embalagens/);
  assert.match(pt, /frete/);
  const fr = O.rfqMessage(need, null, 'fr', 'FR');
  assert.match(fr, /100 unités d?e emballages/);
  assert.match(fr, /si la TVA est comprise/);
  assert.match(O.referralRequest('hardware', 'pt'), /sem site|não tenha site/);
  assert.match(O.referralRequest('hardware', 'fr'), /sans site web/);
  assert.match(O.referralRequest('hardware', 'es'), /usted/, 'Spanish uses "usted": it works in every country');
  assert.match(O.referralRequest('hardware', 'de'), /no website/, 'unknown languages fall back to English');
});

test('the referral request asks about suppliers without a website', () => {
  assert.match(O.referralRequest('packaging', 'es'), /sin|aunque no tenga página web/);
  assert.match(O.referralRequest('printing', 'en'), /no website/);
});

test('WhatsApp links only prefill; invalid numbers give no link', () => {
  assert.equal(O.whatsappLink('+579990000105', 'Hola & gracias'), 'https://wa.me/579990000105?text=Hola%20%26%20gracias');
  assert.equal(O.whatsappLink('123', 'x'), null);
});

test('WhatsApp is offered for mobiles, not for landlines', () => {
  const C = require('../src/core/countries');
  const landlines = ['+576015550153', '+576044480000', '+50222334455', '+50322334455', '+50622334455', '+5072334455', '+582121234567', '+59322345678', '+5114441234', '+56221234567', '+551133334444', '+34912000000', '+351212345678', '+33123456789'];
  const mobiles = ['+573005550210', '+579990000105', '+50255512345', '+50372345678', '+50688887777', '+50766667777', '+584121234567', '+593991234567', '+51987654321', '+56987654321', '+5511987654321', '+34612345678', '+351912345678', '+33612345678'];
  for (const n of landlines) { assert.equal(C.isLandline(n), true, n); assert.equal(O.whatsappLink(n, 'x'), null, n); }
  for (const n of mobiles) { assert.equal(C.isLandline(n), false, n); assert.match(O.whatsappLink(n, 'x'), /^https:\/\/wa\.me\//, n); }
  // Where a landline and a mobile look alike, it is not guessed.
  for (const n of ['+525512345678', '+13055550142', '+541112345678']) assert.equal(C.isLandline(n), false, n);
});

test('a quote request asks for what those suppliers sell, not for the last search', () => {
  const Channels = require('../src/core/channels');
  const Services = require('../src/core/services');
  const search = (what) => ({ what, interp: Services.interpret(what) });
  const office = { need: 'papelería', categories: ['office'] };
  const boxes = { need: '', categories: ['packaging'] };
  const ask = (entries, filter, s) => Channels.quoteNeed({ entries, filter, search: s, lang: 'es' });
  assert.equal(ask([boxes], 'packaging', search('papelería')), 'empaques y cajas', 'searched stationery, but looking at packaging');
  assert.equal(ask([office], 'office', search('resmas de papel')), 'resmas de papel', 'the search is about them: its words are more precise');
  assert.equal(ask([office], 'all', search('papelería')), 'papelería');
  assert.equal(ask([office, boxes], 'all', search('papelería')), '', 'they sell different things');
  assert.equal(ask([boxes], 'all', null), '', 'after reloading the page there is no search');
  const several = search('dotación de aseo y papelería');
  const paper = { need: '', categories: ['office'] };
  const cleaning = { need: '', categories: ['cleaning'] };
  assert.equal(ask([paper], 'office', several), 'papelería y oficina', 'looking at stationery: cleaning is not asked for');
  assert.equal(ask([cleaning, paper], 'all', several), '', 'each one is asked for its own');
  assert.equal(ask([{ need: '', categories: ['cleaning', 'office'] }], 'all', several), 'dotación de aseo y papelería', 'covers everything searched');
  assert.equal(Channels.ownNeed(boxes, 'es'), 'empaques y cajas');
  assert.equal(Channels.ownNeed(office, 'es'), 'papelería');
  // A national supplier is saved with what its contracts show, not with the whole search.
  const part = (text, found) => Services.soldPart(Services.interpret(text), found, text, 'es');
  assert.deepEqual(part('dotación de aseo y papelería', ['office']), { need: 'papelería y oficina', categories: ['office'] });
  assert.deepEqual(part('dotación de aseo y papelería', ['office', 'cleaning']), { need: 'dotación de aseo y papelería', categories: ['cleaning', 'office'] });
  assert.deepEqual(part('plomería y extintores', ['fireSafety']), { need: 'extintores y seguridad industrial', categories: ['maintenance'] });
  assert.deepEqual(part('resmas de papel', ['office']), { need: 'resmas de papel', categories: ['office'] }, 'one thing: the words typed');
  assert.deepEqual(part('algo raro', ['text']), { need: 'algo raro', categories: [] });
  // Trades: the map only gives the category, and two trades can share it.
  assert.deepEqual(part('plomero y mudanzas', ['maintenance']), { need: 'plomería', categories: ['maintenance'] });
  assert.deepEqual(part('plomero y mudanzas', ['transport']).categories, ['transport']);
  assert.deepEqual(part('cerrajero y plomero', ['maintenance', 'plumbing']), { need: 'plomería', categories: ['maintenance'] }, 'its name says which one');
  assert.deepEqual(part('cerrajero y plomero', ['maintenance']), { need: 'cerrajero y plomero', categories: ['maintenance'] }, 'the map does not say which one');
  const plumber = part('cerrajero y plomero', ['plumbing']);
  assert.equal(ask([plumber], 'all', search('cerrajero y plomero')), '', 'a plumber is not asked for a locksmith');
  assert.notEqual(ask([plumber], 'maintenance', search('cerrajero y plomero')), 'cerrajero y plomero');
  assert.equal(ask([{ need: 'cerrajero', categories: ['maintenance'] }], 'all', search('plomero')), '', 'saved before, for another trade');
  assert.equal(ask([{ need: '', categories: ['maintenance'] }], 'all', search('plomero')), 'plomero', 'added by hand, without saying what it sells');
  assert.equal(ask([{ need: 'cerrajero y plomero', categories: ['maintenance'] }], 'all', search('cerrajero y plomero')), 'cerrajero y plomero');
  // Whether it is a service comes from the need itself too.
  const scope = (text) => Channels.scopeOf(Services.interpret(text));
  assert.equal(scope('empaques y cajas'), 'goods');
  assert.equal(scope('mantenimiento y reparaciones'), 'onsite');
});
