/* =========================================================
   Shop: products, cart drawer, demo checkout (front-end only).
   Prices, currency and delivery options are placeholders —
   edit them here.
   ========================================================= */
import { SOCK_BASES, THREADS, sockImages } from './data.js';

export const CURRENCY = 'Rs';
const LOCALE = 'en-US';
const SHIPPING = [
  { id: 'standard', name: 'Standard delivery', note: '3–5 working days', price: 250 },
  { id: 'express', name: 'Express delivery', note: '1–2 working days', price: 600 },
  { id: 'cod', name: 'Cash on delivery', note: 'Pay when it arrives (demo)', price: 300 }
];
const BOXER = ['S', 'M', 'L', 'XL', 'XXL'];
export const SOCK_SIZES = ['UK 6–11'];

export const PRODUCTS = [
  { id: 'boxer', name: 'Signature Boxer Brief', price: 2490, sizes: BOXER, img: 'assets/img/shop-boxer.webp', alt: 'assets/img/shop-boxer3.webp', note: 'White · Royal Blue diamond' },
  { id: 'socks-white', name: 'Crew Sock 3-Pack — White', price: 1990, sizes: SOCK_SIZES, base: 'white' },
  { id: 'socks-black', name: 'Crew Sock 3-Pack — Black', price: 1990, sizes: SOCK_SIZES, base: 'black' }
];

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const byId = id => PRODUCTS.find(p => p.id === id);
export const money = n => `${CURRENCY} ${n.toLocaleString(LOCALE)}`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } }
};

let toastT;
export function toast(msg) {
  const t = $('#toast');
  t.innerHTML = `<i></i>${esc(msg)}`;
  t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400);
}

