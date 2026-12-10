#!/usr/bin/env python3
"""Builds four creative concepts of the homepage (hero-demo-14..17) from hero-demo-13/index.html.
Each concept is one index.html; every other file is loaded from /hero-demo-13/.
Edit hero-demo-13 or this script and re-run from the repo root:  python3 tools/make_themes.py"""
import os
SRC = 'hero-demo-13/index.html'
XOR = "-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)"
BASE = """/* ---- buttons: shared skeleton; each concept dresses them below ---- */
.btn{position:relative;isolation:isolate;display:inline-flex;align-items:center;justify-content:center;gap:.65rem;height:3.4rem;padding:0 1.6rem;border:0;border-radius:999px;font-weight:600;font-size:.98rem;line-height:1;cursor:pointer;text-decoration:none;white-space:nowrap;-webkit-tap-highlight-color:transparent;transition:transform .35s cubic-bezier(.2,.8,.2,1),box-shadow .35s,background .35s,color .35s}
.btn:active{transform:scale(.97)!important}.btn:focus-visible{outline:2px solid currentColor;outline-offset:3px}
.btn--fill{background:var(--ink);color:#fff}.btn--line{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 1.5px var(--ink)}
.last .btn--fill{background:#fff;color:#17161b}.last .btn--line{background:transparent;color:#fff;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.6)}
.bar .btn{height:2.8rem;padding:0 1rem;font-size:.9rem}.chap .buy .btn{flex:1}
body[data-dia="black"] .knitlogo .dia{visibility:hidden}
@media (max-width:820px){.btn{height:3.3rem;padding:0 1.2rem}.bar{gap:.45rem;padding-left:.95rem}.bar .btn{padding:0 .8rem;font-size:.88rem}.bar__t span{font-size:.88rem}}
@media (prefers-reduced-motion:reduce){.btn,.btn::before,.btn::after,.bub,.last__word{transition:none!important;animation:none!important}}
"""
PEARL = """/* ==== concept: PEARL. The soap-bubble sheen from the magnifier becomes the whole look: glass, pearl light, floating bubbles ==== */
:root{--emerald:#5560d8;--pearl:linear-gradient(115deg,#b9d3ff,#f3c4e4 30%,#c6f1e0 60%,#d8cbff 85%,#b9d3ff);--pearl-deep:linear-gradient(100deg,#4468e6,#b24fae 45%,#17957f 85%)}
h1 em,.chap__h em,.h2 em,.stars{background:var(--pearl-deep);-webkit-background-clip:text;background-clip:text;color:transparent;padding-right:.06em}
.btn--fill{color:var(--ink);background:var(--pearl);background-size:230% 100%;transition:transform .35s,box-shadow .35s,background-position .9s;box-shadow:inset 0 0 0 1px rgba(255,255,255,.95),inset 0 11px 14px -9px #fff,inset 0 -9px 13px -9px rgba(90,80,160,.4),0 16px 28px -16px rgba(90,80,160,.8)}
.btn--fill::after{content:"";width:.48rem;height:.48rem;border-top:2px solid;border-right:2px solid;transform:rotate(45deg);transition:transform .3s}
.btn--line{color:var(--ink);background:rgba(255,255,255,.42);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:inset 7px 9px 13px -9px #fff,inset -6px -9px 13px -10px rgba(90,80,160,.45),0 14px 24px -16px rgba(90,80,160,.6)}
.btn--line::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1.6px;background:var(--pearl);XOR;pointer-events:none}
.btn--line.is-done{background:var(--pearl)}
@media (hover:hover){.btn:hover{transform:translateY(-3px)}.btn--fill:hover{background-position:100% 0}.btn--fill:hover::after{transform:translateX(3px) rotate(45deg)}.btn--line:hover{background:rgba(255,255,255,.75)}}
.last .btn--fill{background:var(--pearl);background-size:230% 100%;color:#17161b}.last .btn--line{background:rgba(255,255,255,.08);color:#fff;box-shadow:none}
.sec{position:relative;overflow:hidden;background:linear-gradient(180deg,var(--paper),#efeaf7)}
.sec--studio{background:radial-gradient(60% 80% at 85% 8%,#f7e8f4,transparent 62%),radial-gradient(55% 70% at 8% 92%,#e0f3ec,transparent 60%),var(--studio)}
.wrap{position:relative;z-index:1}
.bub{position:absolute;z-index:0;border-radius:50%;pointer-events:none;background:radial-gradient(closest-side,rgba(255,255,255,0) 88%,rgba(255,255,255,.4) 100%);box-shadow:inset 0 0 0 1px rgba(255,255,255,.85),inset 9px 11px 20px -13px #fff,inset -7px -11px 18px -13px rgba(90,80,160,.4),0 18px 30px -22px rgba(90,80,160,.55);animation:floaty var(--t,15s) ease-in-out infinite alternate}
.bub::after{content:"";position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 200deg,rgba(150,190,255,.6),rgba(255,170,220,.5) 70deg,rgba(255,255,255,.1) 130deg,rgba(150,235,215,.5) 200deg,rgba(190,170,255,.55) 280deg,rgba(150,190,255,.6) 360deg);-webkit-mask:radial-gradient(closest-side,transparent 92%,#000 99%);mask:radial-gradient(closest-side,transparent 92%,#000 99%)}
@keyframes floaty{from{transform:translate3d(0,0,0)}to{transform:translate3d(var(--dx,14px),var(--dy,-38px),0)}}
.fact,.card,.rev,.chip,.qty,.dsw{background:rgba(255,255,255,.5);border-color:rgba(255,255,255,.95);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);box-shadow:inset 0 1px 0 #fff,0 16px 30px -22px rgba(90,80,160,.6)}
.fact.is-on,.chip[aria-pressed="true"]{background:rgba(255,255,255,.9);border-color:#b7a8ee;box-shadow:0 0 0 1px #b7a8ee,0 18px 30px -20px rgba(90,80,160,.7)}
.spot.is-on,.fact.is-on b,.cartbtn b,.chip--pack i{background:var(--pearl-deep);color:#fff}
.trust{background:rgba(255,255,255,.55)}.bar{background:rgba(255,255,255,.62)}
.price em{color:#4b4fc0;background:rgba(85,96,216,.1)}
.last,.foot{background:#14131b}.last__word{background:var(--pearl);background-size:220% 100%;animation:sheen 5s ease-in-out infinite alternate}
@keyframes sheen{to{background-position:100% 0}}
"""
PEARL_JS = """(function(){var k=0;document.querySelectorAll('.rest .sec').forEach(function(s,i){if(s.classList.contains('last'))return;[[8,12,7.5],[86,70,11],[70,6,4.5]].forEach(function(b,j){if((i+j)%3===2)return;var e=document.createElement('i');e.className='bub';e.setAttribute('aria-hidden','true');var d=b[2]*(0.8+((i*7+j*3)%5)/8);e.style.cssText='left:'+(b[0]+((i*13)%9)-4)+'%;top:'+(b[1]+((i*5)%11)-5)+'%;width:'+d+'rem;height:'+d+'rem;--t:'+(12+((i+j)*3)%9)+'s;--dx:'+(((i+j)%2)?18:-16)+'px;--dy:'+(-(26+((i*j+k++)%4)*9))+'px';s.insertBefore(e,s.firstChild)})})})();"""
THREAD = """/* ==== concept: THREAD. Everything is stitched, and the whole page takes the colour of the diamond you pick ==== */
.btn{border-radius:.95rem}
.btn::before{content:"";position:absolute;inset:4.5px;border-radius:.6rem;border:1.5px dashed currentColor;opacity:.8;pointer-events:none;transition:inset .35s cubic-bezier(.2,.8,.2,1),opacity .3s}
.btn--fill{background:var(--emerald);color:#fff;box-shadow:0 14px 24px -16px color-mix(in srgb,var(--emerald) 75%,#000)}
.btn--fill::after{content:"";width:1.5rem;height:1.5px;background:currentColor;box-shadow:.55rem 0 0 -0px transparent;transition:width .35s}
.btn--line{background:var(--paper);color:var(--emerald);box-shadow:inset 0 0 0 1.5px var(--emerald)}
.btn--line.is-done{background:var(--emerald);color:#fff}
@media (hover:hover){.btn:hover{transform:translateY(-2px)}.btn:hover::before{inset:7px;opacity:1}.btn--fill:hover::after{width:2.3rem}}
.last .btn--fill{background:#fff;color:var(--emerald)}.last .btn--line{background:transparent;color:#fff;box-shadow:inset 0 0 0 1.5px #fff}
h1 em,.chap__h em,.h2 em,.stars,.card svg,.faq summary::after,.opt legend button{transition:color .6s}
.h2 em{position:relative;display:inline-block}
.h2 em::after{content:"";position:absolute;left:.02em;right:.02em;bottom:-.1em;height:.085em;border-radius:2px;background:repeating-linear-gradient(90deg,currentColor 0 .34em,transparent .34em .52em);clip-path:inset(0 100% 0 0);transition:clip-path 1.2s .3s cubic-bezier(.2,.7,.2,1)}
.h2.in em::after{clip-path:inset(0 0 0 0)}
.sec--studio{background:linear-gradient(rgba(224,220,232,.9),rgba(224,220,232,.9)),url(/hero-demo-13/knit-blank.webp) center/380px}
.trust{border-top:2px dashed color-mix(in srgb,var(--emerald) 55%,transparent);border-bottom:2px dashed color-mix(in srgb,var(--emerald) 55%,transparent);transition:border-color .6s}
.fact,.card,.rev,.shop__main{outline:1.5px dashed color-mix(in srgb,var(--emerald) 42%,transparent);outline-offset:-7px;transition:outline-color .6s,border-color .3s,background .3s}
.fact.is-on{outline-color:var(--emerald)}
.chip[aria-pressed="true"]{border-color:var(--emerald);box-shadow:0 0 0 1px var(--emerald)}
.price em{color:var(--emerald);background:color-mix(in srgb,var(--emerald) 11%,transparent)}
.last,.foot{background:color-mix(in srgb,var(--emerald) 88%,#000);transition:background .6s}
.last__word{-webkit-mask:url(/assets/logo.svg) center/contain no-repeat;mask:url(/assets/logo.svg) center/contain no-repeat}
.btn--fill,.btn--line,.spot,.fact b,.cartbtn b,.chip--pack i,.assure li::before,.bars i::before{transition:background .6s,color .6s,box-shadow .6s,transform .35s}
"""
THREAD_JS = """(function(){var r=document.documentElement;function acc(){var b=document.querySelector('.sw[aria-pressed="true"]');var c=b&&b.style.getPropertyValue('--c').trim();if(c)r.style.setProperty('--emerald',c)}acc();document.querySelectorAll('.sw').forEach(function(b){b.addEventListener('click',function(){setTimeout(acc,0)})})})();"""
LIGHTS = """/* ==== concept: LIGHTS OFF. After the animations the lights go down, and the platinum light that wrote the logo does the talking ==== */
@property --ang{syntax:'<angle>';inherits:false;initial-value:0deg}
@keyframes spin{to{--ang:360deg}}@keyframes sweep{from{background-position:120% 0}to{background-position:-120% 0}}
.rest,.bar,.toast,dialog.guide{--paper:#0f0f14;--studio:#15151c;--ink:#f4f3f8;--muted:#a7a4b4;--line:rgba(255,255,255,.14);--emerald:#dfe3ec;color:var(--ink)}
.rest{background:var(--paper)}.rest::before{content:"";display:block;height:8rem;background:linear-gradient(#e0dce8,#0f0f14)}
.btn--fill{background:#17161b;color:#fff;box-shadow:0 14px 26px -16px rgba(23,22,27,.9)}
.btn--fill::before{content:"";position:absolute;inset:-2px;border-radius:inherit;padding:2px;background:conic-gradient(from var(--ang),transparent 0 285deg,#aebcff 330deg,#fff 356deg,transparent 360deg);XOR;animation:spin 2.8s linear infinite;pointer-events:none}
.btn--fill::after{content:"";width:.48rem;height:.48rem;border-top:2px solid;border-right:2px solid;transform:rotate(45deg);transition:transform .3s}
.btn--line{background:rgba(255,255,255,.6);color:var(--ink);box-shadow:inset 0 0 0 1px var(--line);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
.rest .btn--fill,.bar .btn--fill,dialog.guide .btn--fill{background:#fff;color:#17161b;box-shadow:0 0 0 1px #fff,0 0 28px rgba(200,210,255,.55)}
.rest .btn--fill::before,.bar .btn--fill::before{inset:-5px;padding:4px;filter:blur(3px)}
.rest .btn--line,.bar .btn--line{background:rgba(255,255,255,.06);color:#fff;box-shadow:inset 0 0 0 1px rgba(255,255,255,.38)}
.btn--line.is-done{background:#fff!important;color:#17161b!important}
@media (hover:hover){.btn:hover{transform:translateY(-2px)}.btn--fill:hover::after{transform:translateX(3px) rotate(45deg)}.rest .btn--fill:hover{box-shadow:0 0 0 1px #fff,0 0 44px rgba(200,210,255,.85)}.rest .btn--line:hover,.bar .btn--line:hover{background:rgba(255,255,255,.14);box-shadow:inset 0 0 0 1px #fff,0 0 22px rgba(200,210,255,.35)}}
.h2 em{color:transparent;background:linear-gradient(90deg,#fff 0 42%,#9fb2ff 50%,#fff 58% 100%);background-size:250% 100%;-webkit-background-clip:text;background-clip:text;filter:drop-shadow(0 0 14px rgba(190,205,255,.55));animation:sweep 5s linear infinite;padding-right:.06em}
.build__fig,.shop__main{border-radius:1.4rem;overflow:hidden;background:#e0dce8;box-shadow:0 0 0 1px rgba(255,255,255,.14),0 0 70px -12px rgba(200,210,255,.45)}
.spot{background:#fff;color:#17161b}.spot.is-on{background:#17161b;color:#fff;box-shadow:0 0 0 2px #fff,0 0 20px #fff}.spot.is-on::after{border-color:#17161b}
.fact{background:transparent}.fact b{background:rgba(255,255,255,.1)}.fact.is-on{background:rgba(255,255,255,.07);border-color:#fff;box-shadow:0 0 26px -8px rgba(200,210,255,.7)}.fact.is-on b{background:#fff;color:#17161b}
.chip,.qty{background:rgba(255,255,255,.04)}.dsw{background:rgba(255,255,255,.88)}.qty button{color:#fff}.chip--sock i{border-color:rgba(255,255,255,.55)}.news button{color:#17161b}
.chip[aria-pressed="true"]{background:rgba(255,255,255,.1);border-color:#fff;box-shadow:0 0 0 1px #fff,0 0 20px rgba(200,210,255,.35)}.dsw[aria-pressed="true"]{background:#fff;border-color:#fff;box-shadow:0 0 0 2px #0f0f14,0 0 0 3.5px #fff,0 0 20px rgba(200,210,255,.6)}#dias.on-black .dsw[aria-pressed="true"]{box-shadow:0 0 0 2px #0f0f14,0 0 0 3.5px #fff}
.thumbs button{background:#fff}.thumbs button[aria-pressed="true"]{border-color:#fff;box-shadow:0 0 16px rgba(200,210,255,.6)}
.rev,.card{background:rgba(255,255,255,.05)}.pays span{background:rgba(255,255,255,.07)}
.price em,.chip--pack i{background:#fff;color:#17161b}.price em{box-shadow:0 0 16px rgba(200,210,255,.5)}
.bar{background:rgba(20,20,27,.86);border-color:rgba(255,255,255,.18)}.toast{background:#fff;color:#17161b}
.last,.foot{background:#07070a}
.last__word{background:linear-gradient(90deg,#fff 0 42%,#9fb2ff 50%,#fff 58% 100%);background-size:250% 100%;animation:sweep 4s linear infinite;filter:drop-shadow(0 0 16px rgba(190,205,255,.6))}
"""
INK = """/* ==== concept: INK. Written means written: pen strokes, hand-drawn boxes and notes in the margin, in black ink ==== */
:root{--emerald:#17161b;--hd:255px 18px 225px 18px/18px 225px 18px 255px;--hd2:1.7rem 1rem 1.9rem .9rem/1rem 1.8rem .9rem 1.7rem}
.btn{border-radius:var(--hd)}
.btn--fill{background:var(--ink);color:#fff;box-shadow:3px 4px 0 rgba(23,22,27,.22)}
.btn--fill::after{content:"\\2192";font-family:"Caveat",cursive;font-size:1.7rem;line-height:.6;margin-top:-.1rem;transition:transform .3s}
.btn--line{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 1.8px var(--ink)}
.btn--line.is-done{background:var(--ink);color:#fff}
@media (hover:hover){.btn--fill:hover{transform:translate(-2px,-3px);box-shadow:6px 8px 0 rgba(23,22,27,.22)}.btn--fill:hover::after{transform:translateX(5px)}
 .btn--line:hover{transform:translate(-1px,-2px);background:repeating-linear-gradient(-58deg,transparent 0 5px,rgba(23,22,27,.16) 5px 6.4px);box-shadow:inset 0 0 0 1.8px var(--ink),3px 4px 0 rgba(23,22,27,.22)}}
.last .btn--fill{background:#fff;color:#17161b;box-shadow:3px 4px 0 rgba(255,255,255,.3)}.last .btn--line{color:#fff;box-shadow:inset 0 0 0 1.8px #fff}
.kick{font-family:"Caveat",cursive;font-size:1.65rem;font-weight:600;letter-spacing:0;text-transform:none;color:var(--ink);display:inline-block;transform:rotate(-2.5deg);margin-bottom:.5rem}
.h2 em{position:relative;display:inline-block;color:var(--ink)}
.h2 em::after{content:"";position:absolute;left:-.04em;right:-.08em;bottom:-.2em;height:.3em;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 24' preserveAspectRatio='none'%3E%3Cpath d='M3 15 C 50 4 110 20 170 9 S 262 5 297 12 M 286 6 C 230 16 150 19 96 21' fill='none' stroke='%2317161b' stroke-width='2.6' stroke-linecap='round'/%3E%3C/svg%3E") center/100% 100% no-repeat;clip-path:inset(0 100% 0 0);transition:clip-path 1s .3s cubic-bezier(.3,.7,.2,1)}
.h2.in em::after{clip-path:inset(0 0 0 0)}
.last .h2 em::after{display:none}
.fact,.card,.rev,.chip,.qty{border:1.7px solid var(--ink);border-radius:var(--hd2);background:#fff}
.fact b{background:transparent;box-shadow:inset 0 0 0 1.6px var(--ink);font-family:"Caveat",cursive;font-size:1.25rem}
.fact.is-on,.chip[aria-pressed="true"]{box-shadow:4px 5px 0 var(--ink);border-color:var(--ink)}.fact.is-on b{background:var(--ink)}
.shop__main,.thumbs button{border-radius:var(--hd2)}.shop__main{box-shadow:0 0 0 1.7px var(--ink)}
.chip--pack i{font-family:"Caveat",cursive;font-size:1.15rem;font-weight:600;background:none;color:var(--ink);top:-1.45rem;right:.2rem;transform:rotate(-5deg);padding:0}
.price em{font-family:"Caveat",cursive;font-size:1.45rem;background:none;color:var(--ink);padding:0;transform:rotate(-3deg);display:inline-block;border-bottom:2px solid var(--ink)}
.pill{border:1.5px solid var(--ink);border-radius:var(--hd);color:var(--ink)}
.trust{border-top:1.7px solid var(--ink);border-bottom:1.7px solid var(--ink)}.trust div{border-color:var(--ink)!important}
.demo-note{border-radius:var(--hd)}
.last .sub{font-family:"Caveat",cursive;font-size:1.7rem;color:#fff}
.bar{border:1.7px solid var(--ink);border-radius:var(--hd);box-shadow:4px 5px 0 rgba(23,22,27,.25)}
"""
THEMES = [
    ('hero-demo-14', 'Pearl', PEARL, PEARL_JS, ''),
    ('hero-demo-15', 'Thread', THREAD, THREAD_JS, ''),
    ('hero-demo-16', 'Lights off', LIGHTS, '', ''),
    ('hero-demo-17', 'Ink', INK, '', '<link href="https://fonts.googleapis.com/css2?family=Caveat:wght@500;600&display=swap" rel="stylesheet">\n'),
]
def sub1(h, a, b):
    assert h.count(a) == 1, (h.count(a), a[:70]); return h.replace(a, b)
