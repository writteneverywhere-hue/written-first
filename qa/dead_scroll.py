"""Dead-scroll detector: finds stretches of a pinned section where scrolling changes nothing.

For every section whose .stage is sticky (the scroll-driven 3D chapters), it scrolls through
the pinned range in small steps, waits for the scene to settle, and measures how much the screen
changed since the previous step. Idle motion is frozen (?still) so only scroll-driven change counts.

  python3 qa/dead_scroll.py [desktop|phone] [--step 0.08]
Outputs qa/out/dead_scroll_<device>.json and a filmstrip qa/out/dead_scroll_<device>.png
"""
import argparse, asyncio, json, os
from PIL import Image, ImageDraw
from playwright.async_api import async_playwright
from qa_lib import (OUT, DEVICES, run, launch, open_site, section_box, scroll_to, settled, freeze_css,
                    diff, changed, font, write_json)

# a step is DEAD when (almost) no pixel visibly changed, WEAK when only a sliver of the screen changed
DEAD, WEAK = 0.0008, 0.006   # share of the screen that changed per step


async def measure(device, step_vh):
    async with async_playwright() as p:
        browser = await launch(p)
        errors = []
        dev = dict(DEVICES[device]); dev['device_scale_factor'] = 1
        if device == 'desktop':
            dev['viewport'] = {'width': 800, 'height': 500}        # same desktop layout as 1440×900 (≥760px), renders much faster
        ctx = await browser.new_context(**dev)
        page = await ctx.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        from qa_lib import BASE
        from qa_lib import EXTRA
        await page.goto(BASE + '?fast&still' + ('&' + EXTRA if EXTRA else ''), wait_until='load')
        await page.wait_for_function('window.__ready === true', timeout=240000)
        await freeze_css(page)
        sels = await page.evaluate("""() => [...document.querySelectorAll('main section')]
            .filter(s => { const st = s.querySelector(':scope > .stage'); return st && getComputedStyle(st).position === 'sticky' && s.offsetHeight - st.offsetHeight > 20; })
            .map(s => '#' + s.id)""")
        report = {'device': device, 'step_vh': step_vh, 'thresholds': {'dead': DEAD, 'weak': WEAK}, 'sections': [], 'errors': errors}
        strips = []
        for sel in sels:
            b = await section_box(page, sel)
            vh = b['vh']; step = vh * step_vh
            n = max(2, round(b['pinned'] / step))
            await scroll_to(page, b['top'] - 1)
            _, prev = await settled(page, w=400)
            rows, thumbs = [], []
            for i in range(n + 1):
                y = b['top'] + b['pinned'] * i / n
                await scroll_to(page, y)
                png, cur = await settled(page, w=400)
                d = changed(prev, cur) if i > 0 else None
                rows.append({'i': i, 'progress': round(i / n, 3), 'scroll_vh': round((y - b['top']) / vh * 100, 1),
                             'change': None if d is None else round(d, 4), 'mean': None if i == 0 else round(diff(prev, cur), 2)})
                thumbs.append((cur.convert('RGB'), d, i / n))
                prev = cur
            # contiguous scroll ranges whose step changed less than `limit`
            def runs(limit):
                out = []
                for a, r in zip(rows, rows[1:]):
                    if r['change'] < limit:
                        if out and abs(out[-1][1] - a['scroll_vh']) < 1e-6: out[-1][1] = r['scroll_vh']
                        else: out.append([a['scroll_vh'], r['scroll_vh']])
                return out
            sec = {'section': sel, 'pinned_vh': round(b['pinned'] / vh * 100), 'steps': rows,
                   'dead_ranges_vh': runs(DEAD), 'weak_ranges_vh': runs(WEAK)}
            sec['dead_vh'] = round(sum(b2 - a for a, b2 in sec['dead_ranges_vh']), 1)
            sec['weak_vh'] = round(sum(b2 - a for a, b2 in sec['weak_ranges_vh']), 1)
            report['sections'].append(sec)
            strips.append((sel, thumbs))
            print(f"{device} {sel}: pinned {sec['pinned_vh']}vh · dead {sec['dead_vh']}vh {sec['dead_ranges_vh']} · weak {sec['weak_vh']}vh")
        await browser.close()
    write_json(f'dead_scroll_{device}.json', report)
    # filmstrip: one row per section, red = dead, amber = weak
    tw = 120; th = round(tw * thumbs[0][0].height / thumbs[0][0].width) if strips else 80
    cols = 12
    rows_total = sum((len(t) + cols - 1) // cols for _, t in strips)
    sheet = Image.new('RGB', (cols * (tw + 6) + 6, rows_total * (th + 34) + len(strips) * 24 + 6), (240, 240, 243))
    dr, f, fs = ImageDraw.Draw(sheet), font(13), font(10)
    y = 6
    for sel, thumbs in strips:
        dr.text((6, y), sel, fill=(10, 10, 12), font=f); y += 20
        for k, (im, d, prog) in enumerate(thumbs):
            x = 6 + (k % cols) * (tw + 6)
            if k and k % cols == 0: y += th + 34
            sheet.paste(im.resize((tw, th)), (x, y))
            colr = (200, 30, 30) if d is not None and d < DEAD else (210, 140, 0) if d is not None and d < WEAK else (20, 120, 40)
            dr.rectangle([x, y + th, x + tw, y + th + 4], fill=colr if d is not None else (150, 150, 150))
            dr.text((x, y + th + 7), f"{prog*100:.0f}%  {'-' if d is None else f'{d*100:.1f}%'}", fill=(30, 30, 34), font=fs)
        y += th + 38
    sheet.save(os.path.join(OUT, f'dead_scroll_{device}.png'))
    return report


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('device', nargs='?', default='desktop', choices=['desktop', 'phone'])
    ap.add_argument('--step', type=float, default=0.08, help='step size as a fraction of the screen height')
    a = ap.parse_args()
    run(measure(a.device, a.step))
