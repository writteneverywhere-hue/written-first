/* =========================================================
   Written — v2 entry point
   Loads the 3D studio behind a preloader, then wires scroll
   choreography (GSAP ScrollTrigger), smooth scrolling, the
   custom cursor, text reveals and the shop.
   ========================================================= */
import { Engine, isTouch, reduceMotion, damp, clamp } from './gl/engine.js';
import { createHero } from './gl/hero.js';
import { createSockStage } from './gl/sockStage.js';
import { createBandStage } from './gl/bandStage.js';
import { createLookbook } from './gl/lookbook.js';
import { createSigned } from './gl/signed.js';
import { initShop, byId, toast } from './shop.js';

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

document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const id = a.getAttribute('href'); if (id.length < 2) return;
  const el = document.querySelector(id); if (!el) return;
  e.preventDefault();
  smooth.to(el.getBoundingClientRect().top + window.scrollY);
});

/* ================= preloader ================= */
const pl = { shown: 0, target: 0 };
const plNum = $('#plNum'), plBar = $('#plBar');
const plTick = gsap.ticker.add(() => {
  pl.shown += (pl.target - pl.shown) * (fast ? 1 : 0.12);
  plNum.textContent = Math.round(pl.shown);
  plBar.style.transform = `scaleX(${pl.shown / 100})`;
});
const progress = v => { pl.target = Math.max(pl.target, v); };

/* ================= shop ================= */
const shop = initShop({ lock: () => smooth.lock(), unlock: () => smooth.unlock() });

/* ================= 3D ================= */
let engine = null;
const scenes = {};
async function build3D() {
  try {
    engine = new Engine($('#gl'));
  } catch (err) {
    console.warn('WebGL unavailable — showing the flat version.', err);
    document.documentElement.classList.add('no-gl');
    return;
  }
  progress(18);
  const tasks = [
    ['hero', () => createHero(engine, $('#top')), 42],
    ['sock', () => createSockStage(engine, $('#sockStage'), $$('#sockStage .hotspot')), 62],
    ['band', () => createBandStage(engine, $('#bandStage')), 74],
    ['look', () => createLookbook(engine, $('#lookStage'), LOOK_ITEMS, { bg: '#e9eaee', onFront: onLookFront, onPick: onLookPick }), 90],
    ['signed', () => createSigned(engine, $('#signed'), $('#signedDot')), 96]
  ];
  for (const [name, make, pct] of tasks) {
    try { scenes[name] = await make(); }
    catch (err) { console.error(`3D scene "${name}" failed`, err); }
    progress(pct);
  }
  // compile every shader now so nothing hitches on first scroll
  for (const v of engine.views) { try { engine.renderer.compile(v.scene, v.camera); } catch (e) { /* ignore */ } }
  window.__written = { engine, scenes };
}

/* ================= lookbook data ================= */
const LOOK_ITEMS = [
  { src: 'assets/img/model-front.webp', title: 'The Signature', shop: 'boxer' },
  { render: 'white', title: 'Crew Sock — White', shop: 'socks-3' },
  { src: 'assets/img/socks-flatlay.webp', title: 'Crew Sock 3-Pack', shop: 'socks-3' },
  { src: 'assets/img/model-stretch.webp', title: 'The Waistband', shop: 'boxer-3' },
  { render: 'cobalt', title: 'Crew Sock — Cobalt (concept)', shop: 'socks-3' },
  { src: 'assets/img/detail-embroidery.webp', title: 'Raised embroidery', shop: 'socks-3' },
  { render: 'black', title: 'Crew Sock — Black (concept)', shop: 'socks-3' },
  { src: 'assets/img/detail-diamond.webp', title: 'The diamond', shop: 'set' }
];
let lookFront = 0;
function onLookFront(i) {
  lookFront = i;
  const cap = $('#lookCaption');
  gsap.fromTo(cap.querySelectorAll('b,.look__idx'), { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.5, ease: 'expo.out', stagger: 0.04 });
  $('#lookIdx').textContent = `${String(i + 1).padStart(2, '0')} / ${String(LOOK_ITEMS.length).padStart(2, '0')}`;
  $('#lookTitle').textContent = LOOK_ITEMS[i].title;
}
function onLookPick(i) {
  const id = LOOK_ITEMS[i].shop;
  const card = $(`.card[data-id="${id}"]`);
  if (!card) return;
  smooth.to(card.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.18);
  card.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.03)' }, { transform: 'scale(1)' }], { duration: 700, delay: 900, easing: 'cubic-bezier(.2,.8,.2,1)' });
  toast(`${byId(id).name} — pick a size to add`);
}
$('#lookShop').addEventListener('click', () => onLookPick(lookFront));

