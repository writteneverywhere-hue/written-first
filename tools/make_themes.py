#!/usr/bin/env python3
"""Builds the four colour concepts (hero-demo-14..17) from hero-demo-13/index.html.
Each concept is one index.html plus a recoloured sock photo; every other file is loaded from /hero-demo-13/.
Run from the repo root:  python3 tools/make_themes.py"""
import re, os, cv2, numpy as np
SRC = 'hero-demo-13/index.html'
THEMES = [  # folder, hero swatch key, product-photo key, label, accent
    ('hero-demo-14', 'emerald', 'emerald',    'Emerald',     '#0b6b47'),
    ('hero-demo-15', 'red',     'red',        'Red',         '#b5162f'),
    ('hero-demo-16', 'blue',    'royal-blue', 'Royal blue',  '#2342d4'),
    ('hero-demo-17', 'black',   'black',      'Matte black', '#17171a'),
]
ARROW = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='{c}' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12h14M13 6l6 6-6 6'/%3E%3C/svg%3E\")"
BUTTONS = """/* ---- the two buy buttons ----
   Buy now: a solid pill in the theme colour carrying a white disc with an arrow; a sheen crosses it and the arrow tips up on hover.
   Add to cart: a frosted glass pill led by the brand diamond, which spins on hover; it turns solid for a moment when pressed. */
.btn{position:relative;isolation:isolate;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:.75rem;height:3.5rem;padding:0 1.7rem;border-radius:999px;border:0;font-weight:600;font-size:.98rem;letter-spacing:.01em;line-height:1;cursor:pointer;text-decoration:none;white-space:nowrap;-webkit-tap-highlight-color:transparent;transition:transform .4s cubic-bezier(.2,.8,.2,1),box-shadow .4s,background .35s,color .35s}
.btn:active{transform:scale(.97)!important}
.btn:focus-visible{outline:2px solid var(--ink);outline-offset:3px}
.btn--fill{background:var(--emerald);color:#fff;padding:0 .47rem 0 1.7rem;box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 16px 28px -16px color-mix(in srgb,var(--emerald) 75%,#000)}
.btn--fill::before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(105deg,transparent 32%,rgba(255,255,255,.3) 50%,transparent 68%);transform:translateX(-130%);transition:transform .8s cubic-bezier(.2,.8,.2,1)}
.btn--fill::after{content:"";flex:none;width:2.56rem;height:2.56rem;border-radius:50%;background:#fff ARROW_INK center/1.05rem no-repeat;transition:transform .45s cubic-bezier(.2,.8,.2,1)}
.btn--line{background:rgba(255,255,255,.62);color:var(--ink);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:inset 0 0 0 1px var(--line),inset 0 1px 0 #fff,0 12px 22px -18px rgba(40,30,70,.6)}
.btn--line::before{content:"";flex:none;width:.62rem;height:.62rem;background:var(--emerald);transform:rotate(45deg) skew(-6deg,-6deg);transition:transform .6s cubic-bezier(.2,.8,.2,1),background .35s}
.btn--line.is-done{background:var(--emerald);color:#fff;box-shadow:0 14px 26px -16px color-mix(in srgb,var(--emerald) 75%,#000)}.btn--line.is-done::before{background:#fff;transform:rotate(225deg) skew(-6deg,-6deg)}
@media (hover:hover){
 .btn--fill:hover{transform:translateY(-2px);box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 22px 34px -16px color-mix(in srgb,var(--emerald) 75%,#000)}
 .btn--fill:hover::before{transform:translateX(130%)}.btn--fill:hover::after{transform:rotate(-45deg)}
 .btn--line:hover{transform:translateY(-2px);background:#fff;box-shadow:inset 0 0 0 1px var(--ink),0 18px 28px -18px rgba(40,30,70,.6)}
 .btn--line:hover::before{transform:rotate(225deg) skew(-6deg,-6deg) scale(1.2)}
}
@media (prefers-reduced-motion:reduce){.btn,.btn::before,.btn::after{transition:none}}
"""
THEME_CSS = """/* ---- theme colour: the trust strip and the closing block take the colour of the diamond ---- */
.eyebrow i{background:var(--dia,var(--emerald))}.knitlogo{--lc:var(--emerald)}
.trust{background:var(--emerald);color:#fff;border-bottom:0}.trust div{border-color:rgba(255,255,255,.22)!important}.trust small{color:rgba(255,255,255,.78)}
.price em{color:var(--emerald);background:color-mix(in srgb,var(--emerald) 11%,transparent)}
.last,.foot{background:var(--deep)}
.last .btn--fill{background:#fff;color:var(--ink);box-shadow:0 18px 30px -18px rgba(0,0,0,.7)}
.last .btn--fill::after{background:var(--emerald) ARROW_WHITE center/1.05rem no-repeat;box-shadow:inset 0 0 0 1px rgba(255,255,255,.25)}
.last .btn--line{background:rgba(255,255,255,.1);color:#fff;box-shadow:inset 0 0 0 1px rgba(255,255,255,.42)}.last .btn--line::before{background:#fff}
.last .btn--line.is-done{background:#fff;color:var(--ink)}.last .btn--line.is-done::before{background:var(--emerald)}
@media (hover:hover){.last .btn--line:hover{background:rgba(255,255,255,.2);box-shadow:inset 0 0 0 1px #fff}}
.bar .btn{height:2.9rem;padding:0 1.15rem;font-size:.92rem;gap:.55rem}.bar .btn--fill{padding:0 .38rem 0 1.15rem}.bar .btn--fill::after{width:2.14rem;height:2.14rem}
body[data-dia="black"] .knitlogo .dia{visibility:hidden}
@media (max-width:820px){.btn{height:3.3rem;padding:0 1.25rem;gap:.6rem}.btn--fill{padding:0 .42rem 0 1.25rem}.btn--fill::after{width:2.46rem;height:2.46rem}
 .bar{gap:.45rem;padding-left:.95rem}.bar .btn{height:2.8rem;padding:0 .8rem;font-size:.88rem;gap:.45rem}.bar .btn--fill{padding:0 .34rem 0 .85rem}.bar .btn--fill::after{width:2.05rem;height:2.05rem}.bar .btn--line::before{display:none}.bar__t span{font-size:.88rem}}
"""
def sub1(h, a, b):
    assert h.count(a) == 1, (h.count(a), a[:70]); return h.replace(a, b)
