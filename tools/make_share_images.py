"""Remake the link-share image (assets/og.jpg) and the home-screen icon (assets/apple-touch-icon.png).
The share image is a screenshot of the live hero without the nav, labels and button.
  python3 tools/make_share_images.py      (needs playwright; uses the QA kit's local server)
"""
import asyncio, pathlib, sys
from PIL import Image, ImageDraw
ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'qa'))

def icon():
    S, k = 180, 4
    im = Image.new('RGB', (S * k, S * k), (233, 234, 238))
    d = ImageDraw.Draw(im)
    c, r = S * k / 2, 58 * k
    d.polygon([(c, c - r), (c + r, c), (c, c + r), (c - r, c)], fill=(11, 107, 71))
    d.polygon([(c, c - r), (c + r, c), (c, c)], fill=(38, 140, 100))          # the lit facet
    d.polygon([(c, c), (c + r, c), (c, c + r)], fill=(7, 83, 58))
    im.resize((S, S), Image.LANCZOS).save(ROOT / 'assets' / 'apple-touch-icon.png')

async def share():
    from playwright.async_api import async_playwright
    from qa_lib import server, launch, BASE
    with server():
        async with async_playwright() as p:
            b = await launch(p)
            pg = await (await b.new_context(viewport={'width': 1200, 'height': 630}, device_scale_factor=1)).new_page()
            await pg.goto(BASE + '?fast', wait_until='load')
            await pg.wait_for_function('window.__ready === true', timeout=240000)
            await pg.add_style_tag(content='.nav,.hero__meta,.hero__cta,.thread,canvas.thread,#thread{display:none!important}')
            await pg.wait_for_timeout(5000)
            await pg.screenshot(path='/tmp/og.png')
            await b.close()
    Image.open('/tmp/og.png').convert('RGB').save(ROOT / 'assets' / 'og.jpg', quality=88)

icon()
asyncio.run(share())
print('done')
