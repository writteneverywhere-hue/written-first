/* =========================================================
   Written — entry point
   Loads the 3D studio behind a preloader, then wires scroll
   choreography (GSAP ScrollTrigger), smooth scrolling, the
   custom cursor, text reveals, the configurators and the shop.
   ========================================================= */
import { Engine, isTouch, isSmall, reduceMotion, damp, clamp } from './gl/engine.js';
import { createHero } from './gl/hero.js';
import { createSockStage } from './gl/sockStage.js';
import { createPouchStage } from './gl/pouchStage.js';
import { createPhotoStage } from './gl/photoStage.js';
import { createLookbook } from './gl/lookbook.js';
import { createSigned } from './gl/signed.js';
import { initShop, byId, toast, SOCK_SIZES } from './shop.js';
import { THREADS, THREAD_ORDER, SOCK_BASES, sockImages, THREAD_PHOTO } from './data.js';

const gsap = window.gsap, ScrollTrigger = window.ScrollTrigger, SplitText = window.SplitText;
gsap.registerPlugin(ScrollTrigger, SplitText);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const params = new URLSearchParams(location.search);
const fast = params.has('fast');           // used by automated tests: skip the intro timing

/* ================= smooth scroll (Lenis-style, desktop only) ================= */
const smooth = (() => {
  const enabled = !isTouch && !reduceMotion;
  let target = window.scrollY, current = window.scrollY, active = false, locked = false;
  const max = () => document.documentElement.scrollHeight - window.innerHeight;
  if (enabled) {
    window.addEventListener('wheel', e => {
      if (e.ctrlKey || locked || e.target.closest('[data-native-scroll], dialog')) return;
      e.preventDefault();
      const dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY;
      if (!active) current = target = window.scrollY;
      target = clamp(target + dy, 0, max()); active = true;
    }, { passive: false });
    window.addEventListener('scroll', () => { if (!active) target = current = window.scrollY; }, { passive: true });
  }
  return {
    update(dt) {
      if (!active) return;
      current = damp(current, target, 8.5, dt);
      if (Math.abs(target - current) < 0.4) { current = target; active = false; }
      window.scrollTo(0, current);
    },
    to(y, instant) {
      y = clamp(y, 0, max());
      if (!enabled || instant) { window.scrollTo({ top: y, behavior: instant ? 'auto' : 'smooth' }); return; }
      current = window.scrollY; target = y; active = true;
    },
    lock() { locked = true; active = false; document.body.classList.add('lock'); },
    unlock() { locked = false; document.body.classList.remove('lock'); target = current = window.scrollY; }
  };
})();
const scrollToEl = (el, frac = 0) => {
  const top = el.getBoundingClientRect().top + window.scrollY;
  smooth.to(top + Math.max(0, el.offsetHeight - window.innerHeight) * frac);
};
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const id = a.getAttribute('href'); if (id.length < 2) return;
  const el = document.querySelector(id); if (!el) return;
  e.preventDefault();
  scrollToEl(el);
});

/* ================= preloader ================= */
const pl = { shown: 0, target: 0 };
const plNum = $('#plNum'), plBar = $('#plBar');
const plTick = () => {
  pl.shown += (pl.target - pl.shown) * (fast ? 1 : 0.12);
  plNum.textContent = Math.round(pl.shown);
  plBar.style.transform = `scaleX(${pl.shown / 100})`;
};
gsap.ticker.add(plTick);
const progress = v => { pl.target = Math.max(pl.target, v); };

/* ================= shop ================= */
const shop = initShop({ lock: () => smooth.lock(), unlock: () => smooth.unlock() });

/* ================= marquee: the thread colours ================= */
const marquee = $('#marquee');
marquee.innerHTML = [0, 1].map(() => THREAD_ORDER.map(k => `<span>${THREADS[k].name}</span><i style="--c:${THREADS[k].hex}"></i>`).join('')).join('');

