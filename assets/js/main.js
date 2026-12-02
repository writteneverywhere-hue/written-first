/* =========================================================
   Written — entry point
   Loads the 3D studio behind a preloader, then wires scroll
   choreography (GSAP ScrollTrigger), smooth scrolling, the
   custom cursor, text reveals, the configurators and the shop.
   ========================================================= */
import { Engine, isTouch, isSmall, reduceMotion, damp, clamp } from './gl/engine.js';
import { createHero } from './gl/hero.js';
import { createSockStage, sockPhase, P as SOCK_P } from './gl/sockStage.js';
import { createPouchStage } from './gl/pouchStage.js';
import { createLookbook } from './gl/lookbook.js';
import { createSigned } from './gl/signed.js';
import { initShop, byId, toast, SOCK_SIZES } from './shop.js';
import { THREADS, THREAD_ORDER, SOCK_BASES, sockImages, THREAD_PHOTO, THEME } from './data.js';

const gsap = window.gsap, ScrollTrigger = window.ScrollTrigger, SplitText = window.SplitText;
gsap.registerPlugin(ScrollTrigger, SplitText);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const params = new URLSearchParams(location.search);
const fast = params.has('fast');           // used by automated tests: skip the intro timing
const still = params.has('still');         // QA (dead-scroll check): idle motion stands still, scroll-driven motion still settles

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
  { src: 'assets/img/socks/single-white-royal-blue.webp', title: 'White · Royal Blue', shop: 'socks-white', thread: 'royal-blue' },
  { src: 'assets/img/socks/full-black-deep-sapphire.webp', title: 'Black · Deep Sapphire', shop: 'socks-black', thread: 'deep-sapphire' },
  { src: 'assets/img/pouch.webp', title: 'The pouch — 3 pairs', shop: 'socks-white', thread: 'royal-blue' },
  { src: 'assets/img/socks/single-white-emerald.webp', title: 'White · Emerald Green', shop: 'socks-white', thread: 'emerald' },
  { src: 'assets/img/socks/single-black-gun-metallic.webp', title: 'Black · Gun Metallic', shop: 'socks-black', thread: 'gun-metallic' },
  { src: 'assets/img/socks/full-white-red.webp', title: 'White · Red', shop: 'socks-white', thread: 'red' },
  { src: 'assets/img/socks/full-black-classic-white.webp', title: 'Black · Classic White', shop: 'socks-black', thread: 'classic-white' },
  { src: 'assets/img/socks/single-white-black.webp', title: 'White · Black', shop: 'socks-white', thread: 'black' },
  { src: 'assets/img/socks/full-black-red.webp', title: 'Black · Red', shop: 'socks-black', thread: 'red' },
  { src: 'assets/img/socks/full-black-custom.webp', title: 'Black · Custom Colour Match', shop: 'socks-black', thread: 'custom' }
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
    ['hero', 'sock', 'pouch', 'look'].forEach(flat);
    return;
  }
  progress(16);
  const tasks = [
    ['hero', () => createHero(engine, $('#top')), 36],
    ['sock', () => createSockStage(engine, $('#sockStage'), { calloutSvg: $('#sockCallout') }), 52],
    ['pouch', () => createPouchStage(engine, $('#pouchStage')), 60],
    ['look', () => createLookbook(engine, $('#lookStage'), LOOK_ITEMS, { bg: '#e9eaee', onFront: onLookFront, onPick: onLookPick }), 90],
    ['signed', () => createSigned(engine, $('#signed'), $('#signedDot'), { onColour: onSignedColour, wordEl: $('.signed__word') }), 96]
  ];
  for (const [name, make, pct] of tasks) {
    try { scenes[name] = await make(); }
    catch (err) { console.error(`3D scene "${name}" failed`, err); flat(name); }
    progress(pct);
  }
  for (const v of engine.views) { try { engine.renderer.compile(v.scene, v.camera); } catch (e) { /* ignore */ } }
  window.__written = { engine, scenes, sockP: SOCK_P };   // read by the QA kit (qa/)
}

/* ================= sock configurator ================= */
const sock = { base: 'white', thread: THEME.thread };
window.WrittenThread?.setColour(THEME.accent);   // the brand thread wears the theme accent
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
  window.WrittenThread?.setColour(THREADS[sock.thread].hex);
}
$('#sockBase').addEventListener('click', e => {
  const b = e.target.closest('[data-base]'); if (!b || b.dataset.base === sock.base) return;
  sock.base = b.dataset.base;
  sock.thread = SOCK_BASES[sock.base].threads.includes(THEME.thread) ? THEME.thread : SOCK_BASES[sock.base].threads[0];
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
if (THEME.thread !== 'emerald') { $('#sockThreadName').textContent = THREADS[sock.thread].name; $('#sockReal').src = sockImages(sock.base, sock.thread).flat; $('#sockRealName').textContent = `${SOCK_BASES[sock.base].name} · ${THREADS[sock.thread].name}`; }

/* ================= signed / thread colours ================= */
const chips = $('#threadChips');
chips.innerHTML = THREAD_ORDER.map(k => `<button class="chip" data-thread="${k}" role="radio" aria-checked="false" style="--c:${THREADS[k].hex}"><i></i>${THREADS[k].name}</button>`).join('');
function stitchPhoto(k) { return sockImages(THREAD_PHOTO[k], k).thread; }
if (THEME.thread !== 'emerald') { $('#signedColour').textContent = THREADS[THEME.thread].name; $('#signedColour').style.color = THREADS[THEME.thread].hex; $('#stitchImg').src = stitchPhoto(THEME.thread); $('#stitchName').textContent = THREADS[THEME.thread].name; }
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
  if (!was) window.WrittenThread?.setColour(THREADS[c.dataset.thread].hex);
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
  const t = e.target.closest('#sockAdd, [data-quick]'); if (!t) return;
  const colour = THREADS[t.id === 'sockAdd' ? sock.thread : shop.cardState[t.dataset.quick]].hex;
  flyToCart(t, colour);
}, true);