/* ================= buy panels ================= */
$$('.sizes').forEach(group => group.addEventListener('click', e => {
  const b = e.target.closest('.size'); if (!b || b.dataset.quick) return;
  $$('.size', group).forEach(x => x.classList.toggle('is-active', x === b));
}));
const chosen = sel => $(`${sel} .size.is-active`)?.dataset.size;
const needSize = sel => { $$(`${sel} .size`).forEach(b => { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }); toast('Pick a size first'); };
let sockColour = 'white';
const COLOUR_NAMES = { white: 'White', black: 'Black (concept)', cobalt: 'Cobalt (concept)' };
$('#swatches').addEventListener('click', e => {
  const b = e.target.closest('.swatch'); if (!b) return;
  sockColour = b.dataset.colour;
  $$('#swatches .swatch').forEach(s => s.classList.toggle('is-active', s === b));
  $('#sockColourName').textContent = COLOUR_NAMES[sockColour];
  scenes.sock && scenes.sock.setColour(sockColour);
});
$('#sockAdd').addEventListener('click', () => {
  const s = chosen('#sockSizes'); if (!s) return needSize('#sockSizes');
  shop.add('socks-3', s, 1, COLOUR_NAMES[sockColour]);
});
$('#boxerAdd').addEventListener('click', () => {
  const s = chosen('#boxerSizes'); if (!s) return needSize('#boxerSizes');
  shop.add('boxer', s, 1);
});
$('#sizeGuideLink').addEventListener('click', e => { e.preventDefault(); const d = $('#sizeGuide'); d.showModal && d.showModal(); });