/* ================= lookbook data ================= */
const LOOK_ITEMS = [
  { src: 'assets/img/boxer/photoA-royal-blue.webp', title: 'Boxer Brief · Royal Blue', shop: 'boxer', thread: 'royal-blue' },
  { src: 'assets/img/socks/single-white-royal-blue.webp', title: 'White · Royal Blue', shop: 'socks-white', thread: 'royal-blue' },
  { src: 'assets/img/socks/full-black-deep-sapphire.webp', title: 'Black · Deep Sapphire', shop: 'socks-black', thread: 'deep-sapphire' },
  { src: 'assets/img/pouch.webp', title: 'The pouch — 3 pairs', shop: 'socks-white', thread: 'royal-blue' },
  { src: 'assets/img/socks/single-white-emerald.webp', title: 'White · Emerald Green', shop: 'socks-white', thread: 'emerald' },
  { src: 'assets/img/boxer/callout-emerald.webp', title: 'Boxer Brief · Emerald Green', shop: 'boxer', thread: 'emerald' },
  { src: 'assets/img/socks/single-black-gun-metallic.webp', title: 'Black · Gun Metallic', shop: 'socks-black', thread: 'gun-metallic' },
  { src: 'assets/img/socks/full-white-red.webp', title: 'White · Red', shop: 'socks-white', thread: 'red' },
  { src: 'assets/img/socks/full-black-classic-white.webp', title: 'Black · Classic White', shop: 'socks-black', thread: 'classic-white' },
  { src: 'assets/img/socks/single-white-black.webp', title: 'White · Black', shop: 'socks-white', thread: 'black' },
  { src: 'assets/img/boxer/callout-red.webp', title: 'Boxer Brief · Red', shop: 'boxer', thread: 'red' },
  { src: 'assets/img/boxer/photoB-royal-blue.webp', title: 'The waistband', shop: 'boxer', thread: 'royal-blue' }
];
let lookFront = 0;
function onLookFront(i) {
  lookFront = i;
  gsap.fromTo($$('#lookCaption b, #lookCaption .look__idx'), { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.5, ease: 'expo.out', stagger: 0.04 });
  $('#lookIdx').textContent = `${String(i + 1).padStart(2, '0')} / ${String(LOOK_ITEMS.length).padStart(2, '0')}`;
  $('#lookTitle').textContent = LOOK_ITEMS[i].title;
}
function goShop(id, thread) {
  const card = $(`.card[data-id="${id}"]`); if (!card) return;
  if (thread) { const dot = $(`[data-card="${id}"][data-thread="${thread}"]`, card); dot && dot.click(); }
  smooth.to(card.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.16);
  card.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.03)' }, { transform: 'scale(1)' }], { duration: 700, delay: 900, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
const onLookPick = i => goShop(LOOK_ITEMS[i].shop, LOOK_ITEMS[i].thread);
$('#lookShop').addEventListener('click', () => onLookPick(lookFront));

/* ================= flat fallbacks (no WebGL, or a scene failed) ================= */
function flatImg(parent, src, cls, alt = '') {
  const img = document.createElement('img');
  img.className = `flat ${cls}`; img.src = src; img.alt = alt; img.decoding = 'async';
  parent.appendChild(img); return img;
}
function flat(name) {
  if (name === 'hero') flatImg($('#top'), 'assets/logo-diamond.svg', 'flat--logo', 'Written');
  if (name === 'sock') { flatImg($('#sockStage'), sockImages(sock.base, sock.thread).single || sockImages(sock.base, sock.thread).full, 'flat--sock', 'Written crew sock').id = 'sockFlat'; $('#sockStage').classList.add('is-flat'); }
  if (name === 'pouch') flatImg($('#pouchStage'), 'assets/img/pouch.webp', 'flat--pouch', 'Written 3-pack pouch');
  if (name === 'boxer') flatImg($('#boxerMedia'), boxerPhoto('A', boxerThread), 'flat--boxer', 'Written boxer brief').id = 'boxerFlat';
  if (name === 'look') {
    const row = document.createElement('div'); row.className = 'flat flat--look';
    row.innerHTML = LOOK_ITEMS.map((it, i) => `<button data-i="${i}"><img src="${it.src}" alt="${it.title}" loading="lazy"><span>${it.title}</span></button>`).join('');
    row.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) onLookPick(+b.dataset.i); });
    $('#lookStage').appendChild(row); $('#lookStage').classList.add('is-flat');
  }
}