/* ================= magnetic buttons (the cursor itself is the thread: assets/js/thread.js) ================= */
if (!isTouch) {
  $$('[data-magnetic]').forEach(el => {
    el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); gsap.to(el, { x: (e.clientX - r.left - r.width / 2) * 0.25, y: (e.clientY - r.top - r.height / 2) * 0.35, duration: 0.5, ease: 'power3.out' }); });
    el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1, 0.4)' }));
  });
}

/* ================= scroll choreography ================= */
function setupScroll() {
  ScrollTrigger.create({ trigger: '#top', start: 'top top', end: 'bottom top', onUpdate: s => { if (scenes.hero) scenes.hero.state.scroll = s.progress; } });

  const sSteps = $$('#sockSteps li'), sCopy = $('#sockCopy'), sBuy = $('#sockBuy'), sReal = $('#sockRealCard'), sChaps = $$('#sockChapters .chap');
  ScrollTrigger.create({
    trigger: '#sock', start: 'top top', end: 'bottom bottom',
    onUpdate: s => {
      const p = s.progress;
      if (scenes.sock) scenes.sock.state.progress = p;
      const { chapter, step } = sockPhase(p);
      const colourIn = (p - SOCK_P.toColour[0]) / (SOCK_P.toColour[1] - SOCK_P.toColour[0]);   // 0 → 1 as the configurator arrives
      sCopy.classList.toggle('is-off', p > SOCK_P.toEmb[0] + 0.01);
      sBuy.classList.toggle('is-on', colourIn > 0.55);
      sReal.classList.toggle('is-on', colourIn > 0.7);
      sSteps.forEach((li, i) => { li.classList.toggle('is-active', i === step); li.classList.toggle('is-done', i < step); });
      sChaps.forEach((d, i) => d.classList.toggle('is-on', i === chapter));
      const stage = $('#sockStage');
      const cur = chapter === 0 ? 'Hold to zoom' : (step === 0 || step === 4) ? 'Drag' : '';
      if (stage.dataset.cursor !== cur) stage.dataset.cursor = cur;
      const macroFrom = window.innerWidth < 760 ? SOCK_P.toEmb[0] + (SOCK_P.toEmb[1] - SOCK_P.toEmb[0]) * 0.6 : SOCK_P.macro[0] - 0.01;
      stage.classList.toggle('is-macro', p < SOCK_P.macro[1] + 0.005 && p > macroFrom);
    }
  });
  ScrollTrigger.create({ trigger: '#pouch', start: 'top bottom', end: 'bottom top', onUpdate: s => { if (scenes.pouch) scenes.pouch.state.progress = s.progress; } });

  ScrollTrigger.create({ trigger: '#look', start: 'top top', end: 'bottom bottom', onUpdate: s => { if (scenes.look) scenes.look.state.progress = s.progress; } });
  ScrollTrigger.create({ trigger: '#signed', start: 'top bottom', end: 'bottom top', onUpdate: s => { if (scenes.signed) scenes.signed.state.progress = s.progress; } });

  // nav + cursor go light over dark sections
  const nav = $('#nav');
  for (const sel of ['#signed', '.footer']) {
    ScrollTrigger.create({ trigger: sel, start: 'top top+=36', end: 'bottom top+=36', onToggle: s => nav.classList.toggle('on-dark', s.isActive) });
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
  const y = window.scrollY; vel = damp(vel, (y - lastY) / Math.max(dt, 1e-3), 6, dt); lastY = y;
  const half = marquee.scrollWidth / 2;
  mqX -= (60 + Math.abs(vel) * 0.25) * dt * (reduceMotion || still ? 0 : 1);
  if (half > 0 && -mqX > half) mqX += half;
  marquee.style.transform = `translate3d(${mqX}px,0,0)`;
  if (engine) engine.render(still ? 10 : time, still ? 0.25 : dt);   // still: idle frozen, eased motion lands within a few frames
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
  // let the needle finish writing the signature before the curtain lifts
  if (fast) window.WrittenThread?.finish();
  await Promise.race([window.WrittenThread?.signed || Promise.resolve(), new Promise(r => setTimeout(r, 6000))]);
  await new Promise(r => setTimeout(r, fast ? 0 : 350));
  gsap.ticker.remove(plTick);
  plNum.textContent = '100'; plBar.style.transform = 'scaleX(1)';
  window.scrollTo(0, 0);
  setupScroll();
  intro();
})();
