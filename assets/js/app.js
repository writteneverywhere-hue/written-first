/* =========================================================
   Written — prototype app: products, motion, cart, demo checkout
   No libraries. Everything here is front-end only.
   ========================================================= */
(function () {
  "use strict";

  /* ---------------- config (edit prices/currency here) ---------------- */
  const CURRENCY = "Rs";                 // placeholder currency
  const LOCALE = "en-US";
  const SHIPPING = [
    { id: "standard", name: "Standard delivery", note: "3–5 working days", price: 250 },
    { id: "express", name: "Express delivery", note: "1–2 working days", price: 600 },
    { id: "cod", name: "Cash on delivery", note: "Pay when it arrives (demo)", price: 300 }
  ];
  const BOXER_SIZES = ["S", "M", "L", "XL", "XXL"];
  const SOCK_SIZES = ["S–M", "L–XL"];

  const PRODUCTS = [
    { id: "boxer", name: "Signature Boxer Brief", price: 2490, img: "assets/img/boxer-cut.webp", sizes: BOXER_SIZES,
      desc: "The white boxer brief with the Written signature on the waistband and the blue diamond beside it." },
    { id: "boxer-3", name: "Boxer Brief 3-Pack", price: 6490, compare: 7470, img: "assets/img/boxer-3pack.webp", sizes: BOXER_SIZES, badge: "Save",
      desc: "Three Signature Boxer Briefs in white. One for every day you can't be bothered to choose." },
    { id: "socks-3", name: "Crew Sock 3-Pack", price: 1990, img: "assets/img/socks-cut.webp", sizes: SOCK_SIZES,
      desc: "Ribbed white crew socks with raised Written embroidery and the diamond, finished in black thread." },
    { id: "set", name: "The Essentials Set", price: 7990, compare: 8480, img: "assets/img/essentials-set.webp", sizes: BOXER_SIZES, badge: "Bundle",
      desc: "Boxer Brief 3-Pack plus Crew Sock 3-Pack. Size refers to the boxers; socks come in S–M." }
  ];
  const LOOKS = [
    { title: "The Signature", items: ["boxer", "socks-3"] },
    { title: "The Stretch", items: ["boxer-3", "socks-3"] },
    { title: "The Crew", items: ["socks-3", "set"] }
  ];

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const byId = id => PRODUCTS.find(p => p.id === id);
  const money = n => `${CURRENCY} ${n.toLocaleString(LOCALE)}`;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isTouch = window.matchMedia("(hover: none)").matches;

  /* ---------------- storage (safe) ---------------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } }
  };

  /* ---------------- toast ---------------- */
  let toastT;
  function toast(msg) {
    const t = $("#toast");
    t.innerHTML = `<span class="gem"></span>${msg}`;
    t.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2200);
  }

  /* ================= CART ================= */
  let cart = store.get("written_cart", []);
  const cartEl = $("#cart"), scrim = $("#scrim");

  function saveCart() { store.set("written_cart", cart); renderCart(); }
  function addToCart(id, size, qty = 1) {
    const line = cart.find(l => l.id === id && l.size === size);
    if (line) line.qty = Math.min(line.qty + qty, 20); else cart.push({ id, size, qty });
    saveCart();
    const c = $("#cartCount"); c.classList.remove("bump"); void c.offsetWidth; c.classList.add("bump");
    toast(`Added ${byId(id).name} (${size})`);
  }
  const subtotal = () => cart.reduce((s, l) => s + byId(l.id).price * l.qty, 0);
  const count = () => cart.reduce((s, l) => s + l.qty, 0);

  function renderCart() {
    $("#cartCount").textContent = count();
    const body = $("#cartBody");
    if (!cart.length) {
      body.innerHTML = `<div class="cart__empty"><span class="gem"></span><p>Your cart is empty.</p>
        <a href="#product" class="btn btn--dark" data-close-cart>Shop the drop</a></div>`;
    } else {
      body.innerHTML = cart.map((l, i) => {
        const p = byId(l.id);
        return `<div class="line">
          <img src="${p.img}" alt="">
          <div><div class="line__name">${p.name}</div><div class="line__meta">Size ${l.size}</div>
            <div class="line__qty"><button data-dq="-1" data-i="${i}" aria-label="Decrease">−</button><span>${l.qty}</span><button data-dq="1" data-i="${i}" aria-label="Increase">+</button></div></div>
          <div class="line__right">${money(p.price * l.qty)}<button class="line__remove" data-rm="${i}">Remove</button></div>
        </div>`;
      }).join("");
    }
    $("#cartSubtotal").textContent = money(subtotal());
    $("#checkoutBtn").disabled = !cart.length;
  }
  $("#cartBody").addEventListener("click", e => {
    const b = e.target.closest("button,a"); if (!b) return;
    if (b.dataset.dq) { const l = cart[+b.dataset.i]; l.qty += +b.dataset.dq; if (l.qty < 1) cart.splice(+b.dataset.i, 1); saveCart(); }
    if (b.dataset.rm) { cart.splice(+b.dataset.rm, 1); saveCart(); }
    if (b.hasAttribute("data-close-cart")) closeCart();
  });
  function openCart() {
    scrim.hidden = false; requestAnimationFrame(() => scrim.classList.add("show"));
    cartEl.classList.add("open"); cartEl.setAttribute("aria-hidden", "false");
    $("#cartClose").focus();
  }
  function closeCart() {
    scrim.classList.remove("show"); cartEl.classList.remove("open"); cartEl.setAttribute("aria-hidden", "true");
    setTimeout(() => { scrim.hidden = true; }, 350);
  }
  $("#cartBtn").addEventListener("click", openCart);
  $("#cartClose").addEventListener("click", closeCart);
  scrim.addEventListener("click", closeCart);
  document.addEventListener("keydown", e => { if (e.key === "Escape") { closeCart(); } });

  /* ================= PRODUCT FOCUS ================= */
  let current = 0, selSize = null, qty = 1;
  const img = $("#pImg");

  function renderThumbs() {
    $("#pThumbs").innerHTML = PRODUCTS.map((p, i) =>
      `<button class="thumb" role="tab" aria-selected="${i === current}" aria-label="${p.name}" data-i="${i}"><img src="${p.img}" alt=""></button>`).join("");
  }
  function showProduct(i, dir = 1) {
    const p = PRODUCTS[i]; current = i; selSize = null; qty = 1;
    $("#pIndex").textContent = `${String(i + 1).padStart(2, "0")} / ${String(PRODUCTS.length).padStart(2, "0")}`;
    $("#pTitle").textContent = p.name;
    $("#pPrice").innerHTML = money(p.price) + (p.compare ? `<s>${money(p.compare)}</s>` : "");
    $("#pDesc").textContent = p.desc;
    $("#pQty").textContent = "1";
    $("#buyMsg").textContent = ""; $("#buyMsg").classList.remove("err");
    $("#pSizes").innerHTML = p.sizes.map(s => `<button type="button" class="size" aria-pressed="false" data-size="${s}">${s}</button>`).join("");
    $("#sizeGuideLink").hidden = p.id === "socks-3";
    // motion-blur swap like the reference
    if (img.getAttribute("src") !== p.img) {
      img.classList.add(dir > 0 ? "swap-out" : "swap-in");
      setTimeout(() => {
        img.src = p.img; img.alt = `Written ${p.name}`;
        img.classList.remove("swap-out", "swap-in");
        img.classList.add(dir > 0 ? "swap-in" : "swap-out");
        requestAnimationFrame(() => requestAnimationFrame(() => img.classList.remove("swap-in", "swap-out")));
      }, reduce ? 0 : 320);
    }
    renderThumbs();
  }
  $("#pThumbs").addEventListener("click", e => {
    const t = e.target.closest(".thumb"); if (!t) return;
    const i = +t.dataset.i; if (i !== current) showProduct(i, i > current ? 1 : -1);
  });
  $("#pSizes").addEventListener("click", e => {
    const b = e.target.closest(".size"); if (!b) return;
    $$(".size", $("#pSizes")).forEach(x => x.setAttribute("aria-pressed", "false"));
    b.setAttribute("aria-pressed", "true"); selSize = b.dataset.size;
    $("#buyMsg").textContent = "";
  });
  $$(".qty__btn").forEach(b => b.addEventListener("click", () => {
    qty = Math.max(1, Math.min(20, qty + +b.dataset.q)); $("#pQty").textContent = qty;
  }));
  $("#buyForm").addEventListener("submit", e => {
    e.preventDefault();
    const msg = $("#buyMsg");
    if (!selSize) { msg.textContent = "Pick a size first."; msg.classList.add("err"); $(".size").focus(); return; }
    msg.classList.remove("err");
    addToCart(PRODUCTS[current].id, selSize, qty);
    msg.textContent = "Added — view it in your cart.";
  });
  // keyboard arrows switch product when the section is focused/visible
  document.addEventListener("keydown", e => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    if (e.target.closest("input,textarea,select,dialog,.checkout")) return;
    const r = $("#product").getBoundingClientRect();
    if (r.top > window.innerHeight * 0.5 || r.bottom < window.innerHeight * 0.5) return;
    const d = e.key === "ArrowRight" ? 1 : -1;
    showProduct((current + d + PRODUCTS.length) % PRODUCTS.length, d);
  });

  // 3D tilt + drag-to-spin on the viewer
  (function viewer() {
    const box = $("#viewer"), item = $("#viewerItem");
    let rx = 0, ry = 0, drag = false, sx = 0, base = 0, spin = 0, vel = 0, raf = 0;
    function apply() { item.style.transform = `rotateX(${rx}deg) rotateY(${ry + spin}deg)`; }
    box.addEventListener("pointermove", e => {
      const r = box.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      if (drag) { const d = e.clientX - sx; vel = d - (spin - base); spin = base + d * 0.5; }
      else if (!isTouch) { ry = px * 22; rx = -py * 14; }
      apply();
    });
    box.addEventListener("pointerleave", () => { if (!drag) { rx = 0; ry = 0; apply(); } });
    box.addEventListener("pointerdown", e => {
      drag = true; sx = e.clientX; base = spin; box.classList.add("dragging");
      item.style.transition = "none"; box.setPointerCapture(e.pointerId);
    });
    function release() {
      if (!drag) return; drag = false; box.classList.remove("dragging");
      item.style.transition = "";
      // ease back to front-facing so the photo never shows edge-on for long
      cancelAnimationFrame(raf);
      const settle = () => { spin += (0 - spin) * 0.12; apply(); if (Math.abs(spin) > 0.3) raf = requestAnimationFrame(settle); else { spin = 0; apply(); } };
      raf = requestAnimationFrame(settle);
    }
    box.addEventListener("pointerup", release);
    box.addEventListener("pointercancel", release);
  })();

  /* ================= HERO motion ================= */
  (function hero() {
    const floats = $$("#heroStage .float");
    const seeds = floats.map((_, i) => ({ ph: i * 1.7, rz: (i % 2 ? -1 : 1) * (6 + i * 3) }));
    let mx = 0, my = 0, tx = 0, ty = 0, visible = true, raf = 0;
    window.addEventListener("pointermove", e => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; }, { passive: true });
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) go(); }).observe($("#hero"));
    function frame(now) {
      raf = 0;
      const t = now / 1000, sy = window.scrollY;
      mx += (tx - mx) * 0.07; my += (ty - my) * 0.07;
      floats.forEach((el, i) => {
        const d = +el.dataset.depth, s = seeds[i];
        const bob = reduce ? 0 : Math.sin(t * 0.9 + s.ph) * 10 * d;
        const x = mx * -60 * d, y = my * -40 * d + bob - sy * 0.35 * d;
        const rz = (reduce ? 0 : Math.sin(t * 0.5 + s.ph) * 3) + s.rz * 0.4 + mx * 8 * d;
        const ry = mx * 25 * d, rx = -my * 18 * d;
        el.style.transform = `translate3d(${x}px,${y}px,${d * 60}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${el.classList.contains("gem") ? 45 + rz : rz}deg)`;
      });
      if (visible) go();
    }
    function go() { if (!raf) raf = requestAnimationFrame(frame); }
    go();
    // intro reveal
    const copy = $$(".hero__copy > *");
    copy.forEach((el, i) => { el.classList.add("reveal"); el.style.transitionDelay = `${0.1 + i * 0.12}s`; });
    floats.forEach((el, i) => { el.style.opacity = "0"; el.style.transition = `opacity 1.2s ${0.3 + i * 0.12}s`; });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      copy.forEach(el => el.classList.add("in"));
      floats.forEach(el => { el.style.opacity = ""; });
    }));
  })();

  /* ================= THE LOOK ================= */
  (function look() {
    const stage = $("#lookStage"), cards = $$(".look__card", stage);
    function select(i, user) {
      stage.classList.add("has-active");
      cards.forEach((c, j) => { c.classList.toggle("is-active", j === i); c.setAttribute("aria-pressed", j === i); });
      const L = LOOKS[i];
      $("#lookLabel").textContent = `Look ${String(i + 1).padStart(2, "0")}`;
      $("#lookTitle").textContent = L.title;
      $("#lookItems").innerHTML = L.items.map(id => {
        const p = byId(id);
        return `<li class="look__item"><img src="${p.img}" alt=""><div><strong>${p.name}</strong>${money(p.price)}</div>
          <button class="btn btn--dark" data-add="${id}">Add</button></li>`;
      }).join("");
      if (user && isTouch) cards[i].scrollIntoView({ behavior: reduce ? "auto" : "smooth", inline: "center", block: "nearest" });
    }
    cards.forEach((c, i) => c.addEventListener("click", () => select(i, true)));
    $("#lookItems").addEventListener("click", e => {
      const b = e.target.closest("[data-add]"); if (!b) return;
      const p = byId(b.dataset.add);
      addToCart(p.id, p.sizes.includes("M") ? "M" : p.sizes[0]);
      toast(`Added ${p.name} — size M by default, change in cart`);
    });
    select(0);
  })();

  /* ================= STATEMENT parallax ================= */
  (function statement() {
    const sec = $("#statement"), items = $$(".st", sec);
    let visible = false, raf = 0;
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) go(); }).observe(sec);
    function frame() {
      raf = 0;
      const r = sec.getBoundingClientRect();
      const p = (window.innerHeight - r.top) / (window.innerHeight + r.height) - 0.5; // -0.5..0.5
      items.forEach(el => {
        const s = +el.dataset.speed;
        const base = el.classList.contains("gem") ? 45 : (el.classList.contains("s1") ? -14 : 0);
        el.style.transform = `translate3d(0,${p * s * 500}px,0) rotate(${base + p * s * 40}deg)`;
      });
      const w = $(".statement__word", sec);
      w.style.transform = `scale(${1 + Math.max(0, 0.15 - Math.abs(p) * 0.3)})`;
      w.style.letterSpacing = `${-0.06 + Math.abs(p) * 0.04}em`;
      if (visible) go();
    }
    function go() { if (!raf) raf = requestAnimationFrame(frame); }
  })();

  /* ================= DETAILS tilt ================= */
  if (!isTouch) $$(".tilt").forEach(el => {
    el.addEventListener("pointermove", e => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = `rotateY(${x * 12}deg) rotateX(${-y * 10}deg) translateZ(10px)`;
    });
    el.addEventListener("pointerleave", () => { el.style.transform = ""; });
  });

  /* ================= COLLECTION grid ================= */
  $("#grid").innerHTML = PRODUCTS.map((p, i) => `
    <article class="card">
      ${p.badge ? `<span class="badge">${p.badge}</span>` : ""}
      <button class="card__img" data-view="${i}" aria-label="View ${p.name}"><img src="${p.img}" alt="Written ${p.name}" loading="lazy"></button>
      <div class="card__meta"><strong>${p.name}</strong><span>${money(p.price)}</span></div>
      <select aria-label="Size for ${p.name}" data-size-for="${p.id}">
        <option value="">Select size</option>${p.sizes.map(s => `<option>${s}</option>`).join("")}
      </select>
      <button class="btn btn--dark" data-quick="${p.id}">Add to cart</button>
    </article>`).join("");
  $("#grid").addEventListener("click", e => {
    const v = e.target.closest("[data-view]");
    if (v) { showProduct(+v.dataset.view, 1); $("#product").scrollIntoView({ behavior: reduce ? "auto" : "smooth" }); return; }
    const q = e.target.closest("[data-quick]"); if (!q) return;
    const sel = $(`[data-size-for="${q.dataset.quick}"]`);
    if (!sel.value) { sel.focus(); sel.style.borderColor = "#c0262d"; toast("Pick a size first"); setTimeout(() => sel.style.borderColor = "", 1500); return; }
    addToCart(q.dataset.quick, sel.value);
  });

  /* ================= CHECKOUT (demo) ================= */
  const co = $("#checkout");
  let step = 0, details = {}, ship = SHIPPING[0];
  function setStep(n) {
    step = n;
    $$(".co-step", co).forEach(s => { s.hidden = +s.dataset.step !== n; });
    $$("#steps li").forEach((li, i) => { li.classList.toggle("is-active", i === n); li.classList.toggle("is-done", i < n || n === 3); });
    $(".checkout__summary").hidden = n === 3;
    co.scrollTop = 0;
  }
  function renderSummary() {
    $("#sumItems").innerHTML = cart.map(l => { const p = byId(l.id);
      return `<li><img src="${p.img}" alt=""><span>${p.name}<small>Size ${l.size} · Qty ${l.qty}</small></span><span>${money(p.price * l.qty)}</span></li>`; }).join("");
    $("#sumSub").textContent = money(subtotal());
    $("#sumShip").textContent = step >= 1 ? money(ship.price) : "—";
    $("#sumTotal").textContent = money(subtotal() + (step >= 1 ? ship.price : 0));
  }
  function openCheckout() {
    if (!cart.length) return;
    closeCart(); co.hidden = false; document.body.style.overflow = "hidden";
    setStep(0); renderSummary(); $("#coDetails input").focus();
  }
  function closeCheckout() { co.hidden = true; document.body.style.overflow = ""; }
  $("#checkoutBtn").addEventListener("click", openCheckout);
  $("#coClose").addEventListener("click", closeCheckout);
  $$("[data-back]", co).forEach(b => b.addEventListener("click", () => { setStep(step - 1); renderSummary(); }));

  $("#shipOptions").innerHTML = SHIPPING.map((s, i) => `
    <label class="opt"><input type="radio" name="ship" value="${s.id}" ${i === 0 ? "checked" : ""}>
      <div><strong>${s.name}</strong><span>${s.note}</span></div><strong>${money(s.price)}</strong></label>`).join("");
  $("#shipOptions").addEventListener("change", e => { ship = SHIPPING.find(s => s.id === e.target.value); renderSummary(); });

  $("#coDetails").addEventListener("submit", e => {
    e.preventDefault();
    const f = e.target; let ok = true;
    $$("input", f).forEach(i => {
      const bad = !i.checkValidity() || (i.required && !i.value.trim());
      i.classList.toggle("invalid", bad); if (bad) ok = false;
    });
    const m = $(".form-msg", f);
    if (!ok) { m.textContent = "Please fill in the highlighted fields."; m.classList.add("err"); return; }
    m.textContent = ""; details = Object.fromEntries(new FormData(f));
    setStep(1); renderSummary();
  });
  $("#coDelivery").addEventListener("submit", e => {
    e.preventDefault(); setStep(2); renderSummary();
    $("#reviewList").innerHTML = `
      <dt>Contact</dt><dd>${esc(details.email)} · ${esc(details.phone)}</dd>
      <dt>Ship to</dt><dd>${esc(details.first)} ${esc(details.last)}, ${esc(details.address)}, ${esc(details.city)} ${esc(details.zip || "")}</dd>
      <dt>Delivery</dt><dd>${ship.name} — ${money(ship.price)}</dd>
      <dt>Payment</dt><dd>Not connected (demo)</dd>
      <dt>Total</dt><dd><strong>${money(subtotal() + ship.price)}</strong></dd>`;
  });
  $("#placeOrder").addEventListener("click", () => {
    $("#orderNo").textContent = "#WR-" + Math.floor(100000 + Math.random() * 900000);
    $("#orderName").textContent = details.first || "there";
    cart = []; saveCart(); setStep(3);
  });
  $("#coFinish").addEventListener("click", () => { closeCheckout(); window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); });
  function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  co.addEventListener("keydown", e => { if (e.key === "Escape" && step < 3) closeCheckout(); });

  /* ================= misc ================= */
  $("#sizeGuideLink").addEventListener("click", e => { e.preventDefault(); const d = $("#sizeGuide"); if (d.showModal) d.showModal(); });
  $("#newsForm").addEventListener("submit", e => {
    e.preventDefault(); $("#newsMsg").textContent = "You're on the list (demo — nothing was sent)."; e.target.reset();
  });
  $("#year").textContent = new Date().getFullYear();
  const nav = $("#nav");
  window.addEventListener("scroll", () => nav.classList.toggle("is-scrolled", window.scrollY > 10), { passive: true });

  // section reveal on scroll
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.15 });
  $$(".section-head, .detail, .card, .product__name, .product__buy, .look__panel").forEach((el, i) => {
    el.classList.add("reveal"); el.style.transitionDelay = `${(i % 4) * 0.08}s`; io.observe(el);
  });

  if (isTouch) $(".viewer__hint").textContent = "Drag to spin";
  showProduct(0);
  renderCart();
})();