/* ================= 3D ================= */
let engine = null;
const scenes = {};
async function build3D() {
  try { if (params.has('nogl')) throw new Error('forced flat mode'); engine = new Engine($('#gl')); }
  catch (err) {
    console.warn('WebGL unavailable — showing the flat version.', err);
    document.documentElement.classList.add('no-gl');
    ['hero', 'sock', 'pouch', 'boxer', 'look'].forEach(flat);
    return;
  }
  progress(16);
  const tasks = [
    ['hero', () => createHero(engine, $('#top')), 36],
    ['sock', () => createSockStage(engine, $('#sockStage'), $$('#sockStage .hotspot')), 52],
    ['pouch', () => createPouchStage(engine, $('#pouchStage')), 60],
    ['boxer', () => createPhotoStage(engine, $('#boxerMedia'), [boxerPhoto('A', 'royal-blue'), boxerPhoto('B', 'royal-blue')], { radius: 0.035 }), 70],
    ['look', () => createLookbook(engine, $('#lookStage'), LOOK_ITEMS, { bg: '#e9eaee', onFront: onLookFront, onPick: onLookPick }), 90],
    ['signed', () => createSigned(engine, $('#signed'), $('#signedDot'), { onColour: onSignedColour, wordEl: $('.signed__word') }), 96]
  ];
  for (const [name, make, pct] of tasks) {
    try { scenes[name] = await make(); }
    catch (err) { console.error(`3D scene "${name}" failed`, err); flat(name); }
    progress(pct);
  }
  for (const v of engine.views) { try { engine.renderer.compile(v.scene, v.camera); } catch (e) { /* ignore */ } }
  window.__written = { engine, scenes };
}

/* ================= sock configurator ================= */
const sock = { base: 'white', thread: 'royal-blue' };
function swatchHTML(base, t, active) {
  const light = ['classic-white'].includes(t) || base === 'white';
  return `<button class="swatch ${light ? 'swatch--light' : ''} ${active ? 'is-active' : ''}" data-thread="${t}" style="--c:${SOCK_BASES[base].base};--d:${THREADS[t].hex}" role="radio" aria-checked="${active}" aria-label="${THREADS[t].name}" title="${THREADS[t].name}"><span class="dia"></span></button>`;
}
function renderSockSwatches() {
  $('#sockThreads').innerHTML = SOCK_BASES[sock.base].threads.map(t => swatchHTML(sock.base, t, t === sock.thread)).join('');
}
function applySock() {
  $('#sockBaseName').textContent = SOCK_BASES[sock.base].name;
  $('#sockThreadName').textContent = THREADS[sock.thread].name;
  $$('#sockBase button').forEach(b => { const on = b.dataset.base === sock.base; b.classList.toggle('is-active', on); b.setAttribute('aria-checked', on); });
  renderSockSwatches();
  const img = $('#sockReal');
  img.classList.add('is-swapping');
  setTimeout(() => { img.src = sockImages(sock.base, sock.thread).flat; img.alt = `Real photo: ${SOCK_BASES[sock.base].name} Written crew socks with ${THREADS[sock.thread].name} diamond`; img.onload = () => img.classList.remove('is-swapping'); }, 200);
  $('#sockRealName').textContent = `${SOCK_BASES[sock.base].name} · ${THREADS[sock.thread].name}`;
  scenes.sock && scenes.sock.setColour(sock.base, sock.thread);
  const sf = $('#sockFlat'); if (sf) { const im = sockImages(sock.base, sock.thread); sf.src = im.single || im.full; }
}
$('#sockBase').addEventListener('click', e => {
  const b = e.target.closest('[data-base]'); if (!b || b.dataset.base === sock.base) return;
  sock.base = b.dataset.base; sock.thread = SOCK_BASES[sock.base].threads[0];
  applySock();
});
$('#sockThreads').addEventListener('click', e => {
  const b = e.target.closest('[data-thread]'); if (!b) return;
  sock.thread = b.dataset.thread; applySock();
});
$('#sockAdd').addEventListener('click', () => {
  shop.add(sock.base === 'white' ? 'socks-white' : 'socks-black', SOCK_SIZES[0], 1, `${THREADS[sock.thread].name} diamond`, sockImages(sock.base, sock.thread).flat);
});
renderSockSwatches();

