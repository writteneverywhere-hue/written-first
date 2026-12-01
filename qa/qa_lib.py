"""Shared helpers for the Written QA kit (see qa/README.md).

Runs the site from this folder on a local server and drives it with Playwright +
Chrome on a software GPU (SwiftShader), so the 3D renders without a graphics card.
"""
import asyncio, contextlib, io, json, os, shutil, socket, subprocess, sys, time

from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageStat

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'qa', 'out')
PORT = int(os.environ.get('QA_PORT', '8765'))
EXTRA = os.environ.get('QA_QUERY', '')   # extra URL params for every page, e.g. QA_QUERY='theme=maroon&legs=0'
BASE = f'http://127.0.0.1:{PORT}/'
CHROME_ARGS = ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
DEVICES = {
    'desktop': dict(viewport={'width': 1440, 'height': 900}, device_scale_factor=1),
    'phone': dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True),
}
# ignore noise that isn't the site's fault
IGNORED_CONSOLE = ('favicon', 'GPU stall', 'WebGL: INVALID', 'Automatic fallback to software WebGL')


def chrome():
    for p in ('/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium'):
        if os.path.exists(p):
            return p
    return None  # Playwright's bundled Chromium


def _port_open(port):
    with socket.socket() as s:
        s.settimeout(0.3)
        return s.connect_ex(('127.0.0.1', port)) == 0


@contextlib.contextmanager
def server():
    """Serve the repo on PORT for the duration (reuses a server that's already running)."""
    proc = None
    if not _port_open(PORT):
        proc = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'],
                                cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(50):
            if _port_open(PORT):
                break
            time.sleep(0.1)
    try:
        yield BASE
    finally:
        if proc:
            proc.terminate()


async def launch(p):
    return await p.chromium.launch(executable_path=chrome(), args=CHROME_ARGS)


async def open_site(browser, device='desktop', query='fast', errors=None, extra_ctx=None):
    """New context + page on the site; waits until the 3D scenes are built (window.__ready)."""
    ctx = await browser.new_context(**DEVICES[device], **(extra_ctx or {}))
    page = await ctx.new_page()
    if errors is not None:
        page.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
        page.on('console', lambda m: m.type == 'error' and not any(x in m.text for x in IGNORED_CONSOLE)
                and errors.append(f'console: {m.text}'))
    q = '&'.join(x for x in (query, EXTRA) if x)
    await page.goto(BASE + ('?' + q if q else ''), wait_until='load')
    await page.wait_for_function('window.__ready === true', timeout=240000)
    return ctx, page


async def section_box(page, sel):
    """Absolute top, height, pinned length (px) of a section + the viewport height."""
    return await page.evaluate("""sel => {
      const el = document.querySelector(sel); if (!el) return null;
      const r = el.getBoundingClientRect(), st = el.querySelector('.stage');
      const pinned = st && getComputedStyle(st).position === 'sticky' ? Math.max(0, el.offsetHeight - st.offsetHeight) : 0;
      return { top: r.top + scrollY, height: el.offsetHeight, pinned, vh: innerHeight, doc: document.documentElement.scrollHeight };
    }""", sel)


async def scroll_to(page, y):
    await page.evaluate(f'window.scrollTo(0, {int(y)})')


async def scroll_section(page, sel, frac):
    """Scroll so a pinned section is `frac` (0..1) through its pinned range."""
    b = await section_box(page, sel)
    await scroll_to(page, b['top'] + b['pinned'] * frac)
    return b


def gray(png_bytes, w=240):
    im = Image.open(io.BytesIO(png_bytes)).convert('L')
    return im.resize((w, max(1, round(w * im.height / im.width))))


def diff(a, b):
    """Mean absolute pixel difference (0..255) of two equally sized grayscale thumbnails."""
    return ImageStat.Stat(ImageChops.difference(a, b)).mean[0]


def changed(a, b, level=18):
    """Share of the picture (0..1) that visibly changed — catches thin strokes the mean misses."""
    d = ImageChops.difference(a, b).point(lambda v: 255 if v > level else 0)
    return ImageStat.Stat(d).mean[0] / 255


async def settled(page, w=240, tol=0.2, interval=0.35, max_wait=8.0):
    """Screenshot once the screen has stopped changing (scroll-driven motion eases in)."""
    prev, waited, png = None, 0.0, None
    while True:
        png = await page.screenshot()
        cur = gray(png, w)
        if prev is not None and (diff(prev, cur) < tol or waited >= max_wait):
            return png, cur
        prev = cur
        await page.wait_for_timeout(int(interval * 1000))
        waited += interval


async def freeze_css(page):
    """Pause CSS keyframe animations (pulses, marquee) so only scroll-driven change counts."""
    await page.add_style_tag(content='*,*::before,*::after{animation-play-state:paused!important}')


def font(size):
    for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf'):
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def contact_sheet(items, path, tile_w=480, cols=4, cap_h=28):
    """items: [(png_path_or_PIL, caption)] → one labelled grid image."""
    ims = []
    for src, cap in items:
        im = (Image.open(src) if isinstance(src, str) else src).convert('RGB')
        im = im.resize((tile_w, round(tile_w * im.height / im.width)))
        ims.append((im, cap))
    if not ims:
        return None
    th = max(im.height for im, _ in ims)
    rows = (len(ims) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * (tile_w + 10) + 10, rows * (th + cap_h + 10) + 10), (236, 237, 240))
    d, f = ImageDraw.Draw(sheet), font(14)
    for i, (im, cap) in enumerate(ims):
        x, y = 10 + (i % cols) * (tile_w + 10), 10 + (i // cols) * (th + cap_h + 10)
        sheet.paste(im, (x, y))
        d.text((x + 2, y + im.height + 6), cap, fill=(15, 15, 18), font=f)
    sheet.save(path)
    return path


def write_json(name, data):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name), 'w') as fh:
        json.dump(data, fh, indent=1)


def run(coro):
    os.makedirs(OUT, exist_ok=True)
    with server():
        return asyncio.run(coro)