base = open(SRC).read()
for folder, label, css, js, head in THEMES:
    h = base
    i = h.index('.btn{display:inline-flex;'); j = h.index('.buy{display:flex;'); h = h[:i] + h[j:]            # old button rules out
    for old in ('.last .btn--line{background:transparent;color:#fff;border-color:rgba(255,255,255,.5)}.last .btn--line:hover{background:rgba(255,255,255,.1)}', '.bar .btn{padding:.75rem .95rem;font-size:.9rem}', '.bar .btn{padding:.8rem 1.15rem;font-size:.95rem}', '.chap .buy .btn{flex:1;padding:.85rem 1rem}', '.cta:hover{background:#07533a;transform:translateY(-1px)}'):
        h = sub1(h, old, '')
    h = sub1(h, '</style>\n<div class="topbar">', BASE + css.replace('XOR', XOR) + '</style>\n<div class="topbar">')      # last in the sheet, so it wins
    if head: h = h.replace('<style>', head + '<style>', 1)
    # Add to cart confirms on the button itself; the lens diamond stays black when the black diamond is chosen
    h = sub1(h, "if(b.dataset.buy==='add'){", "if(b.dataset.buy==='add'){ if(!b.classList.contains('is-done')){var lab=b.textContent; b.classList.add('is-done'); b.textContent='Added'; setTimeout(function(){b.classList.remove('is-done'); b.textContent=lab},1500)}")
    h = sub1(h, "  var HERO={emerald:", "  function mark(){var p=document.querySelector('.sw[aria-pressed=\"true\"]'); document.body.dataset.dia=p?p.dataset.k:''} mark(); $$('.sw').forEach(function(b){b.addEventListener('click',function(){setTimeout(mark,0)})});\n  var HERO={emerald:")
    if js: h = sub1(h, '<div class="toast" id="toast"', '<script>' + js + '</script>\n<div class="toast" id="toast"')
    h = sub1(h, '<title>Written — Your faith is WRITTEN</title>', '<title>Written — Your faith is WRITTEN (%s)</title>' % label)
    os.makedirs(folder, exist_ok=True); open(folder + '/index.html', 'w').write(h)
    f = folder + '/sock-final.webp'
    if os.path.exists(f): os.remove(f)
    print(folder, label, len(h))