/* ================= boxer ================= */
$$('.sizes').forEach(group => group.addEventListener('click', e => {
  const b = e.target.closest('.size'); if (!b || b.dataset.quick) return;
  $$('.size', group).forEach(x => x.classList.toggle('is-active', x === b));
}));
const chosen = sel => $(`${sel} .size.is-active`)?.dataset.size;
$('#boxerAdd').addEventListener('click', () => {
  const s = chosen('#boxerSizes');
  if (!s) { $$('#boxerSizes .size').forEach(b => { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }); toast('Pick a size first'); return; }
  shop.add('boxer', s, 1, `${THREADS[boxerThread].name} diamond`, boxerPhoto('A', boxerThread));
});
$('#sizeGuideLink').addEventListener('click', e => { e.preventDefault(); const d = $('#sizeGuide'); d.showModal && d.showModal(); });
/* boxer thread colours: the waistband diamond in every thread colour (mockups made from the real photos) */
let boxerThread = 'royal-blue', boxerLensT = 0;
function boxerPhoto(which, t) { return `assets/img/boxer/photo${which}-${t}.webp`; }
function renderBoxerSwatches() {
  $('#boxerThreads').innerHTML = THREAD_ORDER.map(t => swatchHTML('white', t, t === boxerThread)).join('');
  $('#boxerThreadName').textContent = THREADS[boxerThread].name;
}
$('#boxerThreadLabel').hidden = false; $('#boxerThreads').hidden = false;
renderBoxerSwatches();
$('#boxerThreads').addEventListener('click', e => {
  const b = e.target.closest('.swatch'); if (!b || b.dataset.thread === boxerThread) return;
  boxerThread = b.dataset.thread;
  renderBoxerSwatches();
  const bf = $('#boxerFlat'); if (bf) bf.src = boxerPhoto('A', boxerThread);
  const ph = scenes.boxer; if (!ph) return;
  ph.setSlot(0, boxerPhoto('A', boxerThread));
  ph.setSlot(1, boxerPhoto('B', boxerThread));
  // swing the magnifier onto the diamond so the new colour is obvious
  ph.state.autoLens = { x: 0.765, y: 0.345 };
  clearTimeout(boxerLensT);
  boxerLensT = setTimeout(() => { if (ph.state.autoLens && boxerStepNow() === 4) ph.state.autoLens = null; }, 2200);
});
const BOXER_HOTSPOTS = [
  { x: 0.3, y: 0.335, img: 'A' },    // waistband
  { x: 0.7, y: 0.475, img: 'A', lens: { x: 0.745, y: 0.348 } },   // logo + diamond (label sits under the lens)
  { x: 0.5, y: 0.56, img: 'A' },     // pouch
  { x: 0.83, y: 0.292, img: 'B', flip: true } // pull
];

/* ================= signed / thread colours ================= */
const chips = $('#threadChips');
chips.innerHTML = THREAD_ORDER.map(k => `<button class="chip" data-thread="${k}" role="radio" aria-checked="false" style="--c:${THREADS[k].hex}"><i></i>${THREADS[k].name}</button>`).join('');
function stitchPhoto(k) { return sockImages(THREAD_PHOTO[k], k).thread; }
function onSignedColour(k, picked) {
  $('#signedColour').textContent = THREADS[k].name;
  $('#signedColour').style.color = k === 'black' ? '#9a9aa3' : THREADS[k].hex;
  const img = $('#stitchImg');
  img.classList.add('is-swapping');
  setTimeout(() => { img.src = stitchPhoto(k); img.onload = () => img.classList.remove('is-swapping'); }, 180);
  $('#stitchName').textContent = THREADS[k].name;
  if (!picked) $$('.chip', chips).forEach(c => { c.classList.remove('is-active'); c.setAttribute('aria-checked', 'false'); });
}
chips.addEventListener('click', e => {
  const c = e.target.closest('.chip'); if (!c || !scenes.signed) return;
  const was = c.classList.contains('is-active');
  $$('.chip', chips).forEach(x => { x.classList.toggle('is-active', x === c && !was); x.setAttribute('aria-checked', x === c && !was); });
  if (was) scenes.signed.release(); else scenes.signed.pick(c.dataset.thread);
  const btn = $('#signedShop');
  btn.hidden = was;
  if (!was) { btn.textContent = `Shop ${THREADS[c.dataset.thread].name}`; btn.dataset.thread = c.dataset.thread; gsap.fromTo(btn, { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: 'expo.out' }); }
});
$('#signedShop').addEventListener('click', e => {
  const t = e.currentTarget.dataset.thread;
  const base = SOCK_BASES.white.threads.includes(t) ? 'white' : 'black';
  goShop(base === 'white' ? 'socks-white' : 'socks-black', t);
});

