#!/usr/bin/env python3
"""Builds four premium concepts of the homepage (hero-demo-14..17) from hero-demo-13/index.html.
Each concept is one index.html; every other file is loaded from /hero-demo-13/.
The premium pass also rewrites the selling copy: no thresholds, no "save", no badges, no instalments.
Edit hero-demo-13 or this script and re-run from the repo root:  python3 tools/make_themes.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import liquid_glass as LG
SRC = 'hero-demo-13/index.html'
XOR = "-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)"
CHEV = '.btn--fill::after{content:"";width:.46rem;height:.46rem;border-top:1.6px solid;border-right:1.6px solid;transform:rotate(45deg);transition:transform .35s}@media (hover:hover){.btn--fill:hover::after{transform:translateX(4px) rotate(45deg)}}'
BASE = """/* ---- premium pass: shared layout. Quiet, spacious, hairlines instead of boxes ---- */
.btn{position:relative;isolation:isolate;display:inline-flex;align-items:center;justify-content:center;gap:.7rem;height:3.3rem;padding:0 1.7rem;border:0;border-radius:999px;font-weight:500;font-size:.95rem;line-height:1;cursor:pointer;text-decoration:none;white-space:nowrap;-webkit-tap-highlight-color:transparent;transition:transform .4s cubic-bezier(.2,.8,.2,1),box-shadow .4s,background .4s,color .4s}
.btn:active{transform:scale(.98)!important}.btn:focus-visible{outline:1.5px solid currentColor;outline-offset:3px}
.btn--fill{background:var(--ink);color:var(--paper)}.btn--line{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink)}
.chap .buy .btn{flex:1}
body[data-dia="black"] .knitlogo .dia{visibility:hidden}
.rest{counter-reset:sec}
.tick{overflow:hidden;border-bottom:1px solid var(--line);padding:1.15rem 0;font-size:.7rem;letter-spacing:.26em;text-transform:uppercase;white-space:nowrap;color:var(--muted)}
.tick__in{display:inline-flex;animation:tick 46s linear infinite}.tick__in span{display:inline-flex;align-items:center}.tick__in span::after{content:"";width:.34rem;height:.34rem;margin:0 2.6rem;background:var(--emerald);transform:rotate(45deg)}
@keyframes tick{to{transform:translateX(-50%)}}@keyframes sheen{to{background-position:100% 0}}
.sec{padding-top:clamp(4.5rem,10vw,9rem);padding-bottom:clamp(4.5rem,10vw,9rem)}
.kick{counter-increment:sec;letter-spacing:.26em;font-size:.7rem;font-weight:500;margin-bottom:1.4rem}.kick::before{content:"N\\00B0 0" counter(sec) "\\2002\\2014\\2002"}
.h2{font-size:clamp(2.7rem,6.2vw,5.4rem);letter-spacing:-.02em;line-height:.98}
.sub{font-size:1.05rem}
.specs{gap:.5rem 1.6rem}.pill{border:0;padding:0;border-radius:0;letter-spacing:.16em;text-transform:uppercase;font-size:.68rem}
.fact{border:0;border-top:1px solid var(--line);border-radius:0;background:none;padding:1.25rem 0;gap:.15rem 1.2rem}.facts{gap:0}.facts li:last-child .fact{border-bottom:1px solid var(--line)}
.fact b{background:none;font-family:var(--display);font-weight:400;font-size:1.5rem;width:2.2rem;height:auto;color:var(--muted)}.fact strong{font-weight:500}
.fact.is-on{background:none}.fact.is-on b{background:none;color:var(--emerald)}.fact.is-on strong{color:var(--emerald)}
.spot{width:1.7rem;height:1.7rem;margin:-.85rem 0 0 -.85rem;font-size:.72rem;font-weight:500}
.shop__main,.thumbs button{border-radius:2px}.thumbs button[aria-pressed="true"]{border-color:var(--ink)}
.rate{font-size:.85rem;letter-spacing:.02em}.stars{font-size:.72rem;letter-spacing:.22em}
.price{margin-bottom:1.8rem}.price b{font-weight:400;font-family:var(--display);font-size:2.4rem}.price s,.price em,#freeNote,.chip--pack i,.score,.rev .stars{display:none!important}
.opt legend{font-size:.7rem;letter-spacing:.2em;text-transform:uppercase}.opt legend b{font-weight:500}.opt legend button{font-size:.7rem;letter-spacing:.14em;text-transform:uppercase;color:var(--ink)}
.chip{border-radius:2px;border-width:1px;background:none;font-weight:400;padding:.75rem 1.1rem}.chip[aria-pressed="true"]{background:none;border-color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink)}
.chip--sock{border-radius:999px}.qty{border-radius:2px;border-width:1px;background:none}
.assure{font-size:.85rem}.pays{gap:.3rem 1.1rem;margin-top:1.4rem}.pays span{border:0;background:none;padding:0;font-size:.66rem;letter-spacing:.16em;text-transform:uppercase;font-weight:500}
.revs{grid-template-columns:minmax(0,1fr)}.revgrid{gap:2.5rem}
.rev{background:none;border:0;border-top:1px solid var(--ink);border-radius:0;padding:1.5rem 0 0;gap:1rem}.rev h3{font-family:var(--display);font-weight:400;font-style:italic;font-size:1.9rem;line-height:1.08}
.cards{gap:2.5rem}.card{background:none;border:0;border-top:1px solid var(--ink);border-radius:0;padding:1.4rem 0 0}.card svg{width:1.3rem;height:1.3rem;color:var(--ink)}.card h3{font-size:1.5rem}
.ship{margin-top:3.5rem;font-size:.92rem}.ship th{font-size:.66rem;letter-spacing:.2em;font-weight:500}
.faq summary{font-size:1.05rem;font-weight:400;padding:1.35rem 0}.faq summary::after{font-weight:300}
.last{padding-top:clamp(5rem,11vw,9.5rem);padding-bottom:clamp(4rem,8vw,7rem)}.last .h2{font-size:clamp(2.6rem,6.4vw,5.4rem);margin-bottom:1.2rem}.last .sub{margin-bottom:2.4rem;letter-spacing:.02em}
.foot h4{font-size:.66rem;letter-spacing:.22em;font-weight:500}.news button{font-weight:500}
.bar{box-shadow:0 20px 44px -24px rgba(0,0,0,.55);width:min(calc(100% - 1.4rem),38rem)}.bar__t b{font-weight:500}.bar .btn{height:2.7rem;padding:0 1.05rem;font-size:.85rem}
.cartbtn b{background:var(--ink);color:var(--paper)}
@media (max-width:820px){.btn{height:3.2rem;padding:0 1.2rem}.bar{gap:.45rem;padding-left:.95rem}.bar .btn{padding:0 .8rem;font-size:.84rem}.bar__t span{font-size:.86rem}.revgrid{gap:1.8rem}.cards{gap:1.8rem 1.2rem}.rev h3{font-size:1.6rem}}
@media (prefers-reduced-motion:reduce){.btn,.btn::before,.btn::after,.tick__in,.h2 em,.last__word{transition:none!important;animation:none!important}}
"""
DARK_FIX = ".dsw{background:rgba(255,255,255,.9)}.dsw[aria-pressed=\"true\"]{background:#fff;border-color:#fff;box-shadow:0 0 0 2px var(--paper),0 0 0 3px var(--ink)}#dias.on-black .dsw[aria-pressed=\"true\"]{box-shadow:0 0 0 2px var(--paper),0 0 0 3px var(--ink)}.chip--sock i{border-color:rgba(255,255,255,.5)}.qty button{color:var(--ink)}.news button{color:#111}.thumbs button{background:#fff}.toast{background:var(--ink);color:var(--paper)}"
ATELIER = """/* ==== ATELIER: bone paper, espresso ink, a single deep oxblood. Square buttons in small capitals ==== */
:root{--emerald:#5b1a24}
.rest,.bar,dialog.guide,.toast{--paper:#f2ede4;--studio:#e9e2d6;--ink:#1d1a17;--muted:#6f675d;--line:rgba(29,26,23,.17);--emerald:#5b1a24;color:var(--ink)}
.rest{background:var(--paper)}.rest::before{content:"";display:block;height:7rem;background:linear-gradient(#e0dce8,#f2ede4)}
.btn{border-radius:0;overflow:hidden;font-size:.7rem;letter-spacing:.22em;text-transform:uppercase;font-weight:600;padding:0 1.9rem}
.btn::before{content:"";position:absolute;inset:0;z-index:-1;transform:translateY(101%);transition:transform .5s cubic-bezier(.2,.8,.2,1)}
.btn--fill{background:#1d1a17;color:#f2ede4}.btn--fill::before{background:#5b1a24}
.btn--fill::after{content:"";width:1.3rem;height:1px;background:currentColor;transition:width .4s}
.btn--line{color:#1d1a17;box-shadow:inset 0 0 0 1px #1d1a17}.btn--line::before{background:#1d1a17}
.btn--line.is-done{background:#5b1a24;color:#f2ede4;box-shadow:none}
@media (hover:hover){.btn:hover::before{transform:none}.btn--line:hover{color:#f2ede4}.btn--fill:hover::after{width:2.3rem}}
.build__fig{background:#e0dce8;padding:1.2rem}.shop__main{box-shadow:0 0 0 1px var(--line)}
.bar{border-radius:0;background:rgba(242,237,228,.95)}
@media (max-width:820px){.btn{padding:0 1.1rem;letter-spacing:.18em}.bar .btn{padding:0 .7rem;font-size:.6rem;letter-spacing:.12em}.bar .btn--fill::after{display:none}}
.last,.foot{background:#1d1a17}.last .btn--fill{background:#f2ede4;color:#1d1a17}.last .btn--fill:hover{color:#f2ede4}.last .btn--line{color:#f2ede4;box-shadow:inset 0 0 0 1px rgba(242,237,228,.55)}.last .btn--line::before{background:#f2ede4}.last .btn--line:hover{color:#1d1a17}
"""
CHROME = """/* ==== CHROME: stone and graphite, with liquid metal where the eye should go. From the platinum light that writes the logo ==== */
:root{--emerald:#2b2d34;--chrome:linear-gradient(100deg,#8c919c 0%,#f5f6f8 20%,#a7acb7 36%,#5a5f6a 50%,#e8eaee 66%,#989daa 82%,#f5f6f8 100%)}
.rest,.bar,dialog.guide,.toast{--paper:#ededf0;--studio:#e2e2e7;--ink:#111114;--muted:#62636c;--line:rgba(17,17,20,.15);--emerald:#2b2d34;color:var(--ink)}
.rest{background:var(--paper)}.rest::before{content:"";display:block;height:7rem;background:linear-gradient(#e0dce8,#ededf0)}
h1 em,.chap__h em,.h2 em{background:linear-gradient(100deg,#2f323a,#a3a8b4 28%,#1c1d22 50%,#8d929e 72%,#2f323a);background-size:220% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:sheen 8s ease-in-out infinite alternate;padding-right:.06em}
.btn--fill{color:#111114;background:var(--chrome);background-size:230% 100%;transition:transform .4s,box-shadow .4s,background-position 1.1s cubic-bezier(.2,.8,.2,1);box-shadow:inset 0 0 0 1px rgba(255,255,255,.75),inset 0 1px 0 #fff,inset 0 -1px 0 rgba(0,0,0,.28),0 16px 28px -18px rgba(17,17,20,.8)}
CHEV
.btn--line{color:var(--ink);box-shadow:none;background:rgba(255,255,255,.35)}
.btn--line::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1.2px;background:var(--chrome);XOR;pointer-events:none}
.btn--line.is-done{background:#111114;color:#f5f6f8}
@media (hover:hover){.btn:hover{transform:translateY(-2px)}.btn--fill:hover{background-position:100% 0}.btn--line:hover{background:rgba(255,255,255,.8)}}
.tick__in span::after,.cartbtn b{background:var(--chrome);color:#111114}
.build__fig{background:#e0dce8;padding:1.2rem;border-radius:2px}.shop__main{box-shadow:0 0 0 1px var(--line)}
.bar{background:rgba(237,237,240,.92)}
.last,.foot{background:#0c0c0f}.last__word{background:var(--chrome);background-size:230% 100%;animation:sheen 6s ease-in-out infinite alternate}
.last .btn--line{color:#f5f6f8;background:rgba(255,255,255,.05)}
"""
NOIR = """/* ==== NOIR: after the animations the page turns to deep bottle green, with ivory type and one pale celadon ==== */
:root{--emerald:#173a2d}
.rest,.bar,dialog.guide,.toast{--paper:#0b1411;--studio:#0f1a16;--ink:#efece3;--muted:#96a39c;--line:rgba(239,236,227,.15);--emerald:#c5dac0;color:var(--ink)}
.rest{background:var(--paper)}.rest::before{content:"";display:block;height:10rem;background:linear-gradient(#e0dce8,#0b1411)}
.btn--fill{background:#173a2d;color:#efece3}
CHEV
.btn--line{color:#17161b;box-shadow:inset 0 0 0 1px rgba(23,22,27,.55)}
.rest .btn--fill,.bar .btn--fill,dialog.guide .btn--fill{background:#efece3;color:#0b1411}
.rest .btn--line,.bar .btn--line{color:#efece3;box-shadow:inset 0 0 0 1px rgba(239,236,227,.45)}
.btn--line.is-done{background:#c5dac0!important;color:#0b1411!important;box-shadow:none!important}
@media (hover:hover){.btn:hover{transform:translateY(-2px)}.btn--fill:hover{box-shadow:0 18px 30px -18px rgba(0,0,0,.8)}.rest .btn--fill:hover,.bar .btn--fill:hover{background:#c5dac0}.btn--line:hover{box-shadow:inset 0 0 0 1px currentColor}.rest .btn--line:hover,.bar .btn--line:hover{background:rgba(239,236,227,.08)}}
.build__fig{background:#e0dce8;padding:1.2rem;border-radius:2px}.shop__main{background:#fff}
.spot{background:#fff;color:#17161b}.spot.is-on{background:#173a2d;color:#fff}.spot.is-on::after{border-color:#173a2d}
.rev,.card{border-top-color:rgba(239,236,227,.5)}.card svg{color:#c5dac0}
.h2 em{color:#c5dac0}
.bar{background:rgba(11,20,17,.92);border-color:rgba(239,236,227,.18)}
.last,.foot{background:#060c0a}
DARK_FIX
"""
HAZE = """/* ==== HAZE: everything stays inside the studio's own lilac, tone on tone, with deep aubergine ink. The two buttons live in one capsule ==== */
:root{--emerald:#3a2a57}
.rest,.bar,dialog.guide,.toast{--paper:#e7e3ef;--studio:#e0dce8;--ink:#231a35;--muted:#675e7a;--line:rgba(35,26,53,.15);--emerald:#3a2a57;color:var(--ink)}
.rest{background:var(--paper)}
.buy{display:inline-flex;flex-wrap:nowrap;gap:0;padding:.28rem;border-radius:999px;background:rgba(255,255,255,.5);box-shadow:inset 0 0 0 1px rgba(35,26,53,.16);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
.btn{height:3rem;padding:0 1.5rem}
.btn--fill{background:#3a2a57;color:#f3f0f8}
CHEV
.btn--line{box-shadow:none;color:#231a35}
.qtyrow .btn--line,.bar .btn--line{box-shadow:inset 0 0 0 1px rgba(35,26,53,.4)}.qtyrow .btn{height:3.3rem}
.btn--line.is-done{background:#231a35;color:#f3f0f8}
@media (hover:hover){.btn--fill:hover{background:#231a35}.btn--line:hover{background:rgba(255,255,255,.7)}}
.shop__main{box-shadow:0 0 0 1px var(--line)}
.bar{background:rgba(231,227,239,.92)}
.last,.foot{background:#1c142b}.last .buy{background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px rgba(255,255,255,.28)}.last .btn--fill{background:#f3f0f8;color:#1c142b}.last .btn--line{color:#f3f0f8}.last .btn--line:hover{background:rgba(255,255,255,.12)}
@media (max-width:820px){.actions .buy,.chap .buy{display:flex}.btn{padding:0 1.1rem}}
"""
THEMES = [('hero-demo-14', 'Atelier', ATELIER), ('hero-demo-15', 'Chrome', CHROME), ('hero-demo-16', 'Noir', NOIR), ('hero-demo-17', 'Haze', HAZE),
          ('hero-demo-18', 'Liquid glass', CHROME + LG.CSS)]   # 18 = Chrome with the build section replaced by the liquid-glass one
TICK = ['Combed cotton', 'Knitted in small runs', 'Signature stitched, never printed', 'Complimentary UK delivery', 'Guaranteed for one hundred washes', 'Designed in England']
COPY = [  # premium wording: nothing about thresholds, savings or instalments
    ('content="The Written crew sock: combed cotton, cushioned sole, signature stitched in. Free UK delivery over £30."', 'content="The Written crew sock: combed cotton, cushioned sole, signature stitched in."'),
    ('data-n="1" data-p="12" data-w="12" aria-pressed="false">1 pair<small>&pound;12.00</small>', 'data-n="1" data-p="22" data-w="22" aria-pressed="false">1 pair<small>&pound;22</small>'),
    ('data-n="3" data-p="30" data-w="36" aria-pressed="true"><i>Most popular</i>3 pairs<small>&pound;10.00 a pair</small>', 'data-n="3" data-p="60" data-w="60" aria-pressed="true">3 pairs<small>&pound;60</small>'),
    ('data-n="6" data-p="54" data-w="72" aria-pressed="false"><i>Best value</i>6 pairs<small>&pound;9.00 a pair</small>', 'data-n="6" data-p="114" data-w="114" aria-pressed="false">6 pairs, boxed<small>&pound;114</small>'),
    ("n:3,p:30,w:36,", "n:3,p:60,w:60,"),
    ('<b id="priceNow">&pound;30.00</b>', '<b id="priceNow">&pound;60.00</b>'),
    ('<span id="barSub">3 pairs &middot; &pound;30.00</span>', '<span id="barSub">3 pairs &middot; &pound;60.00</span>'),
    ("free?'Free UK delivery on this order':'UK delivery £3.50'", "'Complimentary UK delivery'"),
    ('<li>Free UK delivery on this order<span', '<li>Complimentary UK delivery<span'),
    ('<li>30-day returns, free within the UK</li>', '<li>Returns within 30 days</li>'),
    ('<span>PayPal</span><span>Klarna</span>', '<span>PayPal</span>'),
    ('<h3>Fast UK delivery</h3><p>Royal Mail Tracked. Free over &pound;30. Order by 2pm and it leaves the same day.</p>', '<h3>Complimentary delivery</h3><p>Tracked, on every UK order. Sent the same day when you order before 2pm.</p>'),
    ('<h3>30-day returns</h3><p>Unworn pairs can come back within 30 days. Returns are free in the UK.</p>', '<h3>Returns, without fuss</h3><p>Unworn pairs can come back within 30 days. We cover the postage in the UK.</p>'),
    ('<h3>Pay your way</h3><p>Card, Apple Pay, Google Pay, PayPal, or split it in three with Klarna.</p>', '<h3>Payment</h3><p>Card, Apple Pay, Google Pay or PayPal, through a secure checkout.</p>'),
    ('<td>&pound;3.50 &middot; free over &pound;30</td>', '<td>Complimentary</td>'), ('<td>&pound;4.95</td>', '<td>&pound;6</td>'), ('<td>from &pound;8.95</td>', '<td>&pound;12</td>'), ('<td>from &pound;12.95</td>', '<td>&pound;18</td>'),
    ('<p class="sub rv">One sock, made properly. From &pound;9 a pair.</p>', '<p class="sub rv">One sock. Made properly.</p>'),
    ('<h4>10% off your first order</h4><p style="margin:0">Join the list for new colours and restocks.</p>', '<h4>Be first to know</h4><p style="margin:0">New colours and small runs, before anyone else.</p>'),
    ('<p class="sub rv">Posted from our UK warehouse. If they are not right, send them back.</p>', '<p class="sub rv">Sent from England, tracked to your door.</p>'),
    ('<p class="kick rv">Wearers</p><h2 class="h2 rv" id="rev-h">What people <em>say.</em></h2>', '<p class="kick rv">Wearers</p><h2 class="h2 rv" id="rev-h">In their <em>words.</em></h2>'),
    ('<summary>Do you do gift or bulk orders?</summary><p>We do. Six-pair packs arrive in a gift box, and for 25 pairs or more, email us for a quote.</p>', '<summary>Do you offer gifting?</summary><p>Six pairs arrive boxed, ready to give. For larger or private orders, write to us.</p>'),
]
def sub1(h, a, b):
    assert h.count(a) == 1, (h.count(a), a[:80]); return h.replace(a, b)
base = open(SRC).read()
for folder, label, css in THEMES:
    h = base
    i = h.index('.btn{display:inline-flex;'); j = h.index('.buy{display:flex;'); h = h[:i] + h[j:]            # old button rules out
    for old in ('.last .btn--line{background:transparent;color:#fff;border-color:rgba(255,255,255,.5)}.last .btn--line:hover{background:rgba(255,255,255,.1)}', '.bar .btn{padding:.75rem .95rem;font-size:.9rem}', '.bar .btn{padding:.8rem 1.15rem;font-size:.95rem}', '.chap .buy .btn{flex:1;padding:.85rem 1rem}', '.cta:hover{background:#07533a;transform:translateY(-1px)}'):
        h = sub1(h, old, '')
    css = css.replace('CHEV', CHEV).replace('DARK_FIX', DARK_FIX).replace('XOR', XOR)
    h = sub1(h, '</style>\n<div class="topbar">', BASE + css + '</style>\n<div class="topbar">')      # last in the sheet, so it wins
    # the trust strip becomes a quiet running line
    i = h.index('  <div class="trust"'); j = h.index('  <section class="sec sec--studio" id="build"')
    items = ''.join('<span>%s</span>' % t for t in TICK)
    h = h[:i] + '  <div class="tick" aria-label="About Written"><div class="tick__in">%s<span aria-hidden="true" style="display:contents">%s</span></div></div>\n\n' % (items, items) + h[j:]
    for a, b in COPY: h = sub1(h, a, b)
    if label == 'Liquid glass':
        i = h.index('  <section class="sec sec--studio" id="build"'); j = h.index('  <section class="sec sec--studio" id="shop"'); h = h[:i] + LG.HTML + h[j:]
        h = sub1(h, '<div class="toast" id="toast"', '<script>' + LG.JS + '</script>\n<div class="toast" id="toast"')
        h = sub1(h, "&&!vis($('.foot'));", "&&!vis($('.foot'))&&!vis(document.getElementById('lgBar'));")   # the buy bar steps aside while the glass bar is on screen
    h = sub1(h, "if(b.dataset.buy==='add'){", "if(b.dataset.buy==='add'){ if(!b.classList.contains('is-done')){var lab=b.textContent; b.classList.add('is-done'); b.textContent='Added'; setTimeout(function(){b.classList.remove('is-done'); b.textContent=lab},1500)}")
    h = sub1(h, "  var HERO={emerald:", "  function mark(){var p=document.querySelector('.sw[aria-pressed=\"true\"]'); document.body.dataset.dia=p?p.dataset.k:''} mark(); $$('.sw').forEach(function(b){b.addEventListener('click',function(){setTimeout(mark,0)})});\n  var HERO={emerald:")
    h = sub1(h, '<title>Written — Your faith is WRITTEN</title>', '<title>Written — Your faith is WRITTEN (%s)</title>' % label)
    os.makedirs(folder, exist_ok=True); open(folder + '/index.html', 'w').write(h)
    print(folder, label, len(h))
