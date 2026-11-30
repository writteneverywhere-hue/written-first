/* =========================================================
   Written — 3D blue diamond (raw WebGL, no libraries)
   Draws the brand diamond as a faceted, glossy gem that spins,
   follows the cursor and reacts to scroll. Pauses off-screen.
   ========================================================= */
(function () {
  "use strict";
  const canvas = document.getElementById("diamondGL");
  if (!canvas) return;
  const gl = canvas.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) { canvas.remove(); return; }
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- geometry: square bipyramid (octahedron) with flat normals ----------
  // Slightly taller than wide, with a "table" bevel ring for extra facets.
  function buildGem() {
    const pos = [], nor = [];
    const top = [0, 1.25, 0], bot = [0, -1.25, 0];
    const ring = [], inner = [];
    const N = 4, r = 1.0, ir = 0.62, ih = 0.32;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 + Math.PI / 4;
      ring.push([Math.cos(a) * r, 0, Math.sin(a) * r]);
      inner.push([Math.cos(a) * ir, ih, Math.sin(a) * ir]);
    }
    const tri = (a, b, c) => {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const l = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map(x => x / l);
      // make normals face outward
      const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3, cz = (a[2] + b[2] + c[2]) / 3;
      if (n[0] * cx + n[1] * cy + n[2] * cz < 0) n = n.map(x => -x);
      for (const p of [a, b, c]) { pos.push(...p); nor.push(...n); }
    };
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      // crown: ring -> inner ring (bevel), inner ring -> top
      tri(ring[i], ring[j], inner[j]);
      tri(ring[i], inner[j], inner[i]);
      tri(inner[i], inner[j], top);
      // pavilion
      tri(ring[i], ring[j], bot);
    }
    return { pos: new Float32Array(pos), nor: new Float32Array(nor), count: pos.length / 3 };
  }
  const gem = buildGem();

  const vs = `
    attribute vec3 aPos; attribute vec3 aNor;
    uniform mat4 uProj; uniform mat4 uModel;
    varying vec3 vN; varying vec3 vP;
    void main(){
      vec4 wp = uModel * vec4(aPos,1.0);
      vP = wp.xyz;
      vN = mat3(uModel) * aNor;
      gl_Position = uProj * wp;
    }`;
  const fs = `
    precision mediump float;
    varying vec3 vN; varying vec3 vP;
    uniform float uTime;
    void main(){
      vec3 N = normalize(vN);
      vec3 V = normalize(-vP);
      vec3 base = vec3(0.122,0.247,0.82);      // #1f3fd1
      vec3 deep = vec3(0.04,0.08,0.38);
      vec3 L1 = normalize(vec3(0.6,0.9,0.7));  // key
      vec3 L2 = normalize(vec3(-0.8,0.2,0.4)); // fill
      float d = max(dot(N,L1),0.0)*0.75 + max(dot(N,L2),0.0)*0.35;
      vec3 col = mix(deep, base, clamp(d+0.15,0.0,1.0));
      // studio softbox reflection
      vec3 R = reflect(-V, N);
      float box = smoothstep(0.55,0.75,R.y) * smoothstep(0.9,0.2,abs(R.x+0.2));
      float streak = smoothstep(0.92,1.0, sin(R.x*6.0 + uTime*0.6)*0.5+0.5) * 0.35;
      col += vec3(0.75,0.82,1.0) * (box*0.9 + streak);
      // specular
      vec3 H = normalize(L1+V);
      col += vec3(1.0) * pow(max(dot(N,H),0.0), 60.0) * 0.9;
      // fresnel rim
      float fr = pow(1.0 - max(dot(N,V),0.0), 3.0);
      col += vec3(0.55,0.65,1.0) * fr * 0.6;
      gl_FragColor = vec4(col, 1.0);
    }`;
  function sh(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
    return s;
  }
  const prog = gl.createProgram();
  const v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);
  if (!v || !f) { canvas.remove(); return; }
  gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); return; }
  gl.useProgram(prog);

  function buf(data, loc) {
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, loc); gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 0, 0);
  }
  buf(gem.pos, "aPos"); buf(gem.nor, "aNor");
  const uProj = gl.getUniformLocation(prog, "uProj");
  const uModel = gl.getUniformLocation(prog, "uModel");
  const uTime = gl.getUniformLocation(prog, "uTime");
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);

  // ---------- tiny matrix helpers (column-major) ----------
  function persp(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
  }
  function mul(a, b) {
    const o = new Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s;
    }
    return o;
  }
  const rotX = t => [1, 0, 0, 0, 0, Math.cos(t), Math.sin(t), 0, 0, -Math.sin(t), Math.cos(t), 0, 0, 0, 0, 1];
  const rotY = t => [Math.cos(t), 0, -Math.sin(t), 0, 0, 1, 0, 0, Math.sin(t), 0, Math.cos(t), 0, 0, 0, 0, 1];
  const rotZ = t => [Math.cos(t), Math.sin(t), 0, 0, -Math.sin(t), Math.cos(t), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const trans = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  const scale = s => [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1];

  // ---------- sizing ----------
  let W = 0, H = 0, aspect = 1;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width * dpr)); H = Math.max(1, Math.round(r.height * dpr));
    canvas.width = W; canvas.height = H; aspect = W / H;
    gl.viewport(0, 0, W, H);
    gl.uniformMatrix4fv(uProj, false, new Float32Array(persp(0.6, aspect, 0.1, 100)));
  }
  window.addEventListener("resize", resize);
  resize();

  // ---------- interaction ----------
  let mx = 0, my = 0, tx = 0, ty = 0, scrollY = 0, spinBoost = 0, lastScroll = window.scrollY;
  window.addEventListener("pointermove", e => {
    tx = (e.clientX / window.innerWidth) * 2 - 1;
    ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });
  window.addEventListener("scroll", () => {
    const y = window.scrollY; spinBoost += Math.min(Math.abs(y - lastScroll) * 0.002, 0.25); lastScroll = y;
  }, { passive: true });

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop(); }, { threshold: 0 }).observe(canvas);

  let angle = 0.6, t0 = performance.now(), raf = 0;
  function frame(now) {
    raf = 0;
    const t = (now - t0) / 1000;
    mx += (tx - mx) * 0.06; my += (ty - my) * 0.06;
    spinBoost *= 0.94;
    angle += (reduce ? 0 : 0.006) + spinBoost * 0.08;
    scrollY = window.scrollY / Math.max(window.innerHeight, 1);

    // place the gem: right of centre on desktop, upper-right on mobile
    const mobile = window.innerWidth < 760;
    const wz = -7.5;
    const halfH = Math.tan(0.3) * -wz, halfW = halfH * aspect;
    // desktop: just right of centre, low, overlapping the boxer's corner (in front of it)
    // mobile: lower-left, in front of the product stack
    const gx = mobile ? -halfW * 0.42 : halfW * 0.12;
    const gy = (mobile ? -halfH * 0.42 : -halfH * 0.34) + scrollY * 2.2 + Math.sin(t * 1.1) * 0.08;
    const s = mobile ? Math.min(halfW * 0.24, 0.9) : Math.min(halfH * 0.26, halfW * 0.16);

    let m = trans(gx, gy, wz);
    m = mul(m, rotZ(0.12 + mx * 0.08));
    m = mul(m, rotX(0.18 + my * 0.35));
    m = mul(m, rotY(angle + mx * 0.6));
    m = mul(m, scale(s));

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(uModel, false, new Float32Array(m));
    gl.uniform1f(uTime, t);
    gl.drawArrays(gl.TRIANGLES, 0, gem.count);
    if (visible) loop();
  }
  function loop() { if (!raf) raf = requestAnimationFrame(frame); }
  loop();
})();