/* ================= add-to-cart: a diamond flies into the cart ================= */
function flyToCart(fromEl, colour) {
  if (reduceMotion || !fromEl) return;
  const a = fromEl.getBoundingClientRect(), b = $('#cartBtn').getBoundingClientRect();
  const gem = document.createElement('span');
  gem.className = 'fly-gem'; gem.style.setProperty('--c', colour);
  document.body.appendChild(gem);
  const x0 = a.left + a.width / 2, y0 = a.top + a.height / 2, x1 = b.right - 22, y1 = b.top + b.height / 2;
  const tl = gsap.timeline({ onComplete: () => gem.remove() });
  tl.set(gem, { x: x0, y: y0, scale: 0.4, rotate: 45 })
    .to(gem, { scale: 1.5, duration: 0.25, ease: 'back.out(3)' })
    .to(gem, { x: x1, duration: 0.75, ease: 'power2.inOut' }, 0.15)
    .to(gem, { y: Math.min(y0, y1) - 120, duration: 0.35, ease: 'power2.out' }, 0.15)
    .to(gem, { y: y1, duration: 0.4, ease: 'power2.in' }, 0.5)
    .to(gem, { scale: 0.2, rotate: 405, opacity: 0, duration: 0.3, ease: 'power2.in' }, 0.62);
}
document.addEventListener('click', e => {
  const t = e.target.closest('#sockAdd, #boxerAdd, [data-quick]'); if (!t) return;
  let colour = THREADS['royal-blue'].hex;
  if (t.id === 'sockAdd') colour = THREADS[sock.thread].hex;
  else if (t.dataset.quick) colour = THREADS[shop.cardState[t.dataset.quick]].hex;
  else if (t.id === 'boxerAdd' && !chosen('#boxerSizes')) return;
  if (t.id === 'boxerAdd') colour = THREADS[boxerThread].hex;
  flyToCart(t, colour);
}, true);

/* ================= cursor ================= */
const cursor = { el: $('#cursor'), label: $('#cursorLabel'), x: -100, y: -100, tx: -100, ty: -100 };
if (!isTouch) {
  document.documentElement.classList.add('has-cursor');
  window.addEventListener('pointermove', e => { cursor.tx = e.clientX; cursor.ty = e.clientY; }, { passive: true });
  document.addEventListener('pointerover', e => {
    const lab = e.target.closest('[data-cursor]');
    const interactive = e.target.closest('a, button, .swatch, .size, input, label, .buy, .chip');
    const showLabel = lab && !interactive;
    cursor.el.classList.toggle('is-label', !!showLabel);
    cursor.el.classList.toggle('is-link', !!interactive);
    if (showLabel) cursor.label.textContent = lab.dataset.cursor;
  });
  window.addEventListener('pointerdown', () => cursor.el.classList.add('is-down'));
  window.addEventListener('pointerup', () => cursor.el.classList.remove('is-down'));
  $$('[data-magnetic]').forEach(el => {
    el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); gsap.to(el, { x: (e.clientX - r.left - r.width / 2) * 0.25, y: (e.clientY - r.top - r.height / 2) * 0.35, duration: 0.5, ease: 'power3.out' }); });
    el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1, 0.4)' }));
  });
}

