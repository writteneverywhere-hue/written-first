/* =========================================================
   The thread.
   One continuous thread runs through the whole site: on load a
   needle writes the Written signature in the preloader, then the
   same needle and thread become the cursor. Other code can take
   the needle for a while (e.g. to stitch the logo onto the 3D
   sock) and hand it back:  window.WrittenThread.{lead, release,
   setColour, setLabel, penAt, signed}.
   Classic script (not a module) so it starts before the 3D loads.
   ========================================================= */
(() => {
  const PEN = /*PEN*/null;                 // [x, y, t, drawing] in logo viewBox units, t ∈ 0..1
  const VB_W = 951.6, VB_H = 407.8;
  const SIGN_DUR = 2.9;                    // seconds to write the signature
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const root = document.documentElement;

  /* ---------- pen path lookup ---------- */
  function penAt(t) {
    if (!PEN || !PEN.length) return null;
    if (t <= PEN[0][2]) return { x: PEN[0][0], y: PEN[0][1], draw: true };
    let lo = 0, hi = PEN.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (PEN[m][2] <= t) lo = m; else hi = m; }
    const a = PEN[lo], b = PEN[hi];
    const k = b[2] > a[2] ? Math.min(1, Math.max(0, (t - a[2]) / (b[2] - a[2]))) : 1;
    return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, draw: !!b[3] };
  }

  /* ---------- canvas ---------- */
  const cv = document.createElement('canvas');
  cv.className = 'thread-cv';
  cv.setAttribute('aria-hidden', 'true');
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, DPR = 1;
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
  }

  /* ---------- rope (verlet) ---------- */
  const N = 11, SEG = 7, NEEDLE = 19;      // a short thread: ~70px of thread behind the needle
  const px = new Float32Array(N), py = new Float32Array(N), ox = new Float32Array(N), oy = new Float32Array(N);
  let tipX = -200, tipY = -200, pointerX = -200, pointerY = -200, havePointer = false;
  function placeRope(x, y) {
    for (let i = 0; i < N; i++) { px[i] = ox[i] = x - i * 2; py[i] = oy[i] = y + NEEDLE + i * SEG * 0.9; }
    tipX = x; tipY = y;
  }

  /* ---------- state ---------- */
  const col = { r: 18, g: 18, b: 20 }, colT = { r: 11, g: 107, b: 71 };
  // theme preview (?theme=…): start in that accent so the loading signature never flashes blue (values match data.js)
  try {
    const acc = { blue: [42, 72, 255], maroon: [122, 31, 51], green: [58, 154, 53] }[new URLSearchParams(location.search).get('theme')];
    if (acc) { colT.r = acc[0]; colT.g = acc[1]; colT.b = acc[2]; }
  } catch (e) { /* no URL API: keep the default */ }
  // the thread wears the colour of what it is stitching: `ink` while it writes the word, else the diamond colour (colT)
  const INK = { r: 18, g: 18, b: 20 };
  let ink = INK;                // the loading signature starts with the word, which is black
  let mode = 'sign';            // sign → follow (pointer) | lead (someone else drives the needle)
  let leadX = 0, leadY = 0, releaseT = 1, relFromX = 0, relFromY = 0;
  let alpha = 0, alphaT = 1, ring = 0, ringT = 0, label = '', labelA = 0, darkBg = false, manualLabel = false;
  let signT = 0, signDone = false, signResolve;
  const signed = new Promise(r => { signResolve = r; });

  function hexToRgb(h) { const n = parseInt(h.replace('#', ''), 16); return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }; }

  /* ---------- preloader: the needle writes the signature ---------- */
  let sigSvg = null, sigPaths = [], sigDia = null, tScript = 0.893;
  function setupSignature() {
    sigSvg = document.querySelector('.sig');
    if (!sigSvg) return false;
    sigPaths = [...sigSvg.querySelectorAll('.sig__m path')].map(p => ({ el: p, l: +p.dataset.l, t0: +p.dataset.t0, t1: +p.dataset.t1 }));
    sigDia = sigSvg.querySelector('.sig__dia');
    tScript = +(sigSvg.dataset.tscript || tScript);
    return true;
  }
  function svgToScreen(x, y) {
    const r = sigSvg.getBoundingClientRect();
    return { x: r.left + (x / VB_W) * r.width, y: r.top + (y / VB_H) * r.height };
  }
  function drawSignature(t) {
    for (const p of sigPaths) {
      const k = p.t1 > p.t0 ? Math.min(1, Math.max(0, (t - p.t0) / (p.t1 - p.t0))) : (t >= p.t0 ? 1 : 0);
      p.el.style.strokeDashoffset = (p.l * (1 - k) + (k < 1 ? 1 : 0)).toFixed(2);
    }
    if (sigDia && t >= tScript) sigDia.classList.add('is-on');
    if (mode === 'sign') ink = t >= tScript ? null : INK;      // black for the word, the diamond's colour for the diamond
  }
  function finishSignature() {
    if (signDone) return;
    signDone = true; ink = null;
    if (sigSvg) drawSignature(1);
    root.classList.add('is-signed');
    if (fine && !reduce) { mode = 'follow'; releaseT = 0; relFromX = tipX; relFromY = tipY; if (!havePointer) alphaT = 0; }
    else alphaT = 0;                    // touch: the thread bows out after signing
    signResolve();
  }

  /* ---------- input ---------- */
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    pointerX = e.clientX; pointerY = e.clientY;
    if (!havePointer) { havePointer = true; if (mode === 'follow') { releaseT = 1; placeRope(pointerX, pointerY); alphaT = 1; } }
  }, { passive: true });
  addEventListener('mouseout', e => { if (!e.relatedTarget && mode === 'follow') alphaT = 0; });
  addEventListener('mouseover', () => { if (mode !== 'lead' && fine && !reduce && signDone) alphaT = 1; });
  const CLICKABLE = 'a, button, [role="button"], [role="radio"], label, summary, .swatch, .chip, [data-magnetic]';
  let overEl = null;
  addEventListener('pointerover', e => { overEl = e.target instanceof Element ? e.target : null; }, { passive: true });
  // labels can change while the pointer rests (e.g. a section switches mode), so re-read every frame
  function readTarget() {
    if (!overEl) return;
    const lab = overEl.closest('[data-cursor]');
    const click = overEl.closest(CLICKABLE);
    ringT = click ? 1 : 0;
    label = !click && lab ? lab.dataset.cursor || '' : '';
    darkBg = !!overEl.closest('.signed, .footer, .is-dark');
  }

  /* ---------- frame ---------- */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    // where the needle tip goes
    if (mode === 'sign') {
      signT += Math.min(dt, 1 / 30);              // if the page stalls, the needle waits instead of jumping
      const t = Math.min(1, signT / SIGN_DUR);
      if (sigSvg) {
        drawSignature(t);
        const p = penAt(t);
        if (p) { const s = svgToScreen(p.x, p.y); tipX = s.x; tipY = s.y; }
      }
      if (t >= 1) finishSignature();
    } else if (mode === 'lead') {
      tipX = leadX; tipY = leadY;
    } else {
      const tx = havePointer ? pointerX : tipX, ty = havePointer ? pointerY : tipY;
      if (releaseT < 1) {
        releaseT = Math.min(1, releaseT + dt / 0.55);
        const k = 1 - Math.pow(1 - releaseT, 3);
        tipX = relFromX + (tx - relFromX) * k; tipY = relFromY + (ty - relFromY) * k;
      } else { tipX = tx; tipY = ty; }
    }
    // physics
    const g = 1500 * dt * dt, damp = 0.965;
    for (let i = 1; i < N; i++) {
      const vx = (px[i] - ox[i]) * damp, vy = (py[i] - oy[i]) * damp;
      ox[i] = px[i]; oy[i] = py[i];
      px[i] += vx; py[i] += vy + g;
    }
    // the needle hangs off the tip, pointing away from the thread
    let dx = tipX - px[1], dy = tipY - py[1], dl = Math.hypot(dx, dy) || 1;
    px[0] = tipX - (dx / dl) * NEEDLE; py[0] = tipY - (dy / dl) * NEEDLE;
    for (let it = 0; it < 12; it++) {
      for (let i = 0; i < N - 1; i++) {
        const ax = px[i + 1] - px[i], ay = py[i + 1] - py[i];
        const d = Math.hypot(ax, ay) || 1e-4, diff = (d - SEG) / d;
        if (i === 0) { px[1] -= ax * diff; py[1] -= ay * diff; }
        else { px[i] += ax * diff * 0.5; py[i] += ay * diff * 0.5; px[i + 1] -= ax * diff * 0.5; py[i + 1] -= ay * diff * 0.5; }
      }
    }
    // easing of visual state
    if (!manualLabel) readTarget();
    const e = 1 - Math.exp(-dt * 10);
    alpha += (alphaT - alpha) * (1 - Math.exp(-dt * 6));
    ring += (ringT - ring) * e; labelA += ((label ? 1 : 0) - labelA) * e;
    const cT = ink || colT;
    col.r += (cT.r - col.r) * e; col.g += (cT.g - col.g) * e; col.b += (cT.b - col.b) * e;
    draw(now);
    requestAnimationFrame(frame);
  }

  function rgba(c, a, lift = 0) {
    const r = Math.round(c.r + (255 - c.r) * lift), g = Math.round(c.g + (255 - c.g) * lift), b = Math.round(c.b + (255 - c.b) * lift);
    return `rgba(${r},${g},${b},${a})`;
  }
  function tracePath() {
    ctx.beginPath(); ctx.moveTo(px[0], py[0]);
    for (let i = 1; i < N - 1; i++) { const mx = (px[i] + px[i + 1]) / 2, my = (py[i] + py[i + 1]) / 2; ctx.quadraticCurveTo(px[i], py[i], mx, my); }
    ctx.lineTo(px[N - 1], py[N - 1]);
  }
  function draw(now) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (alpha < 0.01) return;
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // a lighter thread on dark sections so it stays visible
    const lum = (0.3 * col.r + 0.59 * col.g + 0.11 * col.b) / 255;
    const lift = darkBg && lum < 0.35 ? 0.28 : 0;
    // soft shadow
    ctx.save(); ctx.translate(1.2, 2.2); tracePath(); ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 3.2; ctx.stroke(); ctx.restore();
    // a white thread on the light page gets a fine dark edge so it never disappears
    const pale = !darkBg && lum > 0.72;
    if (pale) { tracePath(); ctx.strokeStyle = 'rgba(20,22,28,0.5)'; ctx.lineWidth = 4; ctx.stroke(); }
    // the thread: body, then twisted-ply highlights
    tracePath(); ctx.strokeStyle = rgba(col, 1, lift); ctx.lineWidth = 2.8; ctx.stroke();
    ctx.save(); ctx.translate(-0.5, -0.6); tracePath();
    ctx.setLineDash([2.6, 3.4]); ctx.lineDashOffset = 0;
    ctx.strokeStyle = rgba(col, 0.75, 0.5 + lift * 0.5); ctx.lineWidth = 1.1; ctx.stroke(); ctx.restore();
    ctx.setLineDash([]);
    // a frayed end
    const ex = px[N - 1], ey = py[N - 1], tx = ex - px[N - 2], ty = ey - py[N - 2], tl = Math.hypot(tx, ty) || 1;
    ctx.strokeStyle = rgba(col, 0.7, lift); ctx.lineWidth = 0.8;
    for (const a of [-0.5, 0.15, 0.6]) {
      const c = Math.cos(a), s = Math.sin(a), ux = (tx * c - ty * s) / tl, uy = (tx * s + ty * c) / tl;
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + ux * 5, ey + uy * 5); ctx.stroke();
    }
    // the needle (tip at the cursor)
    const nx = tipX - px[0], ny = tipY - py[0], nl = Math.hypot(nx, ny) || 1, ux = nx / nl, uy = ny / nl, vx = -uy, vy = ux;
    const grd = ctx.createLinearGradient(px[0] + vx * 2, py[0] + vy * 2, px[0] - vx * 2, py[0] - vy * 2);
    grd.addColorStop(0, '#f4f5f8'); grd.addColorStop(0.5, '#a9adb8'); grd.addColorStop(1, '#5d616c');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(px[0] + vx * 1.7 + ux * 3.5, py[0] + vy * 1.7 + uy * 3.5);
    ctx.quadraticCurveTo(px[0] - ux * 2, py[0] - uy * 2, px[0] - vx * 1.7 + ux * 3.5, py[0] - vy * 1.7 + uy * 3.5);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,42,50,.55)'; ctx.lineWidth = 0.6; ctx.stroke();
    // the eye
    ctx.fillStyle = 'rgba(20,22,28,.85)';
    ctx.beginPath(); ctx.ellipse(px[0] + ux * 3.2, py[0] + uy * 3.2, 2.1, 0.7, Math.atan2(uy, ux), 0, Math.PI * 2); ctx.fill();
    // hover ring + context label
    if (ring > 0.02) {
      ctx.strokeStyle = pale ? `rgba(20,22,28,${0.7 * ring})` : rgba(col, 0.9 * ring, lift); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(tipX, tipY, 6 + 10 * ring, 0, Math.PI * 2); ctx.stroke();
    }
    if (labelA > 0.02 && label) {
      ctx.globalAlpha = alpha * labelA;
      ctx.font = '600 11px Archivo, system-ui, sans-serif';
      ctx.letterSpacing = '1.6px';
      const txt = label.toUpperCase(), w = ctx.measureText(txt).width;
      const lx = tipX + 16, ly = tipY + 22;
      ctx.fillStyle = darkBg ? 'rgba(255,255,255,.92)' : 'rgba(255,255,255,.88)';
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(lx - 9, ly - 13, w + 18, 22, 11) : ctx.rect(lx - 9, ly - 13, w + 18, 22); ctx.fill();
      ctx.fillStyle = lum > 0.6 ? 'rgb(18,18,20)' : rgba(col, 1, 0); ctx.fillText(txt, lx, ly + 2.5);
      ctx.letterSpacing = '0px';
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- boot ---------- */
  function boot() {
    document.body.appendChild(cv);
    resize(); addEventListener('resize', resize);
    if (fine && !reduce) root.classList.add('has-thread');
    const hasSig = setupSignature();
    if (reduce || !hasSig) {
      if (hasSig) drawSignature(1);
      signDone = true; root.classList.add('is-signed'); signResolve();
      mode = 'follow'; alpha = 0; alphaT = fine && !reduce ? 1 : 0;
      if (reduce) return;               // reduced motion: native cursor, no thread
    } else {
      const p = penAt(0); const s = svgToScreen(p.x, p.y);
      placeRope(s.x, s.y); alpha = 0; alphaT = 1;
    }
    requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.WrittenThread = {
    signed, penAt,
    get signDone() { return signDone; },
    get tScript() { return tScript; },
    /** take the needle: it goes to (x, y) in viewport px until release() */
    lead(x, y) { if (!signDone) return; if (mode !== 'lead') { mode = 'lead'; } leadX = x; leadY = y; alphaT = 1; },
    release() { if (mode !== 'lead') return; ink = null; mode = 'follow'; releaseT = 0; relFromX = tipX; relFromY = tipY; if (!(fine && !reduce)) alphaT = 0; },
    get leading() { return mode === 'lead'; },
    /** length of the thread + needle in px (checked by the QA kit) */
    get length() { return (N - 1) * SEG + NEEDLE; },
    /** the diamond thread colour (what the thread wears unless it is stitching the word) */
    setColour(hex) { Object.assign(colT, hexToRgb(hex)); },
    /** while stitching the word: the word's colour (black on a white sock, white on a black one); null = diamond colour */
    setInk(hex) { ink = hex ? hexToRgb(hex) : null; },
    setLabel(t) { manualLabel = t != null; label = t || ''; },
    finish: finishSignature
  };
})();
