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
  const PEN = [[200.0,16.1,0.0,1],[182.2,36.8,0.0051,1],[160.7,65.1,0.0119,1],[156.5,71.5,0.0133,1],[148.0,82.5,0.016,1],[140.4,94.3,0.0187,1],[133.6,103.2,0.0208,1],[121.4,121.7,0.0251,1],[95.6,164.0,0.0347,1],[80.4,191.0,0.0408,1],[64.0,223.1,0.0479,1],[61.8,226.5,0.0487,1],[41.1,272.1,0.0585,1],[39.5,277.2,0.0596,1],[31.8,295.8,0.0635,1],[24.2,319.4,0.0684,1],[19.6,338.0,0.0721,1],[17.9,354.9,0.0753,1],[17.9,358.3,0.0759,1],[19.2,360.0,0.0763,1],[22.6,361.2,0.0771,1],[23.4,361.2,0.0817,0],[23.4,361.2,0.0817,1],[36.9,357.4,0.0844,1],[41.6,354.1,0.0855,1],[55.5,339.3,0.0892,1],[68.2,324.5,0.0929,1],[154.3,219.3,0.1185,1],[156.9,216.8,0.1192,1],[162.0,214.2,0.1203,1],[175.5,209.2,0.1231,1],[177.2,208.8,0.128,0],[177.2,208.8,0.128,1],[178.4,210.0,0.1283,1],[178.4,211.7,0.1286,1],[173.4,233.7,0.133,1],[166.6,245.5,0.1357,1],[151.0,277.6,0.1427,1],[142.5,299.6,0.1473,1],[138.3,313.1,0.1501,1],[136.6,326.6,0.1527,1],[137.0,333.4,0.1539,1],[137.9,336.7,0.1546,1],[139.1,338.4,0.155,1],[140.8,339.3,0.1554,1],[145.9,340.5,0.1564,1],[157.7,338.4,0.1587,1],[159.4,337.6,0.1591,1],[166.2,333.4,0.1606,1],[179.3,323.7,0.1637,1],[212.6,294.5,0.172,1],[248.5,260.3,0.1811,1],[296.7,215.9,0.1932,1],[306.0,208.3,0.1955,1],[311.1,206.2,0.1965,1],[317.8,204.5,0.1979,1],[177.2,208.3,0.2028,0],[177.2,208.3,0.2028,1],[198.3,180.0,0.2095,1],[199.1,178.3,0.2099,1],[227.0,143.7,0.2183,1],[237.1,132.7,0.221,1],[319.5,204.1,0.226,0],[319.5,204.1,0.226,1],[324.6,207.5,0.2271,1],[328.8,211.3,0.2282,1],[330.5,212.1,0.2286,1],[337.3,213.4,0.2299,1],[349.1,213.8,0.2321,1],[350.8,214.7,0.2324,1],[354.6,218.5,0.2334,1],[325.4,272.1,0.2381,0],[325.4,272.1,0.2381,1],[325.0,270.4,0.2385,1],[326.3,269.2,0.2388,1],[338.5,251.0,0.243,1],[349.1,237.1,0.2463,1],[351.2,232.0,0.2474,1],[354.6,220.2,0.2498,1],[355.4,218.9,0.2546,0],[355.4,218.9,0.2546,1],[362.2,215.1,0.2561,1],[370.2,208.8,0.2581,1],[371.5,207.9,0.2629,0],[371.5,207.9,0.2629,1],[373.2,208.3,0.2632,1],[374.8,207.9,0.2636,1],[391.7,202.4,0.2671,1],[401.5,195.2,0.2694,1],[418.4,191.0,0.2728,1],[386.2,176.7,0.2775,0],[386.2,176.7,0.2775,1],[378.6,185.5,0.2796,1],[375.3,194.0,0.2814,1],[371.5,207.5,0.2842,1],[419.2,191.4,0.2888,0],[419.2,191.4,0.2888,1],[420.0,203.3,0.291,1],[421.3,208.3,0.292,1],[423.4,211.3,0.2927,1],[428.5,213.0,0.2938,1],[447.1,212.6,0.2972,1],[448.8,213.0,0.2975,1],[450.0,214.2,0.2978,1],[419.2,191.0,0.3025,0],[419.2,191.0,0.3025,1],[420.0,189.3,0.3028,1],[450.0,214.7,0.3077,0],[450.0,214.7,0.3077,1],[445.8,233.3,0.3114,1],[444.1,236.6,0.3121,1],[441.2,251.8,0.3151,1],[442.0,255.2,0.3158,1],[442.9,256.9,0.3162,1],[444.5,258.2,0.3166,1],[449.6,257.8,0.3175,1],[461.4,255.2,0.3199,1],[475.0,246.8,0.323,1],[493.1,232.8,0.3273,1],[511.7,227.3,0.3311,1],[450.5,214.2,0.3358,0],[450.5,214.2,0.3358,1],[464.4,201.2,0.3395,1],[476.2,185.1,0.3433,1],[485.1,174.1,0.3459,1],[512.5,226.9,0.3508,0],[512.5,226.9,0.3508,1],[527.8,207.5,0.3554,1],[530.3,205.0,0.3561,1],[547.6,177.9,0.3623,1],[566.6,152.2,0.3684,1],[570.0,143.7,0.3702,1],[572.5,133.6,0.3723,1],[512.5,227.8,0.377,0],[512.5,227.8,0.377,1],[512.5,248.0,0.3807,1],[513.4,251.4,0.3814,1],[514.7,252.7,0.3817,1],[516.4,253.1,0.3821,1],[533.2,249.3,0.3854,1],[543.4,243.0,0.3878,1],[559.4,230.3,0.3916,1],[576.3,225.2,0.3951,1],[545.5,134.8,0.3999,0],[545.5,134.8,0.3999,1],[552.3,131.5,0.4014,1],[555.6,130.6,0.402,1],[569.2,129.8,0.4046,1],[570.8,130.2,0.4049,1],[572.1,131.5,0.4052,1],[573.4,132.3,0.4101,0],[573.4,132.3,0.4101,1],[581.8,128.1,0.4119,1],[585.2,126.8,0.4126,1],[586.9,126.8,0.4129,1],[598.7,121.7,0.4155,1],[577.6,224.8,0.4203,0],[577.6,224.8,0.4203,1],[578.4,223.1,0.4206,1],[592.4,205.0,0.425,1],[611.4,174.5,0.4319,1],[634.2,142.9,0.4394,1],[639.3,126.0,0.4429,1],[577.6,225.2,0.4478,0],[577.6,225.2,0.4478,1],[578.0,238.7,0.4502,1],[579.3,245.5,0.4516,1],[580.1,247.2,0.4519,1],[583.5,248.5,0.4526,1],[585.2,248.5,0.453,1],[598.7,245.1,0.4557,1],[603.8,242.6,0.4568,1],[617.3,233.3,0.4599,1],[624.5,226.9,0.4617,1],[627.9,225.2,0.4625,1],[644.8,220.6,0.4659,1],[600.0,121.3,0.4705,0],[600.0,121.3,0.4705,1],[601.3,122.6,0.4708,1],[604.6,123.4,0.4715,1],[626.6,122.2,0.4756,1],[636.7,122.2,0.4774,1],[638.4,123.4,0.4778,1],[600.0,120.9,0.4827,0],[600.0,120.9,0.4827,1],[604.2,105.7,0.4857,1],[606.3,102.3,0.4865,1],[622.8,82.9,0.4913,1],[640.5,63.4,0.4962,1],[642.2,62.6,0.4965,1],[640.1,124.3,0.5013,0],[640.1,124.3,0.5013,1],[643.5,122.2,0.502,1],[648.6,120.1,0.5031,1],[655.3,118.4,0.5045,1],[663.8,114.1,0.5063,1],[665.0,113.7,0.5111,0],[665.0,113.7,0.5111,1],[668.0,116.3,0.5118,1],[691.7,115.4,0.5162,1],[722.1,112.0,0.522,1],[752.5,110.3,0.5277,1],[757.5,108.6,0.5287,1],[760.9,106.5,0.5295,1],[665.0,113.3,0.5341,0],[665.0,113.3,0.5341,1],[668.4,101.5,0.5365,1],[671.4,94.7,0.5379,1],[675.2,90.9,0.5389,1],[687.8,75.3,0.5427,1],[692.9,70.2,0.544,1],[696.7,65.1,0.5452,1],[699.3,62.6,0.5459,1],[700.9,62.2,0.5462,1],[662.1,202.0,0.5509,0],[662.1,202.0,0.5509,1],[666.3,186.8,0.554,1],[676.4,175.0,0.5569,1],[683.6,168.6,0.5587,1],[695.0,160.2,0.5614,1],[700.1,157.2,0.5626,1],[705.2,155.1,0.5637,1],[717.0,153.4,0.5659,1],[718.7,153.8,0.5663,1],[722.1,156.0,0.567,1],[722.9,159.3,0.5677,1],[722.9,162.7,0.5684,1],[720.0,172.9,0.5705,1],[715.3,179.6,0.572,1],[707.3,187.2,0.5741,1],[697.6,194.0,0.5764,1],[687.4,199.5,0.5786,1],[682.4,201.6,0.5797,1],[667.2,204.1,0.5827,1],[663.8,204.1,0.5833,1],[662.5,202.8,0.5836,1],[661.7,202.4,0.5883,0],[661.7,202.4,0.5883,1],[654.9,206.2,0.5898,1],[651.9,208.8,0.5906,1],[648.6,213.8,0.5917,1],[645.2,220.6,0.5932,1],[645.2,221.0,0.5978,0],[645.2,221.0,0.5978,1],[646.9,234.5,0.6004,1],[648.6,239.6,0.6015,1],[651.1,242.1,0.6021,1],[654.5,243.8,0.6029,1],[659.5,244.7,0.6038,1],[669.7,243.4,0.6058,1],[678.1,241.3,0.6075,1],[683.2,239.2,0.6086,1],[700.1,230.3,0.6123,1],[716.6,219.3,0.6161,1],[728.8,210.4,0.619,1],[745.7,205.8,0.6224,1],[747.4,205.8,0.6227,1],[750.4,208.3,0.6235,1],[740.2,234.1,0.6282,0],[740.2,234.1,0.6282,1],[745.3,225.7,0.6301,1],[750.4,210.4,0.6333,1],[751.2,208.8,0.6381,0],[751.2,208.8,0.6381,1],[765.1,196.1,0.6416,1],[766.4,195.7,0.6464,0],[766.4,195.7,0.6464,1],[768.1,196.5,0.6468,1],[769.8,196.5,0.6471,1],[778.2,194.4,0.6488,1],[788.4,191.0,0.6509,1],[803.6,178.3,0.6546,1],[812.0,172.0,0.6566,1],[818.8,167.8,0.6582,1],[835.7,164.4,0.6615,1],[837.4,164.8,0.6618,1],[838.2,166.5,0.6622,1],[837.0,175.0,0.6638,1],[834.8,185.1,0.6658,1],[828.9,200.3,0.669,1],[826.4,215.5,0.672,1],[827.2,218.9,0.6727,1],[829.4,221.9,0.6734,1],[831.0,222.7,0.6738,1],[836.1,223.5,0.6747,1],[842.9,222.7,0.676,1],[853.0,219.7,0.6781,1],[863.1,214.7,0.6803,1],[876.7,205.8,0.6834,1],[881.7,202.0,0.6847,1],[883.0,198.6,0.6854,1],[766.4,195.2,0.6902,0],[766.4,195.2,0.6902,1],[773.6,175.0,0.6945,1],[777.8,168.6,0.6959,1],[785.0,159.3,0.6982,1],[507.9,136.5,0.6984,1],[508.3,134.8,0.6987,1],[515.9,127.2,0.7006,1],[522.3,119.6,0.7025,1],[231.6,379.4,0.7025,1],[236.7,376.0,0.7037,1],[273.9,362.9,0.7114,1],[289.1,358.7,0.7145,1],[322.9,347.3,0.7215,1],[351.6,339.3,0.7273,1],[353.3,338.4,0.7277,1],[366.8,335.1,0.7304,1],[380.3,330.8,0.7332,1],[392.2,327.9,0.7356,1],[393.9,327.0,0.736,1],[429.3,318.2,0.7431,1],[431.0,317.3,0.7434,1],[444.5,313.9,0.7462,1],[459.7,310.6,0.7492,1],[469.9,309.3,0.7511,1],[478.3,308.9,0.7527,1],[481.3,311.4,0.7534,1],[377.4,391.7,0.7581,0],[377.4,391.7,0.7581,1],[380.8,389.1,0.7589,1],[394.3,381.1,0.762,1],[412.9,371.0,0.7661,1],[415.0,367.6,0.767,1],[419.2,357.4,0.7691,1],[422.6,354.9,0.7699,1],[449.6,338.9,0.7761,1],[475.0,325.8,0.7817,1],[480.9,313.9,0.7842,1],[413.3,371.0,0.7892,0],[413.3,371.0,0.7892,1],[416.2,373.1,0.7898,1],[417.9,373.1,0.7902,1],[434.8,370.1,0.7935,1],[443.3,367.2,0.7952,1],[450.0,364.2,0.7967,1],[455.1,362.9,0.7977,1],[505.8,345.2,0.8082,1],[544.7,334.2,0.8161,1],[551.4,331.7,0.8176,1],[597.0,319.4,0.8268,1],[647.7,307.2,0.8369,1],[657.9,305.5,0.8389,1],[686.6,298.7,0.8446,1],[706.9,295.4,0.8486,1],[740.6,288.6,0.8552,1],[755.9,286.5,0.8581,1],[767.7,283.9,0.8605,1],[786.3,281.4,0.864,1],[804.9,278.0,0.8677,1],[818.4,276.8,0.8702,1],[840.3,273.8,0.8745,1],[843.7,272.5,0.8752,1],[482.1,312.2,0.88,0],[482.1,312.2,0.88,1],[515.9,300.8,0.887,1],[521.0,299.6,0.888,1],[527.8,297.0,0.8894,1],[539.6,294.1,0.8918,1],[544.7,292.0,0.8929,1],[896.4,209.7,0.8929,1],[922.0,184.1,0.9196,1],[947.6,209.7,0.9464,1],[922.0,235.2,0.9732,1],[896.4,209.7,1.0,1]];                 // [x, y, t, drawing] in logo viewBox units, t ∈ 0..1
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