/* ================= scroll choreography ================= */
let boxerStepNow = () => -1;
function setupScroll() {
  ScrollTrigger.create({ trigger: '#top', start: 'top top', end: 'bottom top', onUpdate: s => { if (scenes.hero) scenes.hero.state.scroll = s.progress; } });

  const sSteps = $$('#sockSteps li'), sCopy = $('#sockCopy'), sBuy = $('#sockBuy'), sReal = $('#sockRealCard'), sDetails = $$('#sockDetails .detail');
  const sBounds = [0.12, 0.37, 0.6, 0.84];
  ScrollTrigger.create({
    trigger: '#sock', start: 'top top', end: 'bottom bottom',
    onUpdate: s => {
      const p = s.progress;
      if (scenes.sock) scenes.sock.state.progress = p;
      sCopy.classList.toggle('is-off', p > 0.1);
      sBuy.classList.toggle('is-on', p > 0.86);
      sReal.classList.toggle('is-on', p > 0.88);
      const idx = sBounds.findIndex(b => p < b); const cur = idx === -1 ? 4 : idx;
      sSteps.forEach((li, i) => { li.classList.toggle('is-active', i === cur); li.classList.toggle('is-done', i < cur); });
      sDetails.forEach((d, i) => d.classList.toggle('is-on', i === cur - 1));
    }
  });
  ScrollTrigger.create({ trigger: '#pouch', start: 'top bottom', end: 'bottom top', onUpdate: s => { if (scenes.pouch) scenes.pouch.state.progress = s.progress; } });

  // boxer photo story
  const bSteps = $$('#boxerSteps li'), bHs = $$('#boxerMedia .bhs'), bBuy = $('#boxerBuy');
  const bBounds = [0.2, 0.42, 0.6, 0.8];
  let bStep = -1;
  boxerStepNow = () => bStep;
  ScrollTrigger.create({
    trigger: '#boxer', start: 'top top', end: 'bottom bottom',
    onUpdate: s => {
      const p = s.progress;
      const idx = bBounds.findIndex(b => p < b); const cur = idx === -1 ? 4 : idx;
      if (cur === bStep) return;
      bStep = cur;
      bSteps.forEach((li, i) => { li.classList.toggle('is-active', i === cur); li.classList.toggle('is-done', i < cur); });
      bHs.forEach((h, i) => h.classList.toggle('is-on', i === cur));
      bBuy.classList.toggle('is-on', cur === 4);
      const ph = scenes.boxer; if (!ph) return;
      ph.show(cur === 3 ? 1 : 0);
      ph.state.autoLens = cur === 1 ? BOXER_HOTSPOTS[1].lens : null;
    }
  });
  ScrollTrigger.create({ trigger: '#look', start: 'top top', end: 'bottom bottom', onUpdate: s => { if (scenes.look) scenes.look.state.progress = s.progress; } });
  ScrollTrigger.create({ trigger: '#signed', start: 'top bottom', end: 'bottom top', onUpdate: s => { if (scenes.signed) scenes.signed.state.progress = s.progress; } });

  // nav + cursor go light over dark sections
  const nav = $('#nav');
  for (const sel of ['#signed', '.footer']) {
    ScrollTrigger.create({ trigger: sel, start: 'top top+=36', end: 'bottom top+=36', onToggle: s => { nav.classList.toggle('on-dark', s.isActive); cursor.el.classList.toggle('on-dark', s.isActive); } });
  }
  for (const a of $$('.nav__links a')) {
    const sec = $(a.getAttribute('href'));
    ScrollTrigger.create({ trigger: sec, start: 'top center', end: 'bottom center', onToggle: s => a.classList.toggle('is-active', s.isActive) });
  }

  const words = SplitText.create('#manifestoText', { type: 'words', wordsClass: 'mw' }).words;
  gsap.to(words, { opacity: 1, ease: 'none', stagger: 0.1, scrollTrigger: { trigger: '#manifesto', start: 'top 70%', end: 'bottom 75%', scrub: true } });
  $$('.split').forEach(el => {
    SplitText.create(el, {
      type: 'lines', mask: 'lines', linesClass: 'tl', autoSplit: true,
      onSplit: self => gsap.from(self.lines, { yPercent: 110, duration: 1.3, ease: 'expo.out', stagger: 0.09, scrollTrigger: { trigger: el, start: 'top 88%' } })
    });
  });
  $$('main .kicker, main .lede').forEach(el => gsap.from(el, { opacity: 0, y: 16, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 92%' } }));
  $$('.card').forEach((c, i) => gsap.from(c, { y: 60, opacity: 0, duration: 1.2, ease: 'expo.out', delay: (i % 3) * 0.08, scrollTrigger: { trigger: c, start: 'top 92%' } }));
  gsap.from('.chip', { y: 18, opacity: 0, duration: 0.9, ease: 'expo.out', stagger: 0.04, scrollTrigger: { trigger: '#threadChips', start: 'top 92%' } });
  gsap.from('.specs li', { y: 20, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: '.specs', start: 'top 90%' } });
}

/* ================= intro ================= */
function intro() {
  const title = SplitText.create('#heroTitle', { type: 'chars,words', mask: 'words' });
  const tl = gsap.timeline();
  tl.to('#preloader', { clipPath: 'inset(0 0 100% 0)', duration: fast ? 0.01 : 1.1, ease: 'expo.inOut' })
    .add(() => { document.body.classList.remove('is-loading'); $('#preloader').remove(); })
    .from(title.chars, { yPercent: 120, rotate: 8, duration: 1.4, ease: 'expo.out', stagger: 0.035 }, fast ? 0 : '-=0.45')
    .from('.hero__meta, .hero__cta > *', { opacity: 0, y: 14, duration: 1, ease: 'expo.out', stagger: 0.08 }, '<0.2')
    .from('.nav > *', { opacity: 0, y: -12, duration: 1, ease: 'expo.out', stagger: 0.06 }, '<');
  if (scenes.hero) tl.to(scenes.hero.state, { intro: 1, duration: fast ? 0.01 : 2.6, ease: 'expo.out' }, fast ? 0 : 0.55);
  tl.add(() => { window.__ready = true; });
}

/* ================= main loop ================= */
let mqX = 0, lastY = window.scrollY, vel = 0;
gsap.ticker.add((time, deltaMS) => {
  const dt = Math.min(deltaMS / 1000, 1 / 20);
  smooth.update(dt);
  if (!isTouch) {
    cursor.x = damp(cursor.x, cursor.tx, 18, dt); cursor.y = damp(cursor.y, cursor.ty, 18, dt);
    cursor.el.style.transform = `translate3d(${cursor.x}px,${cursor.y}px,0)`;
  }
  const y = window.scrollY; vel = damp(vel, (y - lastY) / Math.max(dt, 1e-3), 6, dt); lastY = y;
  const half = marquee.scrollWidth / 2;
  mqX -= (60 + Math.abs(vel) * 0.25) * dt * (reduceMotion ? 0 : 1);
  if (half > 0 && -mqX > half) mqX += half;
  marquee.style.transform = `translate3d(${mqX}px,0,0)`;
  if (engine) engine.render(time, dt);
  // boxer hotspots stay pinned to points in the photo
  const ph = scenes.boxer;
  if (ph && ph.state.rect) {
    const r = ph.state.rect;
    $$('#boxerMedia .bhs').forEach((h, i) => {
      const hs = BOXER_HOTSPOTS[i]; const p = ph.project(hs.x, hs.y, hs.img);
      h.style.transform = `translate3d(${p.x * r.width}px,${p.y * r.height}px,0)`;
      h.classList.toggle('flip', !!hs.flip || p.x > 0.62);
    });
  }
});
gsap.ticker.lagSmoothing(500, 33);

/* ================= boot ================= */
(async () => {
  progress(6);
  try { await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2500))]); } catch { /* fonts optional */ }
  progress(12);
  await build3D();
  progress(100);
  // let the signature finish writing itself before the curtain lifts
  const signEnd = 3519;   // ms: last stroke + the diamond (see .sig__m / .sig__dia)
  await new Promise(r => setTimeout(r, fast ? 0 : Math.max(450, reduceMotion ? 0 : signEnd - performance.now())));
  gsap.ticker.remove(plTick);
  plNum.textContent = '100'; plBar.style.transform = 'scaleX(1)';
  window.scrollTo(0, 0);
  setupScroll();
  intro();
})();
