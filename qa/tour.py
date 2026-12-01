"""Screenshot tour: every section and every chapter of the sock story, on desktop, phone and
without WebGL (the flat fallback). Collects console errors along the way.

  python3 qa/tour.py [desktop|phone|nogl ...]      (default: all three)
Outputs qa/out/tour/<device>_<shot>.png and a labelled contact sheet qa/out/tour_<device>.png
"""
import asyncio, os, sys
from playwright.async_api import async_playwright
from qa_lib import OUT, run, launch, open_site, section_box, scroll_to, contact_sheet, write_json

TOUR = os.path.join(OUT, 'tour')


async def shots_for(page, sock_p):
    """(name, how-to-get-there) for one device. Sock stops use the live phase map."""
    mid = lambda k, f=0.5: sock_p[k][0] + (sock_p[k][1] - sock_p[k][0]) * f
    return [
        ('01_hero', ('y', 0)),
        ('02_manifesto', ('sel', '#manifesto', 0.15)),
        ('03_sock_overview', ('sock', 0.0)),
        ('04_sock_stitching', ('sock', mid('stitch', 0.55))),
        ('05_sock_macro', ('sock', mid('macro', 0.8))),
        ('06_sock_cushion', ('sock', mid('cush', 0.75))),
        ('07_sock_ribs_open', ('sock', mid('ribs', 0.45))),
        ('08_sock_ribs_turned', ('sock', mid('ribs', 0.95))),
        ('09_sock_colour', ('sock', 0.995)),
        ('10_pouch', ('sel', '#pouch', 0.0)),
        ('11_lookbook_start', ('pin', '#look', 0.05)),
        ('12_lookbook_end', ('pin', '#look', 0.9)),
        ('13_colours', ('sel', '#signed', 0.1)),
        ('14_shop', ('sel', '#shop', 0.0)),
        ('15_footer', ('y', 10 ** 7)),
    ]


async def go(page, how):
    kind = how[0]
    if kind == 'y':
        await scroll_to(page, how[1])
    elif kind == 'sel':
        b = await section_box(page, how[1])
        if b:
            await scroll_to(page, b['top'] + b['vh'] * how[2])
    elif kind in ('sock', 'pin'):
        sel = '#sock' if kind == 'sock' else how[1]
        frac = how[1] if kind == 'sock' else how[2]
        b = await section_box(page, sel)
        if b:
            await scroll_to(page, b['top'] + max(b['pinned'], 1) * frac)


async def tour(devices):
    os.makedirs(TOUR, exist_ok=True)
    summary = {}
    async with async_playwright() as p:
        browser = await launch(p)
        for device in devices:
            errors = []
            real = 'desktop' if device == 'nogl' else device
            ctx, page = await open_site(browser, real, 'fast&nogl' if device == 'nogl' else 'fast', errors)
            await page.mouse.move(-5, -5) if real == 'desktop' else None
            sock_p = await page.evaluate('window.__written && window.__written.sockP || null')
            if not sock_p:   # flat mode has no 3D phase map; use the same fractions spread evenly
                sock_p = {k: [a, a + 0.1] for k, a in zip(['toEmb', 'stitch', 'macro', 'toCush', 'cush', 'toRibs', 'ribs', 'toColour'], [0.0, 0.12, 0.29, 0.41, 0.49, 0.64, 0.71, 0.89])}
            items = []
            for name, how in await shots_for(page, sock_p):
                await go(page, how)
                await page.wait_for_timeout(2600 if device != 'nogl' else 900)
                path = os.path.join(TOUR, f'{device}_{name}.png')
                await page.screenshot(path=path)
                items.append((path, f'{device} · {name[3:]}'))
            await ctx.close()
            contact_sheet(items, os.path.join(OUT, f'tour_{device}.png'), tile_w=360 if real == 'desktop' else 200, cols=5 if real == 'desktop' else 8)
            summary[device] = {'shots': [i[0] for i in items], 'errors': errors}
            print(device, 'shots', len(items), 'errors', len(errors))
            for e in errors[:10]:
                print('  ', e)
        await browser.close()
    # keep other devices' results from earlier runs
    prev_path = os.path.join(OUT, 'tour.json')
    if os.path.exists(prev_path):
        import json
        try:
            prev = json.load(open(prev_path)); prev.update(summary); summary = prev
        except ValueError:
            pass
    write_json('tour.json', summary)
    return summary


if __name__ == '__main__':
    devs = sys.argv[1:] or ['desktop', 'phone', 'nogl']
    run(tour(devs))