/* ================= cursor ================= */
const cursor = { el: $('#cursor'), label: $('#cursorLabel'), x: -100, y: -100, tx: -100, ty: -100 };
if (!isTouch) {
  document.documentElement.classList.add('has-cursor');
  window.addEventListener('pointermove', e => { cursor.tx = e.clientX; cursor.ty = e.clientY; }, { passive: true });
  document.addEventListener('pointerover', e => {
    const lab = e.target.closest('[data-cursor]');
    const interactive = e.target.closest('a, button, .swatch, .size, input, label');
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
function setupScroll() {
  ScrollTrigger.create({ trigger: '#top', start: 'top top', end: 'bottom top', onUpdate: s => { if (scenes.hero) scenes.hero.state.scroll = s.progress; } });

  const steps = $$('#sockSteps li'), copy = $('#sockCopy'), buy = $('#sockBuy');
  const bounds = [0.12, 0.37, 0.6, 0.84];
  ScrollTrigger.create({
    trigger: '#sock', start: 'top top', end: 'bottom bottom',
    onUpdate: s => {
      const p = s.progress;
      if (scenes.sock) scenes.sock.state.progress = p;
      copy.classList.toggle('is-off', p > 0.1);
      buy.classList.toggle('is-on', p > 0.86);
      const idx = bounds.findIndex(b => p < b); const cur = idx === -1 ? 4 : idx;
      steps.forEach((li, i) => { li.classList.toggle('is-active', i === cur); li.classList.toggle('is-done', i < cur); });
    }
  });
  ScrollTrigger.create({ trigger: '#look', start: 'top top', end: 'bottom bottom', onUpdate: s => { if (scenes.look) scenes.look.state.progress = s.progress; } });
  ScrollTrigger.create({ trigger: '#signed', start: 'top bottom', end: 'bottom top', onUpdate: s => { if (scenes.signed) scenes.signed.state.progress = s.progress; } });

  // nav + cursor go light over dark sections
  const nav = $('#nav');
  for (const sel of ['#signed', '.footer']) {
    ScrollTrigger.create({ trigger: sel, start: 'top top+=36', end: 'bottom top+=36', onToggle: s => { nav.classList.toggle('on-dark', s.isActive); cursor.el.classList.toggle('on-dark', s.isActive); } });
  }
  // active nav link
  for (const a of $$('.nav__links a')) {
    const sec = $(a.getAttribute('href'));
    ScrollTrigger.create({ trigger: sec, start: 'top center', end: 'bottom center', onToggle: s => a.classList.toggle('is-active', s.isActive) });
  }

  // manifesto: words light up as you read
  const words = SplitText.create('#manifestoText', { type: 'words', wordsClass: 'mw' }).words;
  gsap.to(words, { opacity: 1, ease: 'none', stagger: 0.1, scrollTrigger: { trigger: '#manifesto', start: 'top 70%', end: 'bottom 75%', scrub: true } });

  // headings: masked line reveals
  $$('.split').forEach(el => {
    SplitText.create(el, {
      type: 'lines', mask: 'lines', linesClass: 'tl', autoSplit: true,
      onSplit: self => gsap.from(self.lines, { yPercent: 110, duration: 1.3, ease: 'expo.out', stagger: 0.09, scrollTrigger: { trigger: el, start: 'top 88%' } })
    });
  });
  $$('main .kicker, main .lede').forEach(el => gsap.from(el, { opacity: 0, y: 16, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 92%' } }));
  $$('.card').forEach((c, i) => gsap.from(c, { y: 60, opacity: 0, duration: 1.2, ease: 'expo.out', delay: (i % 4) * 0.08, scrollTrigger: { trigger: c, start: 'top 92%' } }));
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
const marquee = $('#marquee');
let mqX = 0, lastY = window.scrollY, vel = 0;
const stretchVal = $('#stretchVal'), stretchBar = $('#stretchBar');
gsap.ticker.add((time, deltaMS) => {
  const dt = Math.min(deltaMS / 1000, 1 / 20);
  smooth.update(dt);
  // cursor
  if (!isTouch) {
    cursor.x = damp(cursor.x, cursor.tx, 18, dt); cursor.y = damp(cursor.y, cursor.ty, 18, dt);
    cursor.el.style.transform = `translate3d(${cursor.x}px,${cursor.y}px,0)`;
  }
  // marquee speeds up with scroll velocity
  const y = window.scrollY; vel = damp(vel, (y - lastY) / Math.max(dt, 1e-3), 6, dt); lastY = y;
  const half = marquee.scrollWidth / 2;
  mqX -= (60 + Math.abs(vel) * 0.25) * dt * (reduceMotion ? 0 : 1);
  if (half > 0 && -mqX > half) mqX += half;
  marquee.style.transform = `translate3d(${mqX}px,0,0)`;
  // waistband readout
  if (scenes.band) {
    const s = scenes.band.state.stretch;
    stretchVal.textContent = `${Math.round(s * 100)}%`;
    stretchBar.style.transform = `scaleX(${Math.min(1, s / 0.6)})`;
  }
  if (engine) engine.render(time, dt);
});
gsap.ticker.lagSmoothing(500, 33);

/* ================= boot ================= */
(async () => {
  progress(6);
  try { await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2500))]); } catch { /* fonts optional */ }
  progress(12);
  await build3D();
  progress(100);
  await new Promise(r => setTimeout(r, fast ? 0 : 450));
  gsap.ticker.remove(plTick);
  plNum.textContent = '100'; plBar.style.transform = 'scaleX(1)';
  window.scrollTo(0, 0);
  setupScroll();
  intro();
})();
