"""Build assets/js/thread.js and the preloader signature from the baked needle path.

Run after tools/bake_embroidery.py:
  python3 tools/build_thread.py
- embeds the compact needle path (pen.min.json) into thread.js
- rewrites the preloader <svg class="sig"> mask strokes in index.html so the
  reveal follows exactly the same needle order and timing
"""
import json, re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
EMB = ROOT / 'tools' / 'emb'        # needle path from tools/bake_embroidery.py (copy its pen*.json here)
pen_min = json.loads((EMB / 'pen.min.json').read_text())
pen_full = json.loads((EMB / 'pen.json').read_text())

src = (ROOT / 'tools' / 'thread.src.js').read_text()
js = src.replace('/*PEN*/null', json.dumps(pen_min['pen'], separators=(',', ':')))
(ROOT / 'assets' / 'js' / 'thread.js').write_text(js)

svg = (ROOT / 'assets' / 'logo-diamond.svg').read_text()
script_d = re.search(r'<path fill="currentColor" fill-rule="evenodd" d="([^"]+)"', svg).group(1)
dia_d = re.search(r'<path class="dia" fill="#0b6b47" d="([^"]+)"', svg).group(1)
paths = ''.join(
    f'<path d="{s["d"]}" data-l="{s["len"]}" data-t0="{s["t0"]}" data-t1="{s["t1"]}" style="--l:{s["len"]};--w:{s["w"]}"/>'
    for s in pen_full['strokes'])
markup = (f'<svg class="pl__logo sig" data-tscript="{pen_full["tScript"]}" viewBox="0 0 951.6 407.8" role="img" aria-label="Written">'
          f'<defs><mask id="sigMask" class="sig__m" maskUnits="userSpaceOnUse" x="-20" y="-20" width="1000" height="460">{paths}</mask></defs>'
          f'<path class="sig__ink" fill-rule="evenodd" d="{script_d}" mask="url(#sigMask)"/>'
          f'<path class="sig__dia" d="{dia_d}"/></svg>')
html = (ROOT / 'index.html').read_text()
html, n = re.subn(r'<svg class="pl__logo sig".*?</svg>', lambda m: markup, html, count=1, flags=re.S)
assert n == 1, 'preloader svg not found'
(ROOT / 'index.html').write_text(html)
print('thread.js', len(js), 'bytes; strokes', len(pen_full['strokes']))