def recolour(dst, hexcol):
    """the sock photo has an emerald diamond stitched in: repaint it in the theme colour, keeping its shading"""
    a = cv2.imread('hero-demo-13/sock-final.webp').astype(np.float32)
    hsv = cv2.cvtColor(a.astype(np.uint8), cv2.COLOR_BGR2HSV)
    m = ((hsv[..., 0] > 55) & (hsv[..., 0] < 105) & (hsv[..., 1] > 45)).astype(np.float32)
    box = np.zeros_like(m); box[270:330, 585:650] = 1; m = cv2.GaussianBlur(cv2.dilate(m * box, np.ones((3, 3), np.uint8)), (0, 0), 0.8)[..., None]
    n = int(hexcol[1:], 16); tgt = np.array([n & 255, n >> 8 & 255, n >> 16 & 255], np.float32)
    v = hsv[..., 2:3].astype(np.float32); ref = max(1.0, float(v[m[..., 0] > .5].mean()))
    out = a * (1 - m) + np.clip(tgt * (0.55 + 0.45 * v / ref), 0, 255) * m
    cv2.imwrite(dst, out.astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])
base = open(SRC).read()
for folder, key, photo, label, accent in THEMES:
    h = base
    h = sub1(h, '--emerald:#0b6b47;', '--emerald:%s;--deep:color-mix(in srgb,%s 86%%,#000);' % (accent, accent))
    # buttons: swap the old rules for the new pair
    i = h.index('.btn{display:inline-flex;'); j = h.index('.buy{display:flex;'); h = h[:i] + BUTTONS.replace('ARROW_INK', ARROW.format(c='%2317161b')) + h[j:]
    for old in ('.last .btn--line{background:transparent;color:#fff;border-color:rgba(255,255,255,.5)}.last .btn--line:hover{background:rgba(255,255,255,.1)}', '.bar .btn{padding:.75rem .95rem;font-size:.9rem}', '.bar .btn{padding:.8rem 1.15rem;font-size:.95rem}', '.chap .buy .btn{flex:1;padding:.85rem 1rem}'):
        h = sub1(h, old, '.chap .buy .btn{flex:1}' if 'chap' in old else '')
    h = sub1(h, '.cta:hover{background:#07533a;transform:translateY(-1px)}', '')
    h = sub1(h, '</style>\n<div class="topbar">', THEME_CSS.replace('ARROW_WHITE', ARROW.format(c='%23ffffff')) + '</style>\n<div class="topbar">')   # last in the sheet, so it wins
    # the theme's diamond is the one selected when the page opens
    h = sub1(h, "var current='emerald';", "var current='%s';" % key)
    h = sub1(h, 'var diaA=THREADS.emerald.hex, diaB=THREADS.emerald.hex,', 'var diaA=THREADS[current].hex, diaB=THREADS[current].hex,')
    h = sub1(h, 'id="sw-emerald" data-k="emerald" data-name="Emerald" style="--c:#0b6b47" aria-pressed="true"', 'id="sw-emerald" data-k="emerald" data-name="Emerald" style="--c:#0b6b47" aria-pressed="false"')
    h, n = re.subn(r'(id="sw-%s"[^>]*aria-pressed=")false' % key, r'\1true', h); assert n == 1
    h = sub1(h, '<b id="dia-name">Emerald</b>', '<b id="dia-name">%s</b>' % label)
    h = sub1(h, "var st={sock:'white',k:'emerald',", "var st={sock:'white',k:'%s'," % photo)
    h = h.replace('/hero-demo-13/shop/single-white-emerald.webp', '/hero-demo-13/shop/single-white-%s.webp' % photo)
    h = sub1(h, '<b id="shopDia">Emerald</b>', '<b id="shopDia">%s</b>' % label)
    if key != 'emerald': h = h.replace('/hero-demo-13/sock-final.webp', '/%s/sock-final.webp' % folder)
    # Add to cart confirms on the button itself; the lens diamond stays black when the black diamond is chosen
    h = sub1(h, "if(b.dataset.buy==='add'){", "if(b.dataset.buy==='add'){ if(!b.classList.contains('is-done')){var lab=b.textContent; b.classList.add('is-done'); b.textContent='Added'; setTimeout(function(){b.classList.remove('is-done'); b.textContent=lab},1500)}")
    h = sub1(h, "  var HERO={emerald:", "  function mark(){var p=document.querySelector('.sw[aria-pressed=\"true\"]'); document.body.dataset.dia=p?p.dataset.k:''} mark(); $$('.sw').forEach(function(b){b.addEventListener('click',function(){setTimeout(mark,0)})});\n  var HERO={emerald:")
    h = sub1(h, '<title>Written — Your faith is WRITTEN</title>', '<title>Written — Your faith is WRITTEN (%s)</title>' % label)
    os.makedirs(folder, exist_ok=True); open(folder + '/index.html', 'w').write(h)
    if key != 'emerald': recolour(folder + '/sock-final.webp', accent)
    print(folder, label, len(h))