export function initShop({ lock, unlock } = {}) {
  let cart = store.get('written_cart_v3', []);
  const cartEl = $('#cart'), scrim = $('#scrim');

  const subtotal = () => cart.reduce((s, l) => s + (byId(l.id)?.price || 0) * l.qty, 0);
  const count = () => cart.reduce((s, l) => s + l.qty, 0);
  const label = l => [l.variant, l.size && `Size ${l.size}`].filter(Boolean).join(' · ');

  function save() { store.set('written_cart_v3', cart); render(); }
  /** add(productId, size, qty, variantLabel, imageForTheCartLine) */
  function add(id, size, qty = 1, variant = '', img = '') {
    const p = byId(id); if (!p) return;
    const line = cart.find(l => l.id === id && l.size === size && l.variant === variant);
    if (line) line.qty = Math.min(line.qty + qty, 20); else cart.push({ id, size, qty, variant, img: img || p.img });
    save();
    const c = $('#cartCount'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
    toast(`Added ${p.name}${variant ? ' — ' + variant : ''}`);
  }

  function render() {
    cart = cart.filter(l => byId(l.id));
    $('#cartCount').textContent = count();
    const body = $('#cartBody');
    if (!cart.length) {
      body.innerHTML = `<div class="cart__empty"><span class="gem-css"></span><p>Your cart is empty.</p><a href="#shop" class="btn btn--dark" data-close-cart>Shop the drop</a></div>`;
    } else {
      body.innerHTML = cart.map((l, i) => {
        const p = byId(l.id);
        return `<div class="line"><img src="${esc(l.img || p.img)}" alt="">
          <div><div class="line__name">${esc(p.name)}</div><div class="line__meta">${esc(label(l))}</div>
          <div class="line__qty"><button data-dq="-1" data-i="${i}" aria-label="Decrease quantity">−</button><span>${l.qty}</span><button data-dq="1" data-i="${i}" aria-label="Increase quantity">+</button></div></div>
          <div class="line__right">${money(p.price * l.qty)}<button class="line__remove" data-rm="${i}">Remove</button></div></div>`;
      }).join('');
    }
    $('#cartSubtotal').textContent = money(subtotal());
    $('#checkoutBtn').disabled = !cart.length;
  }
  $('#cartBody').addEventListener('click', e => {
    const b = e.target.closest('button,a'); if (!b) return;
    if (b.dataset.dq) { const l = cart[+b.dataset.i]; l.qty += +b.dataset.dq; if (l.qty < 1) cart.splice(+b.dataset.i, 1); save(); }
    if (b.dataset.rm) { cart.splice(+b.dataset.rm, 1); save(); }
    if (b.hasAttribute('data-close-cart')) close();
  });

  function open() {
    scrim.hidden = false; requestAnimationFrame(() => scrim.classList.add('show'));
    cartEl.classList.add('open'); cartEl.setAttribute('aria-hidden', 'false');
    lock && lock(); $('#cartClose').focus();
  }
  function close() {
    scrim.classList.remove('show'); cartEl.classList.remove('open'); cartEl.setAttribute('aria-hidden', 'true');
    setTimeout(() => { scrim.hidden = true; }, 400); unlock && unlock();
  }
  $('#cartBtn').addEventListener('click', open);
  $('#cartClose').addEventListener('click', close);
  scrim.addEventListener('click', close);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && cartEl.classList.contains('open')) close(); });

  /* ---------- product grid ---------- */
  const cardState = {};
  function cardHTML(p) {
    if (!p.base) {
      return `<article class="card" data-id="${p.id}">
        <div class="card__media"><img src="${p.img}" alt="Written ${esc(p.name)}" loading="lazy"><img src="${p.alt}" alt="" loading="lazy">
          <div class="card__quick"><p>Quick add — pick a size</p><div class="sizes">${p.sizes.map(s => `<button class="size" data-quick="${p.id}" data-size="${s}">${s}</button>`).join('')}</div></div></div>
        <div class="card__meta"><b>${esc(p.name)}</b><span>${money(p.price)}</span></div>
        <div class="card__opts"><small>${esc(p.note)}</small></div>
      </article>`;
    }
    const B = SOCK_BASES[p.base], t0 = B.threads[0], im = sockImages(p.base, t0);
    cardState[p.id] = t0;
    return `<article class="card" data-id="${p.id}">
      <div class="card__media"><img class="card__main" src="${im.flat}" alt="Written ${esc(p.name)}, ${THREADS[t0].name} diamond" loading="lazy"><img class="card__alt" src="${im.single || im.emb}" alt="" loading="lazy">
        <div class="card__quick"><p>Quick add — 3 pairs, one size</p><div class="sizes"><button class="size size--wide" data-quick="${p.id}" data-size="${SOCK_SIZES[0]}">Add 3 pairs · ${SOCK_SIZES[0]}</button></div></div></div>
      <div class="card__meta"><b>${esc(p.name)}</b><span>${money(p.price)}</span></div>
      <div class="card__opts"><div class="card__dots" role="radiogroup" aria-label="Diamond thread colour">${B.threads.map((t, i) => `<button class="${i ? '' : 'is-active'}" data-card="${p.id}" data-thread="${t}" style="--b:${B.base};--c:${THREADS[t].hex}" role="radio" aria-checked="${i === 0}" aria-label="${THREADS[t].name}" title="${THREADS[t].name}"><i></i></button>`).join('')}</div><small class="card__thread">${THREADS[t0].name}</small></div>
    </article>`;
  }
  $('#grid').innerHTML = PRODUCTS.map(cardHTML).join('');
  $('#grid').addEventListener('click', e => {
    const dot = e.target.closest('[data-card]');
    if (dot) {
      const card = dot.closest('.card'), p = byId(dot.dataset.card), t = dot.dataset.thread;
      cardState[p.id] = t;
      $$('.card__dots button', card).forEach(b => { const on = b === dot; b.classList.toggle('is-active', on); b.setAttribute('aria-checked', on); });
      const im = sockImages(p.base, t);
      const main = $('.card__main', card), alt = $('.card__alt', card);
      main.src = im.flat; main.alt = `Written ${p.name}, ${THREADS[t].name} diamond`; alt.src = im.single || im.emb;
      $('.card__thread', card).textContent = THREADS[t].name;
      return;
    }
    const q = e.target.closest('[data-quick]'); if (!q) return;
    const p = byId(q.dataset.quick);
    if (p.base) {
      const t = cardState[p.id];
      add(p.id, q.dataset.size, 1, `${THREADS[t].name} diamond`, sockImages(p.base, t).flat);
    } else add(p.id, q.dataset.size, 1, 'White');
  });

  /* ---------- checkout ---------- */
  const co = $('#checkout');
  let step = 0, details = {}, ship = SHIPPING[0];
  function setStep(n) {
    step = n;
    $$('.co-step', co).forEach(s => { s.hidden = +s.dataset.step !== n; });
    $$('#coSteps li').forEach((li, i) => { li.classList.toggle('is-active', i === n); li.classList.toggle('is-done', i < n || n === 3); });
    $('.checkout__summary').hidden = n === 3;
    co.scrollTop = 0;
  }
  function summary() {
    $('#sumItems').innerHTML = cart.map(l => { const p = byId(l.id);
      return `<li><img src="${esc(l.img || p.img)}" alt=""><span>${esc(p.name)}<small>${esc(label(l))} · Qty ${l.qty}</small></span><span>${money(p.price * l.qty)}</span></li>`; }).join('');
    $('#sumSub').textContent = money(subtotal());
    $('#sumShip').textContent = step >= 1 ? money(ship.price) : '—';
    $('#sumTotal').textContent = money(subtotal() + (step >= 1 ? ship.price : 0));
  }
  function openCheckout() {
    if (!cart.length) return;
    close(); co.hidden = false; lock && lock();
    setStep(0); summary(); setTimeout(() => $('#coDetails input').focus(), 50);
  }
  function closeCheckout() { co.hidden = true; unlock && unlock(); }
  $('#checkoutBtn').addEventListener('click', openCheckout);
  $('#coClose').addEventListener('click', closeCheckout);
  $$('[data-back]', co).forEach(b => b.addEventListener('click', () => { setStep(step - 1); summary(); }));
  $('#shipOptions').innerHTML = SHIPPING.map((s, i) => `<label class="opt"><input type="radio" name="ship" value="${s.id}" ${i === 0 ? 'checked' : ''}><div><strong>${s.name}</strong><span>${s.note}</span></div><strong>${money(s.price)}</strong></label>`).join('');
  $('#shipOptions').addEventListener('change', e => { ship = SHIPPING.find(s => s.id === e.target.value); summary(); });
  $('#coDetails').addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target; let ok = true;
    $$('input', f).forEach(i => { const bad = !i.checkValidity() || (i.required && !i.value.trim()); i.classList.toggle('invalid', bad); if (bad) ok = false; });
    const m = $('.form-msg', f);
    if (!ok) { m.textContent = 'Please fill in the highlighted fields.'; m.classList.add('err'); return; }
    m.textContent = ''; details = Object.fromEntries(new FormData(f));
    setStep(1); summary();
  });
  $('#coDelivery').addEventListener('submit', e => {
    e.preventDefault(); setStep(2); summary();
    $('#reviewList').innerHTML = `
      <dt>Contact</dt><dd>${esc(details.email)} · ${esc(details.phone)}</dd>
      <dt>Ship to</dt><dd>${esc(details.first)} ${esc(details.last)}, ${esc(details.address)}, ${esc(details.city)} ${esc(details.zip)}</dd>
      <dt>Delivery</dt><dd>${ship.name} — ${money(ship.price)}</dd>
      <dt>Payment</dt><dd>Not connected (demo)</dd>
      <dt>Total</dt><dd><strong>${money(subtotal() + ship.price)}</strong></dd>`;
  });
  $('#placeOrder').addEventListener('click', () => {
    $('#orderNo').textContent = '#WR-' + Math.floor(100000 + Math.random() * 900000);
    $('#orderName').textContent = details.first || 'there';
    cart = []; save(); setStep(3);
  });
  $('#coFinish').addEventListener('click', closeCheckout);
  co.addEventListener('keydown', e => { if (e.key === 'Escape' && step < 3) closeCheckout(); });

  $('#newsForm').addEventListener('submit', e => { e.preventDefault(); $('#newsMsg').textContent = "You're on the list (demo — nothing was sent)."; e.target.reset(); });
  $('#year').textContent = new Date().getFullYear();

  render();
  return { add, open, cardState };
}
